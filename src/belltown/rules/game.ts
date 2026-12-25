// The golf table and the town, tied together: every card played rings the bell once.
import { dealTable, front, legalPlays, noise, step, stockRank, take, type Play, type Rank, type Table } from '../../hollow/rules/table';
import { CARD_TIME, DRAW_TIME, FULL, GOODS, GRAIN, powerOf, type Kind } from './data';
import { assign, begin, copy, holds, newTown, rest, ring, someone, type Ring, type Town } from './town';
import { advance, carried, cast as useArt, lull, setOut, type Beat, type Trip } from './trip';
import { PARTY, PLACES, WILDS, type PlaceId } from './wilds';

export interface Game { version: 2; seed: number; town: Town; table: Table; seats: Rank[]; run: number; turned: number; ring: Ring | null; rings: number;
  /** Out beyond the town, while the rest of it carries on. */
  trip: Trip | null;
  /** What the last card, draw or art did out there, and a count so the view knows it is new. */
  beats: Beat[]; beaten: number;
}

export const plays = (game: Pick<Game, 'table' | 'seats'>): Play[] => legalPlays(game.table, game.seats);
/** A fresh foundation card always has somewhere to go, so a draw never lands dead. */
function alive(game: Game): Game {
  if (plays(game).length) return game;
  const loose = game.table.bound.flatMap((held, i) => (held ? [] : [i])), column = loose[Math.floor(noise(game.seed, game.turned) * loose.length)], seats = game.seats.slice();
  seats[seats.length - 1] = step(front(game.table, column)!.rank, noise(game.seed, game.turned + 7) < 0.5 ? 1 : -1);
  return { ...game, seats };
}
export const newGame = (seed: number): Game => alive({ version: 2, seed, town: newTown(seed), table: dealTable(seed, GRAIN), seats: [stockRank(seed, 0), stockRank(seed, 1)], run: 0, turned: 2, ring: null, rings: 0, trip: null, beats: [], beaten: 0 });

export function play(game: Game, column: number, seat: number): Game {
  if (!plays(game).some(p => p.column === column && p.seat === seat)) return game;
  const { table, card } = take(game.table, column), run = game.run + 1, done = ring(game.town, powerOf(run), CARD_TIME), { town } = done;
  town.today.best = Math.max(town.today.best, run); town.total.best = Math.max(town.total.best, run);
  const next: Game = { ...game, town, table, seats: game.seats.map((rank, i) => (i === seat ? card.rank : rank)), run, ring: done.ring, rings: game.rings + 1 };
  return game.trip ? after(next, advance(game.trip, town, powerOf(run), seat)) : next;
}
/** The same card, seen from out there. Roots may take hold of columns; three always stay open. */
function after(game: Game, { trip, town, beats, bind }: { trip: Trip; town: Town; beats: Beat[]; bind: number }): Game {
  let { table } = game;
  if (trip.stage !== 'fight' && table.bound.some(Boolean)) table = { ...table, bound: table.bound.map(() => false) };
  else if (bind) {
    const bound = table.bound.slice(), loose = bound.flatMap((held, i) => (held ? [] : [i]));
    for (let k = Math.min(bind, loose.length - 3); k > 0; k--) bound[loose.splice(Math.floor(noise(trip.seed + trip.cards, k * 7) * loose.length), 1)[0]] = true;
    table = { ...table, bound };
  }
  return { ...game, trip, town, table, beats, beaten: game.beaten + 1 };
}
export function draw(game: Game): Game {
  const { town, ring: out } = rest(game.town, DRAW_TIME);
  const next: Game = { ...game, town, seats: game.seats.map((_, i) => stockRank(game.seed, game.turned + i)), run: 0, turned: game.turned + game.seats.length, ring: out, rings: game.rings + 1 };
  return alive(game.trip ? after(next, lull(game.trip, town)) : next);
}
export function build(game: Game, kind: Kind, lot: number): Game {
  const town = begin(game.town, kind, lot);
  return town === game.town ? game : { ...game, town };
}

/* ---------- Beyond the town ---------- */
/** Whisperwood is open from the start. Every other place opens when the one before it has been cleared. */
export const reachable = (town: Town, place: PlaceId) => { const i = PLACES.indexOf(place); return i === 0 || !!town.cleared[PLACES[i - 1]]; };
export const starsOf = (town: Town, place: PlaceId) => town.cleared[place] ?? 0;
export const canGo = (town: Town, who: number[]) => who.length > 0 && who.length <= PARTY && new Set(who).size === who.length && who.every(id => town.folk[id] && !town.folk[id].worn && !town.folk[id].away);
/** Three leave by the south road. The town goes on without them, on the same cards. */
export function depart(game: Game, place: PlaceId, who: number[]): Game {
  if (game.trip || !reachable(game.town, place) || !canGo(game.town, who)) return game;
  const town = copy(game.town);
  town.trips++;
  who.forEach(id => { town.folk[id].away = true; });
  assign(town);
  return { ...game, town, trip: setOut(town, place, who, starsOf(town, place), game.seed + town.trips * 101), beats: [], beaten: game.beaten + 1 };
}
export function cast(game: Game, who: number, foe?: number): Game {
  const done = game.trip && useArt(game.trip, game.town, who, foe);
  return done ? after(game, done) : game;
}
/** Back up the south road with whatever was found, and whoever. */
export function comeHome(game: Game): Game {
  const { trip } = game;
  if (!trip) return game;
  const town = copy(game.town), got = carried(trip), won = trip.stage === 'won', fell = trip.stage === 'fell';
  for (const good of GOODS) town.store[good] = Math.min(Math.max(holds(town), town.store[good]), town.store[good] + got[good]);
  trip.party.forEach(({ id }) => { town.folk[id].away = false; town.folk[id].worn = fell; });
  for (let i = 0; i < trip.found && town.folk.length < FULL; i++) town.folk.push(someone(town, town.folk.length));
  if (won) {
    town.cleared = { ...town.cleared, [trip.place]: trip.stars + 1 };
    if (!town.relics.includes(trip.place)) town.relics = [...town.relics, trip.place];
  }
  assign(town);
  return { ...game, town, trip: null, beats: [], beaten: game.beaten + 1, table: { ...game.table, bound: game.table.bound.map(() => false) } };
}
export const foundRelic = (game: Pick<Game, 'trip' | 'town'>) => (game.trip?.stage === 'won' && !game.town.relics.includes(game.trip.place) ? WILDS[game.trip.place] : null);
