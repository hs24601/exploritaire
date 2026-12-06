import { availableColumns, playCard, type Game } from './game';

/** Plan from visible cards only; generated refills remain unknown until they arrive. */
export function planSeamlessReceipts(game: Game, depthLimit = 12): number[] {
  const known = new Set(game.tableau.columns.flat().map(card => card.id));
  const memo = new Map<string, number[]>();
  let budget = 12000;
  const search = (state: Game, depth: number): number[] => {
    if (!depth || --budget < 0) return [];
    const key = `${depth}/${state.stage}/${state.rank}/${state.scentFound}/${state.tableau.columns.map(cards => cards.map(card => card.id).join(',')).join('/')}`;
    const cached = memo.get(key);
    if (cached) return cached;
    let best: number[] = [];
    for (const column of availableColumns(state)) {
      const cards = state.tableau.columns[column];
      if (!known.has(cards[cards.length - 1].id)) continue;
      const path = [column, ...search(playCard(state, column), depth - 1)];
      if (path.length > best.length) best = path;
      if (best.length === depth) break;
    }
    memo.set(key, best);
    return best;
  };
  return search(game, Math.min(known.size, Math.max(0, depthLimit)));
}
