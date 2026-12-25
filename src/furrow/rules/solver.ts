// Looks for the longest run through the cards a person can see. Drives Auto and the simulation's bots,
// and picks the better foundation when a tapped card fits both (only: that card's column).
import { front, legalPlays, take, type Play, type Rank, type Table } from '../../hollow/rules/table';
import type { Game } from './game';

/** How far a run could go from here through the cards that can be seen. */
export function reach(from: Table, foundations: Rank[], depth: number, budget: number, known = from.cursor): number {
  let left = budget;
  const search = (table: Table, seats: Rank[], deep: number): number => {
    const open = legalPlays(table, seats);
    let best = open.length * 0.2;
    if (!deep) return best;
    for (const move of open) {
      const card = front(table, move.column)!;
      if (card.id >= known || left-- <= 0) continue;
      best = Math.max(best, 1 + search(take(table, move.column).table, seats.map((r, i) => (i === move.seat ? card.rank : r)), deep - 1));
    }
    return best;
  };
  return search(from, foundations, depth);
}
export function plan(game: Pick<Game, 'table' | 'seats'>, depth = 8, budget = 700, only?: number): Play | null {
  let choice: Play | null = null, top = -1;
  const first = legalPlays(game.table, game.seats).filter(move => only === undefined || move.column === only);
  for (const move of first) {
    const card = front(game.table, move.column)!;
    const score = reach(take(game.table, move.column).table, game.seats.map((r, i) => (i === move.seat ? card.rank : r)), depth - 1, Math.max(40, Math.floor(budget / first.length)), game.table.cursor);
    if (score > top) { top = score; choice = move; }
  }
  return choice;
}
