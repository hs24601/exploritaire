// The golf table and the town, tied together: every card played rings the bell once.
import { dealTable, front, legalPlays, noise, step, stockRank, take, type Play, type Rank, type Table } from '../../hollow/rules/table';
import { CARD_TIME, DRAW_TIME, GRAIN, powerOf, type Kind } from './data';
import { begin, newTown, rest, ring, type Ring, type Town } from './town';

export interface Game { version: 1; seed: number; town: Town; table: Table; seats: Rank[]; run: number; turned: number; ring: Ring | null; rings: number }

export const plays = (game: Pick<Game, 'table' | 'seats'>): Play[] => legalPlays(game.table, game.seats);
/** A fresh foundation card always has somewhere to go, so a draw never lands dead. */
function alive(game: Game): Game {
  if (plays(game).length) return game;
  const column = Math.floor(noise(game.seed, game.turned) * 7), seats = game.seats.slice();
  seats[seats.length - 1] = step(front(game.table, column)!.rank, noise(game.seed, game.turned + 7) < 0.5 ? 1 : -1);
  return { ...game, seats };
}
export const newGame = (seed: number): Game => alive({ version: 1, seed, town: newTown(seed), table: dealTable(seed, GRAIN), seats: [stockRank(seed, 0), stockRank(seed, 1)], run: 0, turned: 2, ring: null, rings: 0 });

export function play(game: Game, column: number, seat: number): Game {
  if (!plays(game).some(p => p.column === column && p.seat === seat)) return game;
  const { table, card } = take(game.table, column), run = game.run + 1, done = ring(game.town, powerOf(run), CARD_TIME), { town } = done;
  town.today.best = Math.max(town.today.best, run); town.total.best = Math.max(town.total.best, run);
  return { ...game, town, table, seats: game.seats.map((rank, i) => (i === seat ? card.rank : rank)), run, ring: done.ring, rings: game.rings + 1 };
}
export function draw(game: Game): Game {
  const { town, ring: out } = rest(game.town, DRAW_TIME);
  return alive({ ...game, town, seats: game.seats.map((_, i) => stockRank(game.seed, game.turned + i)), run: 0, turned: game.turned + game.seats.length, ring: out, rings: game.rings + 1 });
}
export function build(game: Game, kind: Kind, lot: number): Game {
  const town = begin(game.town, kind, lot);
  return town === game.town ? game : { ...game, town };
}
