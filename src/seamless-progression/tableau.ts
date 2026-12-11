import { adjacent, rng, shuffledDeck, type Rank } from '../village/rules/golf';

export type TableauCard = { id: number; rank: Rank; kind?: 'dig' | 'sap'; memory?: 'dig' | 'berries' | 'aspen' | 'combat' | 'camp' | 'trail' };
export type Tableau = { columns: TableauCard[][]; seed: number; cursor: number };

/** Seed plus cursor keeps infinite refills reproducible across saves. */
export function dealTableau(seed: number): Tableau {
  const deck = shuffledDeck(rng(seed));
  return { seed, cursor: 35, columns: Array.from({ length: 7 }, (_, column) =>
    Array.from({ length: 5 }, (_, row) => ({ id: column * 5 + row, rank: deck[column * 5 + row] }))) };
}

export function legalColumns(tableau: Tableau, foundation: Rank): number[] {
  return tableau.columns.flatMap((cards, column) => cards.length && adjacent(cards[cards.length - 1].rank, foundation, true) ? [column] : []);
}

/** Preserve classic exposed-card play; refill an emptied column with five cards. */
export function receipt(tableau: Tableau, column: number, foundation: Rank, refill = true): { tableau: Tableau; rank: Rank } | null {
  if (!Number.isInteger(column) || !legalColumns(tableau, foundation).includes(column)) return null;
  const cards = tableau.columns[column];
  const rank = cards[cards.length - 1].rank;
  let cursor = tableau.cursor;
  const replacement = cards.length > 1 || !refill ? cards.slice(0, -1) : Array.from({ length: 5 }, () => {
    const id = cursor++;
    return { id, rank: (1 + Math.floor(rng(tableau.seed + id * 7919)() * 13)) as Rank };
  });
  return { rank, tableau: { ...tableau, cursor, columns: tableau.columns.map((cards, i) => i === column ? replacement : cards) } };
}
