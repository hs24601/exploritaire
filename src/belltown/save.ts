import { plan as pick } from '../furrow/rules/solver';
import { LOTS } from './rules/data';
import { build, draw, newGame, play, plays, type Game } from './rules/game';
import { bestLot, canBegin, someone } from './rules/town';
import { CALLINGS, WILDS } from './rules/wilds';

export const SAVE_KEY = 'exploritaire.belltown.v1';

/** Games begun before anyone could leave town: everyone gets a calling, and nobody has been anywhere. */
function catchUp(game: Game) {
  if ((game.version as number) !== 1) return game;
  const { town } = game, { rolls } = town, folk = town.folk?.map((person, i) => ({ ...someone(town, i), ...person }));
  return { ...game, version: 2 as const, town: { ...town, rolls, folk, trips: 0, cleared: {}, relics: [] }, trip: null, beats: [], beaten: 0 };
}
/** Reads a save back, or null when it is missing or from another shape of the game. */
export function restore(raw: string | null): Game | null {
  if (!raw) return null;
  try {
    const game = catchUp(JSON.parse(raw) as Game), town = game?.town;
    const whole = game?.version === 2 && Number.isFinite(game.seed) && game.table?.columns?.length === 7 && game.seats?.length === 2 && Number.isFinite(game.run)
      && [town?.day, town?.minute, town?.bell, town?.store?.food, town?.store?.wood, town?.store?.stone].every(n => Number.isFinite(n) && n! >= 0) && town.bell >= 1 && town.bell <= 3
      && town.folk?.length > 0 && Array.isArray(town.offer) && town.places?.every(p => (p.lot === 99 || (p.lot >= 0 && p.lot < LOTS.length)) && !!p.kind && p.level > 0 && !!p.need)
      && town.folk.every(p => CALLINGS.includes(p.calling) && p.level > 0 && !!p.gear) && Array.isArray(town.relics) && (!game.trip || (!!WILDS[game.trip.place] && game.trip.party.every(f => !!town.folk[f.id])));
    return whole ? { ...game, ring: null, beats: [] } : null;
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
  for (let i = 0; there[name] && !there[name](game) && i < 4000; i++) {
    for (const kind of [...game.town.offer]) { const lot = bestLot(game.town, kind); if (canBegin(game.town, kind, lot)) game = build(game, kind, lot); }
    const next = plays(game).length ? pick(game, 3, 90) : null;
    game = next ? play(game, next.column, next.seat) : draw(game);
  }
  return { ...game, ring: null };
}
