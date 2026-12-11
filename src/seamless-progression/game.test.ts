import { expect, it } from 'vitest';
import { newGame, nextRound, playCard, chooseFoundation, chooseDayFocus, chooseRoute, availableColumns, restoreGame, type Game } from './game';

function discover(seed = 42) {
  let game = newGame(seed);
  for (let i = 0; !game.scentFound && i < 35; i++) {
    const legal = availableColumns(game);
    expect(legal.length).toBeGreaterThan(0);
    game = playCard(game, legal[0]);
  }
  return game;
}
function followScent(game: Game) {
  for (let i = 0; i < 12; i++) {
    const legal = availableColumns(game);
    expect(legal).toHaveLength(1);
    game = playCard(game, legal[0]);
    expect(restoreGame(JSON.stringify(game))).toEqual(game);
  }
  return game;
}
it('gates Hero’s first turn behind a fixed path to the last card in its column', () => {
  for (const seed of [1, 42, 999]) {
    const initial = newGame(seed);
    expect(initial.tableau.columns[3][0].kind).toBe('dig');
    expect(nextRound(initial)).toBe(initial);
    expect(playCard(initial, 1)).toBe(initial);
    const found = discover(seed);
    expect(found.scentFound).toBe(true);
    expect(found.stage).toBe('opening');
    expect(found.rank).toBe(4);
    expect(availableColumns(found)).toEqual([]);
    const scent = nextRound(found);
    expect(scent.stage).toBe('scent');
    expect(scent.rank).toBe(1);
    expect(scent.tableau.columns.flat()).toHaveLength(12);
    expect(nextRound(scent)).toBe(scent);
  }
});
it('proves every legal opening branch reaches Dig through all columns and multiple rows', () => {
  const initial = newGame(42);
  const copies = initial.tableau.columns.flat().reduce((counts, card) => {
    counts[card.rank] = (counts[card.rank] ?? 0) + 1;
    return counts;
  }, {} as Record<number, number>);
  expect(Math.max(...Object.values(copies))).toBeLessThanOrEqual(4);
  const completed: number[] = [];
  let branches = 0;
  const explore = (game: Game, path: number[]) => {
    expect(restoreGame(JSON.stringify(game))).toEqual(game);
    if (game.scentFound) {
      expect(new Set(path).size).toBe(7);
      expect(path.length).toBeGreaterThanOrEqual(16);
      expect(path.length).toBeLessThanOrEqual(18);
      expect(game.tableau.columns[3]).toHaveLength(0);
      expect(game.tableau.columns.filter(cards => cards.length <= 2).length).toBeGreaterThanOrEqual(2);
      completed.push(path.length);
      return;
    }
    expect(nextRound(game)).toBe(game);
    const moves = availableColumns(game);
    expect(moves.length, `dead end after columns ${path.join(',')}`).toBeGreaterThan(0);
    if (moves.length > 1) branches++;
    for (const column of moves) explore(playCard(game, column), [...path, column]);
  };
  explore(initial, []);
  expect(completed.sort()).toEqual([16, 18, 18, 18]);
  expect(branches).toBeGreaterThanOrEqual(2);
});
it('clears exactly twelve fixed scent cards, unlocks Berry Patch once and exhausts the temporary clue', () => {
  const completed = followScent(nextRound(discover()));
  expect(completed.stage).toBe('reward');
  expect(completed.receipts).toBe(12);
  expect(completed.tableau.columns.flat()).toHaveLength(0);
  expect(completed.berryRank).toBe(13);
  expect(playCard(completed, 0)).toBe(completed);
  const round = nextRound(completed);
  expect(round.stage).toBe('kin');
  expect(round.used).toEqual([]);
  expect(round.selected).toBe('hero');
  expect(round.round).toBe(2);
  expect(round.tableau.columns.flat()).toHaveLength(35);
  expect(nextRound(round).stage).toBe('paths');
});
it('refreshes the permanent roster once per round and remembers each foundation’s rank', () => {
  let game = chooseRoute(chooseDayFocus(nextRound(nextRound(followScent(nextRound(discover())))), 'provisions'), 'meadow');
  game = chooseFoundation(game, 'berries');
  expect(game.rank).toBe(13);
  const legal = availableColumns(game)[0];
  expect(legal).toBeDefined();
  game = playCard(game, legal);
  expect(game.berries).toBe(1);
  const berryRank = game.rank;
  game = nextRound(game);
  expect(chooseFoundation(game, 'berries')).toBe(game);
  expect(chooseFoundation(game, 'hero')).toBe(game);
  const round = chooseRoute(nextRound(game), 'meadow');
  expect(round.round).toBe(3);
  expect(round.used).toEqual([]);
  expect(chooseFoundation(round, 'berries').rank).toBe(berryRank);
  expect(round.heroRank).toBe(4);
  expect(restoreGame(JSON.stringify(round))).toEqual(round);
});
it('resumes discovery gates and rejects damaged saves', () => {
  let game = newGame(42);
  for (let i = 0; !game.scentFound && i < 35; i++) {
    game = playCard(game, availableColumns(game)[0]);
    expect(restoreGame(JSON.stringify(game))).toEqual(game);
  }
  expect(restoreGame('broken')).toBeNull();
  expect(restoreGame(null)).toBeNull();
  expect(restoreGame(JSON.stringify({ ...game, rank: 0 }))).toBeNull();
  expect(restoreGame(JSON.stringify({ ...game, scentFound: false }))).toBeNull();
  const duplicate = newGame(42);
  duplicate.tableau.columns[0][0].id = duplicate.tableau.columns[1][0].id;
  expect(restoreGame(JSON.stringify(duplicate))).toBeNull();
});
