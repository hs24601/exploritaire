// The golf table and the town, tied together. The villagers next in line load the cards with tokens of their trade; a shift is so many
// stock cards long; when it is rung, that line works off every token collected while the next one is being played for.
import { WILD, dealTable, front, legalPlays, noise, step, stockRank, take, type Play, type Rank, type Table } from '../../hollow/rules/table';
import { FINDS, FIND_AT, GRAIN, HAND, STEPS, TIMES, WILD_AT, powerOf, type Find, type Kind, type Trade } from './data';
import { begin, copy, crewOf, labour, loadsOf, newTown, none, offerAgain, pullsOf, type Load, type Ring, type Rung, type Tally, type Town } from './town';

/** The shift being played for. */
export interface Shift { no: number; crew: number[]; loads: Load[]; /** Stock cards still to turn. */ pulls: number; whole: number; got: Tally; cards: number; best: number }
export interface Token { trade: Trade; n: number }
/** What a streak has just turned up. */
export type Gift = { kind: 'wild' } | { kind: 'find'; find: Find };
export interface Game { version: 3; seed: number; town: Town; table: Table; seats: Rank[]; run: number; turned: number; shift: Shift;
  /** Rung, and being worked off. */
  queue: Rung[];
  wilds: number; /** This streak has had a wild card laid in it. */ eased: boolean; gift: Gift | null; gifts: number;
  /** How many times the bell has rung, and how strong the last one was. */
  struck: number; tone: number;
  /** What the last step of work did, and how many there have been. */
  ring: Ring | null; steps: number;
}

export const plays = (game: Pick<Game, 'table' | 'seats'>): Play[] => legalPlays(game.table, game.seats);
/** A fresh foundation card always has somewhere to go, so a draw never lands dead. */
function alive(game: Game): Game {
  if (plays(game).length) return game;
  const loose = game.table.bound.flatMap((held, i) => (held ? [] : [i])), column = loose[Math.floor(noise(game.seed, game.turned) * loose.length)], seats = game.seats.slice();
  seats[seats.length - 1] = step(front(game.table, column)!.rank, noise(game.seed, game.turned + 7) < 0.5 ? 1 : -1);
  return { ...game, seats };
}
export function lineUp(town: Town, no: number): Shift {
  const crew = crewOf(town, no), pulls = pullsOf(town, no);
  return { no, crew, loads: loadsOf(town, crew), pulls, whole: pulls, got: none(), cards: 0, best: 0 };
}
/** What a card carries this shift. Some hold a little more than others. */
export function tokenOf({ seed, shift }: Pick<Game, 'seed' | 'shift'>, id: number): Token {
  const deal = seed ^ (shift.no + 1) * 7919, last = shift.loads[shift.loads.length - 1];
  let at = noise(deal, id * 2);
  const { trade, n } = shift.loads.find(load => (at -= load.share) < 0) ?? last;
  return { trade, n: Math.max(1, Math.round(n * (0.7 + noise(deal, id * 2 + 1) * 0.6))) };
}
export function newGame(seed: number): Game {
  const town = newTown(seed), all: Tally = { food: 6, wood: 10, stone: 0, build: 8 };
  // The other half of the town is at work already, so there is something to see from the first card.
  const at: Rung = { no: 0, crew: crewOf(town, 1), all, left: { ...all }, steps: STEPS, cards: 0, best: 0 };
  return alive({ version: 3, seed, town, table: dealTable(seed, GRAIN), seats: [stockRank(seed, 0), stockRank(seed, 1)], run: 0, turned: 2, shift: lineUp(town, 0), queue: [{ ...at, no: -1 }], wilds: 0, eased: false, gift: null, gifts: 0, struck: 0, tone: 1, ring: null, steps: 0 });
}

export function play(game: Game, column: number, seat: number): Game {
  if (!plays(game).some(p => p.column === column && p.seat === seat)) return game;
  const { table, card } = take(game.table, column), run = game.run + 1, { shift } = game, { trade, n } = tokenOf(game, card.id);
  const next: Game = { ...game, table, seats: game.seats.map((rank, i) => (i === seat ? card.rank : rank)), run,
    shift: { ...shift, got: { ...shift.got, [trade]: shift.got[trade] + n * TIMES[powerOf(run)] }, cards: shift.cards + 1, best: Math.max(shift.best, run) } };
  return reward(next);
}
/** What is still to be found, the most useful first. */
export const unfound = (town: Town) => (Object.keys(FINDS) as Find[]).filter(id => !town.found.includes(id) && (id !== 'smithy' || town.trips > 0));
function reward(game: Game): Game {
  const { run, town } = game, open = unfound(town);
  if (run === FIND_AT && open.length) {
    // One of the next three, so no two towns grow quite alike.
    const find = open[Math.floor(noise(game.seed, game.turned * 31 + run) * Math.min(3, open.length))], next = copy(town);
    next.found.push(find);
    if (FINDS[find].plan) offerAgain(next, FINDS[find].plan!);
    return { ...game, town: next, gift: { kind: 'find', find }, gifts: game.gifts + 1 };
  }
  if (run === WILD_AT && !game.eased && game.wilds < HAND) return { ...game, wilds: game.wilds + 1, gift: { kind: 'wild' }, gifts: game.gifts + 1 };
  return game;
}
/** Lay a wild card on a foundation: the next card can be any at all, and the streak goes on. */
export function wild(game: Game, seat: number): Game {
  if (!game.wilds || game.seats[seat] === undefined || game.seats[seat] === WILD) return game;
  return { ...game, wilds: game.wilds - 1, eased: true, seats: game.seats.map((rank, i) => (i === seat ? WILD : rank)) };
}
const turnUp = (game: Game): Game => alive({ ...game, seats: game.seats.map((_, i) => stockRank(game.seed, game.turned + i)), run: 0, eased: false, turned: game.turned + game.seats.length });
/** Turn up the stock. When it has run out, the bell rings instead. */
export function draw(game: Game): Game {
  const { shift } = game;
  return shift.pulls ? turnUp({ ...game, shift: { ...shift, pulls: shift.pulls - 1 } }) : ringOut(game);
}
/** The shift is over: its line goes to work on what was collected, and the next one steps up and loads the cards. */
export function ringOut(game: Game): Game {
  const { no, crew, got, cards, best } = game.shift, rung: Rung = { no, crew, all: got, left: { ...got }, steps: STEPS, cards, best };
  return turnUp({ ...game, shift: lineUp(game.town, no + 1), queue: [...game.queue, rung], struck: game.struck + 1, tone: powerOf(best) });
}
/** The next step of whatever has been rung. */
export function work(game: Game): Game {
  const [first, ...rest] = game.queue;
  if (!first) return game;
  const { town, rung, ring } = labour(game.town, first);
  return { ...game, town, ring, queue: rung.steps ? [rung, ...rest] : rest, steps: game.steps + 1 };
}
/** Everything that has been rung, done at once. */
export const settle = (game: Game): Game => { let next = game; while (next.queue.length) next = work(next); return next; };
export function build(game: Game, kind: Kind, lot: number): Game {
  const town = begin(game.town, kind, lot);
  return town === game.town ? game : { ...game, town };
}
