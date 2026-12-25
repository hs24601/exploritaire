// The one table both loops play on. Pure: no React, no storage.
//
// Columns are places, foundations are people, the stock is stamina and a run is
// momentum. Town shifts and Underroot fights differ only in what a job does to
// the place behind a column; everything here is shared.
import { adjacent, type Rank } from '../../village/rules/golf';

export type { Rank };
export { adjacent };

export const COLUMNS = 7;
export const ROWS = 4;
/** Every fifth card of a run is a flourish: its job counts double, then triple... */
export const FLOURISH = 5;
export const MAX_FLOURISH = 4;

export interface TableCard { id: number; rank: Rank }

export interface Table {
  /** Back card first; the last card of a column is its front (playable) card. */
  columns: TableCard[][];
  /** Rooted columns can't be played until a neighbouring column is. */
  bound: boolean[];
  seed: number;
  /** Id of the next card to be dealt. */
  cursor: number;
  /** 0..1: how often a dealt card follows the one in front of it. High grain runs, low grain snags. */
  grain: number;
}

/** Deterministic per-card noise, so a saved table deals the same cards again. */
export function noise(seed: number, n: number): number {
  let t = (seed + Math.imul(n + 1, 0x9e3779b1)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const step = (rank: Rank, by: number) => ((rank - 1 + by + 26) % 13 + 1) as Rank;

/** The card dealt behind `ahead`. With grain it is one step away, so clearing the front keeps a run alive. */
function dealRank(seed: number, id: number, grain: number, ahead?: Rank): Rank {
  const roll = noise(seed, id * 3);
  if (ahead && roll < grain) return step(ahead, noise(seed, id * 3 + 1) < 0.5 ? 1 : -1);
  const rank = (1 + Math.floor(noise(seed, id * 3 + 2) * 13)) as Rank;
  // Two equal ranks in a row are a dead weight nobody can plan around.
  return rank === ahead ? step(rank, 2 + Math.floor(roll * 9)) : rank;
}

export function dealTable(seed: number, grain: number): Table {
  let id = 0;
  const columns = Array.from({ length: COLUMNS }, () => {
    const cards: TableCard[] = [];
    for (let row = 0; row < ROWS; row++) {
      const card = { id, rank: dealRank(seed, id, grain, cards[0]?.rank) };
      id++;
      cards.unshift(card);
    }
    return cards;
  });
  return { columns, bound: Array(COLUMNS).fill(false), seed, cursor: id, grain };
}

export const front = (table: Table, column: number): TableCard | undefined => {
  const cards = table.columns[column];
  return cards?.[cards.length - 1];
};

/** A foundation holding a wild card takes anything. */
export const WILD = 0 as Rank;

export const fits = (table: Table, column: number, foundation: Rank): boolean => {
  const card = front(table, column);
  return !!card && !table.bound[column] && (foundation === WILD || adjacent(card.rank, foundation, true));
};

export interface Play { column: number; seat: number }

/** Every column + foundation pair that is legal right now. */
export function legalPlays(table: Table, foundations: Rank[]): Play[] {
  const plays: Play[] = [];
  for (let column = 0; column < COLUMNS; column++)
    for (let seat = 0; seat < foundations.length; seat++)
      if (fits(table, column, foundations[seat])) plays.push({ column, seat });
  return plays;
}

const refill = (table: Table, cards: TableCard[], cursor: number): TableCard =>
  ({ id: cursor, rank: dealRank(table.seed, cursor, table.grain, cards[0]?.rank) });

/** Take the front card. A new card slides in at the back, and rooted neighbours come free. */
export function take(table: Table, column: number): { table: Table; card: TableCard; freed: number[] } {
  const cards = table.columns[column];
  const card = cards[cards.length - 1];
  const rest = cards.slice(0, -1);
  const columns = table.columns.slice();
  columns[column] = [refill(table, rest, table.cursor), ...rest];
  const freed = [column - 1, column + 1].filter(c => table.bound[c]);
  const bound = freed.length ? table.bound.map((b, c) => b && !freed.includes(c)) : table.bound;
  return { table: { ...table, columns, bound, cursor: table.cursor + 1 }, card, freed };
}

/** Send the front cards of these columns to the back, so the next ones come forward. */
export function trample(table: Table, columns: number[]): Table {
  const next = table.columns.slice();
  for (const c of columns) next[c] = [next[c][next[c].length - 1], ...next[c].slice(0, -1)];
  return { ...table, columns: next };
}

/** Replace the front card of every column with a fresh one from the deck. */
export function freshFronts(table: Table): Table {
  let { cursor } = table;
  const columns = table.columns.map(cards => {
    const behind = cards.slice(0, -1);
    return [...behind, { id: cursor, rank: dealRank(table.seed, cursor++, table.grain, behind[behind.length - 1]?.rank) }];
  });
  return { ...table, columns, cursor, bound: Array(COLUMNS).fill(false) };
}

/** A turn never opens dead: if nothing fits, the first free column's front is re-dealt to fit. */
export function openAlive(table: Table, foundations: Rank[]): Table {
  if (!foundations.length || legalPlays(table, foundations).length) return table;
  const free = Array.from({ length: COLUMNS }, (_, c) => (c + table.cursor) % COLUMNS).find(c => !table.bound[c]);
  if (free === undefined) return table;
  const cards = table.columns[free].slice();
  const seat = foundations[table.cursor % foundations.length];
  cards[cards.length - 1] = { id: table.cursor, rank: step(seat, noise(table.seed, table.cursor) < 0.5 ? 1 : -1) };
  return { ...table, cursor: table.cursor + 1, columns: table.columns.map((c, i) => (i === free ? cards : c)) };
}

/** The stock card a seat turns up next. Ranks already on the table's fronts are a touch likelier to follow. */
export const stockRank = (seed: number, n: number): Rank => (1 + Math.floor(noise(seed ^ 0x51ab, n) * 13)) as Rank;

/** What one job is worth at this point of a run (run counts this card). */
export const jobsFor = (run: number, every = FLOURISH): number =>
  run % every ? 1 : Math.min(MAX_FLOURISH, 1 + run / every);
