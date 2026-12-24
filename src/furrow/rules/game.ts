// The golf table and the farm, tied together: every card played is one thing done on the farm.
import { dealTable, front, legalPlays, noise, step, stockRank, take, type Play, type Rank, type Table } from '../../hollow/rules/table';
import { GRAIN, powerOf, type Power } from './data';
import { newFarm, type Farm } from './farm';
import { act, breathe, type Beat } from './work';

export interface Game {
  version: 1; seed: number;
  farm: Farm; table: Table;
  /** The farmer's foundation, and Banks's once he has moved in. */
  seats: Rank[];
  run: number; turned: number;
  beat: Beat | null; beats: number;
}

export const newGame = (seed: number): Game => alive({
  version: 1, seed, farm: newFarm(seed), table: dealTable(seed, GRAIN[0]), seats: [stockRank(seed, 0)], run: 0, turned: 1, beat: null, beats: 0,
});

export const plays = (game: Game): Play[] => legalPlays(game.table, game.seats);
export const power = (game: Game): Power => powerOf(game.run);

/** A fresh foundation card always has somewhere to go, so a draw never lands dead. */
function alive(game: Game): Game {
  if (plays(game).length) return game;
  const column = Math.floor(noise(game.seed, game.turned) * 7);
  const seats = game.seats.slice();
  seats[seats.length - 1] = step(front(game.table, column)!.rank, noise(game.seed, game.turned + 7) < 0.5 ? 1 : -1);
  return { ...game, seats };
}

export function play(game: Game, column: number, seat: number): Game {
  if (!plays(game).some(p => p.column === column && p.seat === seat)) return game;
  const { table, card } = take(game.table, column);
  const run = game.run + 1;
  const { farm, beat } = act(game.farm, powerOf(run), seat as 0 | 1);
  farm.today.best = Math.max(farm.today.best, run);
  farm.total.best = Math.max(farm.total.best, run);
  let seats = game.seats.map((rank, i) => (i === seat ? card.rank : rank));
  let { turned } = game;
  if (farm.mate && seats.length < 2) seats = [...seats, stockRank(game.seed, turned++)];
  return { ...game, farm, table: farm.mate && table.grain !== GRAIN[1] ? { ...table, grain: GRAIN[1] } : table, seats, run, turned, beat, beats: game.beats + 1 };
}

export function draw(game: Game): Game {
  const { farm, beat } = breathe(game.farm);
  const seats = game.seats.map((_, i) => stockRank(game.seed, game.turned + i));
  return alive({ ...game, farm, seats, run: 0, turned: game.turned + seats.length, beat, beats: game.beats + 1 });
}
