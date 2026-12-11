import { expect, it } from 'vitest';
import { planSeamlessReceipts } from './autoSolve';
import { newGame, nextRound, playCard, type Game } from './game';

it('plans the authored Dig path and the complete finite scent trail without crossing their gates', () => {
  let game = newGame(42);
  const route = planSeamlessReceipts(game);
  expect(new Set(route).size).toBe(7);
  for (let i = 0; !game.scentFound && i < 35; i++) game = playCard(game, planSeamlessReceipts(game)[0]);
  expect(planSeamlessReceipts(game)).toEqual([]);
  game = nextRound(game);
  const trail = planSeamlessReceipts(game);
  expect(trail).toHaveLength(12);
  for (const column of trail) game = playCard(game, column);
  expect(game.stage).toBe('reward');
  expect(planSeamlessReceipts(game)).toEqual([]);
  expect(nextRound(game).stage).toBe('kin');
  expect(planSeamlessReceipts(nextRound(nextRound(game)))).toEqual([]);
});

it('prefers a longer visible route over the first legal card', () => {
  const base = newGame(42);
  const game: Game = { ...base, stage: 'activities', scentFound: true, round: 2,
    tableau: { seed: 42, cursor: 35, columns: [
      [{ id: 0, rank: 2 }, { id: 1, rank: 6 }],
      [{ id: 2, rank: 10 }, { id: 3, rank: 8 }],
      [{ id: 4, rank: 11 }, { id: 5, rank: 9 }],
      [{ id: 6, rank: 2 }, { id: 7, rank: 12 }],
      [{ id: 8, rank: 2 }, { id: 9, rank: 13 }],
      [{ id: 10, rank: 2 }], [{ id: 11, rank: 2 }],
    ] } };
  const plan = planSeamlessReceipts(game);
  expect(plan[0]).toBe(1);
  expect(plan.length).toBeGreaterThan(1);
  let node = game;
  for (const column of plan) {
    const cards = node.tableau.columns[column];
    expect(cards[cards.length - 1].id).toBeLessThan(35);
    const next = playCard(node, column);
    expect(next).not.toBe(node);
    node = next;
  }
  expect(game.rank).toBe(7);
});
