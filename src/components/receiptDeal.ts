export const MINIMUM_RECEIPT_STREAK = 4;
export const MINIMUM_RECEIPT_SEQUENCES = 4;
export const DEAL_ATTEMPTS = 24;

/** Count distinct ordered, stock-free paths. Stop once the deal qualifies. */
export function hasReceiptSequences<State>(state: State, next: (state: State) => Iterable<State>,
  minimumSequences = MINIMUM_RECEIPT_SEQUENCES): boolean {
  let remaining = minimumSequences;
  const visit = (position: State, depth: number): void => {
    if (!depth) {
      remaining--;
      return;
    }
    for (const child of next(position)) {
      visit(child, depth - 1);
      if (!remaining) break;
    }
  };
  visit(state, MINIMUM_RECEIPT_STREAK);
  return remaining === 0;
}

export function findReceiptDeal<State>(deal: () => State, qualifies: (state: State) => boolean,
  fallback: (last: State) => State): State {
  let candidate = deal();
  for (let attempt = 1; attempt <= DEAL_ATTEMPTS; attempt++) {
    if (qualifies(candidate)) return candidate;
    if (attempt < DEAL_ATTEMPTS) candidate = deal();
  }
  return fallback(candidate);
}

export function* validReceiptSteps<State>(state: State, count: number, play: (state: State, column: number) => State) {
  for (let column = 0; column < count; column++) {
    const next = play(state, column);
    if (next !== state) yield next;
  }
}

/** Certify column tops whose receipts expose the next card underneath. */
export function hasColumnReceiptSequences<Card>(tableau: Card[][], foundation: Card,
  legal: (card: Card, foundation: Card) => boolean): boolean {
  return hasReceiptSequences({ tableau, foundation }, function* (state) {
    for (const [index, column] of state.tableau.entries()) {
      const top = column[column.length - 1];
      if (top === undefined || !legal(top, state.foundation)) continue;
      const next = [...state.tableau];
      next[index] = column.slice(0, -1);
      yield { tableau: next, foundation: top };
    }
  });
}

/** Move existing cards into four opening tops, preserving the deck's cards. */
export function arrangeReceiptTops<Card extends { rank: number }>(deck: Card[], tops: number[], rank: number,
  openingSlot?: number): void {
  const step = rank >= 12 ? -1 : 1;
  const placed = new Set<number>();
  for (const [index, top] of tops.entries()) {
    const wanted = rank + step * (1 + index % 2);
    const source = deck.findIndex((card, slot) => card.rank === wanted && slot !== openingSlot && !placed.has(slot));
    [deck[top], deck[source]] = [deck[source], deck[top]];
    placed.add(top);
  }
}
