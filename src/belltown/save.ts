import { DAWN, DUSK, FINDS, LOTS, LOVES, SHIFTS, STEPS, type Find } from './rules/data';
import { build, draw, lineUp, newGame, play, plays, work, type Game } from './rules/game';
import { assign, bestLot, canBegin, none, someone, type Town } from './rules/town';
import { comeHome } from './rules/trip';
import { CALLINGS, WILDS } from './rules/wilds';
import { think } from './rules/wits';

export const SAVE_KEY = 'exploritaire.belltown.v1';

/** Games from when the bell rang for every card: the town stays as it stands, and its next shift lines up. */
function catchUp(old: Game): Game {
  // Before anyone knew what they loved: they find out from here on.
  if (old && (old.version as number) === 3) return catchUp({ ...old, version: 4 as 6, queue: old.queue.map(rung => ({ ...rung, whole: Math.max(STEPS, rung.steps) })), town: { ...old.town, folk: old.town.folk.map((person, i) => ({ ...someone({ ...old.town }, i), ...person })) } });
  // Before anyone could set out.
  if (old && (old.version as number) === 4) return { ...old, version: 6, trip: null, beats: [], beaten: 0, tale: null, tales: 0, no: old.shift.no, shift: { ...old.shift, got: { ...none(), ...old.shift.got } } };
  // Before the road forked and everyone had a foundation of their own: whoever was out is home, with all they carried.
  if (old && (old.version as number) === 5) {
    if (!old.trip) return { ...old, version: 6 };
    const { town } = comeHome({ ...old.trip, stage: 'walk' }, old.town);
    assign(town);
    return { ...old, version: 6, trip: null, town, shift: old.shift.party ? lineUp(town, old.no) : old.shift, table: { ...old.table, bound: old.table.bound.map(() => false) } };
  }
  if (!old || (old.version as number) > 2) return old;
  const { town, seed, table, seats, turned } = old as Game, { rolls } = town;
  const next: Town = { ...town, rolls, folk: town.folk.map((person, i) => ({ ...someone(town, i), ...person })), banked: 0, trips: 0, cleared: {}, relics: [], found: (Object.keys(FINDS) as Find[]).filter(id => FINDS[id].plan && [...town.offer, ...town.places.map(p => p.kind)].includes(FINDS[id].plan!)) };
  const no = town.night ? town.day * SHIFTS : (town.day - 1) * SHIFTS + Math.min(SHIFTS - 1, Math.floor((town.minute - DAWN) / (DUSK - DAWN) * SHIFTS));
  return { ...newGame(seed), town: next, table, seats, turned, queue: [], no, shift: lineUp(next, no) };
}
/** Reads a save back, or null when it is missing or from another shape of the game. */
export function restore(raw: string | null): Game | null {
  if (!raw) return null;
  try {
    const game = catchUp(JSON.parse(raw) as Game), town = game?.town;
    const whole = game?.version === 6 && Number.isFinite(game.seed) && game.table?.columns?.length === 7 && game.seats?.length === (game.shift?.hands?.length ?? 2) && Number.isFinite(game.run) && Number.isFinite(game.wilds)
      && [game.shift, ...game.queue].every(shift => Number.isFinite(shift.no) && shift.crew.every(id => !!town.folk[id])) && game.shift.loads.length > 0
      && [town?.day, town?.minute, town?.bell, town?.store?.food, town?.store?.wood, town?.store?.stone, town?.banked].every(n => Number.isFinite(n) && n! >= 0) && town.bell >= 1 && town.bell <= 3
      && town.folk?.length > 0 && Array.isArray(town.offer) && Array.isArray(town.found) && Array.isArray(town.relics) && town.places?.every(p => (p.lot === 99 || (p.lot >= 0 && p.lot < LOTS.length)) && !!p.kind && p.level > 0 && !!p.need)
      && town.folk.every(p => CALLINGS.includes(p.calling) && p.level > 0 && !!p.gear && LOVES.includes(p.love) && !!p.did && (p.pal < 0 || !!town.folk[p.pal]));
    const out = !game?.trip || (game.trip.party.every(f => !!town.folk[f.id]?.away) && !!WILDS[game.trip.place] && Array.isArray(game.trip.path));
    return whole && out ? { ...game, ring: null, gift: null, beats: [], tale: null } : null;
  } catch { return null; }
}
export function load(): Game | null { try { return restore(localStorage.getItem(SAVE_KEY)); } catch { return null; } }
export function save(game: Game) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(game)); } catch { /* Private windows may refuse storage; the game still plays. */ } }

/** Starting points for playtests: ?state=hamlet|night|town|tower|late|great. Reached by playing there, and they never touch the save. */
export function checkpoint(name: string, seed: number): Game {
  const there: Record<string, (game: Game) => boolean> = {
    hamlet: ({ town }) => town.places.filter(p => p.done).length > 5 && !town.night, night: ({ town }) => town.night && town.day > 2, town: ({ town }) => town.day === 4 && town.minute > 600 && town.places.length > 10,
    tower: ({ town }) => town.places.some(p => p.kind === 'tower' && p.work > p.need.work * 0.5), late: ({ town }) => town.day === 6 && town.minute > 780, last: ({ town }) => town.bell === 2 && town.places.some(p => p.kind === 'tower' && p.work > p.need.work * 0.94), great: ({ town }) => town.bell === 3,
  };
  let game = newGame(seed);
  for (let i = 0; there[name] && !there[name](game) && i < 8000; i++) {
    if (game.queue.length) { game = work(game); continue; }
    for (const kind of [...game.town.offer]) { const lot = bestLot(game.town, kind); if (canBegin(game.town, kind, lot)) game = build(game, kind, lot); }
    const next = plays(game).length ? think(game, 3, 90) : null;
    game = next ? play(game, next.column, next.seat) : draw(game);
  }
  return { ...game, ring: null };
}
