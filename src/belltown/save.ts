import { DAWN, DUSK, FINDS, GOODS, LOTS, LOVES, SHIFTS, STEPS, type Find } from './rules/data';
import { build, draw, lineUp, newGame, play, plays, welcome, work, type Game } from './rules/game';
import { assign, bestLot, canBegin, none, someone, type Cost, type Tally, type Town } from './rules/town';
import { comeHome } from './rules/trip';
import { CALLINGS, WILDS } from './rules/wilds';
import { think } from './rules/wits';

export const SAVE_KEY = 'exploritaire.belltown.v1';

/** Games from when the bell rang for every card: the town stays as it stands, and its next shift lines up. */
function catchUp(old: Game): Game {
  // Before anyone knew what they loved: they find out from here on.
  if (old && (old.version as number) === 3) return catchUp({ ...old, version: 4 as 7, queue: old.queue.map(rung => ({ ...rung, whole: Math.max(STEPS, rung.steps) })), town: { ...old.town, folk: old.town.folk.map((person, i) => ({ ...someone({ ...old.town }, i), ...person })) } });
  // Before anyone could set out.
  if (old && (old.version as number) === 4) return { ...old, version: 6 as 7, trip: null, beats: [], beaten: 0, tale: null, tales: 0, no: old.shift.no, shift: { ...old.shift, got: { ...none(), ...old.shift.got } } };
  // Before the road forked and everyone had a foundation of their own: whoever was out is home, with all they carried.
  if (old && (old.version as number) === 5) {
    if (!old.trip) return { ...old, version: 6 as 7 };
    const { town } = comeHome({ ...old.trip, stage: 'walk' }, old.town);
    assign(town);
    return { ...old, version: 6 as 7, trip: null, town, shift: old.shift.party ? lineUp(town, old.no) : old.shift, table: { ...old.table, bound: old.table.bound.map(() => false) } };
  }
  if (!old || (old.version as number) > 2) return old;
  const { town, seed, table, seats, turned } = old as Game, { rolls } = town;
  const next: Town = { ...town, rolls, folk: town.folk.map((person, i) => ({ ...someone(town, i), ...person })), banked: 0, trips: 0, cleared: {}, relics: [], found: (Object.keys(FINDS) as Find[]).filter(id => FINDS[id].plan && [...town.offer, ...town.places.map(p => p.kind)].includes(FINDS[id].plan!)) };
  const no = town.night ? town.day * SHIFTS : (town.day - 1) * SHIFTS + Math.min(SHIFTS - 1, Math.floor((town.minute - DAWN) / (DUSK - DAWN) * SHIFTS));
  return { ...newGame(seed), version: 6 as 7, town: next, table, seats, turned, queue: [], no, shift: lineUp(next, no) };
}
/** What a card, a plan and the store held before every villager counted for one on a card, set beside what they hold now. */
const FOOD = 20 / 3, STUFF = 6, WORK = 4;
/** Before the opening: the town stays as it stands, with everything in it counted in the new measure. */
function counted(old: Game): Game {
  if (!old || (old.version as number) !== 6) return old;
  const by = (good: string) => (good === 'food' ? FOOD : good === 'wood' || good === 'stone' ? STUFF : good === 'build' ? WORK : 1), all = <T extends object>(what: T) => Object.fromEntries(Object.entries(what).map(([key, n]) => [key, Math.round(n * by(key))])) as T;
  const cost = ({ wood, stone, work }: Cost): Cost => ({ wood: wood * STUFF, stone: stone * STUFF, work: work * WORK }), { town: was, shift, queue, trip } = old;
  const town: Town = { ...was, store: all(was.store), banked: was.banked * WORK, places: was.places.map(p => ({ ...p, ...cost(p), need: cost(p.need) })), today: { ...was.today, made: all(was.today.made) }, road: [], calls: 0, paces: [], begun: 1 };
  const got = (tally: Tally) => all({ ...none(), ...tally });
  return { ...old, version: 7, town, shift: shift.party ? shift : { ...shift, got: got(shift.got), loads: lineUp(town, shift.no).loads }, queue: queue.map(rung => ({ ...rung, all: got(rung.all), left: got(rung.left) })), trip: trip && { ...trip, haul: Object.fromEntries(GOODS.map(good => [good, trip.haul[good] * STUFF])) as typeof trip.haul } };
}
/** Whether this is a save from before the opening, whose player has never seen Hero start alone. */
const isOld = (raw: string | null) => { try { return !!raw && (JSON.parse(raw) as Game).version < 7; } catch { return false; } };
/** Reads a save back, or null when it is missing or from another shape of the game. */
export function restore(raw: string | null): Game | null {
  if (!raw) return null;
  try {
    const game = counted(catchUp(JSON.parse(raw) as Game)), town = game?.town;
    const whole = game?.version === 7 && Number.isFinite(game.seed) && game.table?.columns?.length === 7 && game.seats?.length === (game.shift?.hands?.length ?? 2) && Number.isFinite(game.run) && Number.isFinite(game.wilds)
      && [game.shift, ...game.queue].every(shift => Number.isFinite(shift.no) && shift.crew.every(id => !!town.folk[id])) && game.shift.loads.length > 0
      && [town?.day, town?.minute, town?.bell, town?.store?.food, town?.store?.wood, town?.store?.stone, town?.banked].every(n => Number.isFinite(n) && n! >= 0) && town.bell >= 1 && town.bell <= 3
      && town.folk?.length > 0 && Array.isArray(town.road) && Array.isArray(town.paces) && Number.isFinite(town.calls) && Array.isArray(town.offer) && Array.isArray(town.found) && Array.isArray(town.relics) && town.places?.every(p => (p.lot === 99 || (p.lot >= 0 && p.lot < LOTS.length)) && !!p.kind && p.level > 0 && !!p.need)
      && town.folk.every(p => CALLINGS.includes(p.calling) && p.level > 0 && !!p.gear && LOVES.includes(p.love) && !!p.did && (p.pal < 0 || !!town.folk[p.pal]));
    const out = !game?.trip || (game.trip.party.every(f => !!town.folk[f.id]?.away) && !!WILDS[game.trip.place] && Array.isArray(game.trip.path));
    return whole && out ? { ...game, ring: null, gift: null, beats: [], tale: null } : null;
  } catch { return null; }
}
export function load(): { game: Game; old: boolean } | null { try { const raw = localStorage.getItem(SAVE_KEY), game = restore(raw); return game && { game, old: isOld(raw) }; } catch { return null; } }
export function save(game: Game) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(game)); } catch { /* Private windows may refuse storage; the game still plays. */ } }

/** Starting points for playtests: ?state=pair|crew|hamlet|night|town|tower|late|great. Reached by playing there, and they never touch the save. */
export function checkpoint(name: string, seed: number): Game {
  const there: Record<string, (game: Game) => boolean> = {
    pair: ({ town, shift }) => town.folk.length > 1 && shift.cards > 2, crew: ({ town }) => town.begun > 0 && !town.night,
    hamlet: ({ town }) => town.places.filter(p => p.done).length > 5 && !town.night, night: ({ town }) => town.night && town.day > 2, town: ({ town }) => town.day === 4 && town.minute > 600 && town.places.length > 10,
    tower: ({ town }) => town.places.some(p => p.kind === 'tower' && p.work > p.need.work * 0.5), late: ({ town }) => town.day === 6 && town.minute > 780, last: ({ town }) => town.bell === 2 && town.places.some(p => p.kind === 'tower' && p.work > p.need.work * 0.94), great: ({ town }) => town.bell === 3,
  };
  let game = newGame(seed);
  for (let i = 0; there[name] && !there[name](game) && i < 8000; i++) {
    if (game.town.calls) { game = welcome(game, game.town.road[0]); continue; }
    if (game.queue.length) { game = work(game); continue; }
    for (const kind of [...game.town.offer]) { const lot = bestLot(game.town, kind); if (canBegin(game.town, kind, lot)) game = build(game, kind, lot); }
    const next = plays(game).length ? think(game, 3, 90) : null;
    game = next ? play(game, next.column, next.seat) : draw(game);
  }
  return { ...game, ring: null };
}
