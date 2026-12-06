import { expect, it } from 'vitest';
import { availableColumns, buildCamp, chooseDayFocus, chooseFoundation, chooseRoute, collectTimber, combatAction, newGame, nextRound, playCard, restoreGame, roster, scentTableau, worldMinutes, maxHp, type Game } from './game';
import { advanceSession, newSession, restartSession } from './restarts';

function chapter(): Game {
  let game = newGame(42);
  while (!game.scentFound) game = playCard(game, availableColumns(game)[0]);
  game = nextRound(game);
  while (game.stage === 'scent') game = playCard(game, availableColumns(game)[0]);
  return nextRound(nextRound(game));
}
function receive(game: Game, count: number): Game {
  for (let i = 0; i < count; i++) {
    expect(availableColumns(game).length).toBeGreaterThan(0);
    game = playCard(game, availableColumns(game)[0]);
    expect(restoreGame(JSON.stringify(game))).toEqual(game);
  }
  return game;
}
function finishRound(game: Game): Game {
  for (const id of roster(game)) {
    if (!game.used.includes(id)) game = nextRound(chooseFoundation(game, id));
  }
  return nextRound(game);
}
it('commits focus for a day and a route for a round, with proportionate daylight', () => {
  const start = chapter();
  expect(start.day).toBe(2);
  expect(start.stage).toBe('paths');
  expect(chooseRoute(start, 'ridge')).toBe(start);
  let game = chooseDayFocus(start, 'provisions');
  expect(chooseDayFocus(game, 'courage')).toBe(game);
  game = chooseRoute(game, 'meadow');
  expect(roster(game)).toEqual(['berries']);
  expect(chooseFoundation(game, 'combat')).toBe(game);
  expect(chooseFoundation(game, 'hero')).toBe(game);
  game = nextRound(chooseFoundation(game, 'berries'));
  expect(worldMinutes(game)).toBe(280);
  game = nextRound(game);
  expect(game.period).toBe(1);
  expect(game.dayFocus).toBe('provisions');
  game = finishRound(chooseRoute(game, 'meadow'));
  expect(game.period).toBe(2);
  game = finishRound(chooseRoute(game, 'meadow'));
  expect(game.day).toBe(3);
  expect(game.dayFocus).toBeNull();
  expect(game.period).toBe(0);
});
it('proves all silverleaf discovery branches succeed, and collects timber exactly once', () => {
  const start = chooseRoute(chooseDayFocus(chapter(), 'provisions'), 'grove');
  let completions = 0;
  const explore = (game: Game) => {
    expect(restoreGame(JSON.stringify(game))).toEqual(game);
    if (game.stage === 'grove-reward') { completions++; expect(game.aspenUnlocked).toBe(true); return; }
    const moves = availableColumns(game);
    expect(moves.length).toBeGreaterThan(0);
    for (const move of moves) explore(playCard(game, move));
  };
  explore(start);
  expect(completions).toBe(4);
  let game = start;
  while (game.stage === 'grove-trail') game = playCard(game, availableColumns(game)[0]);
  game = nextRound(game);
  expect(game.used).toEqual(['trail']);
  game = chooseFoundation(game, 'aspen');
  game = receive(game, 6);
  expect(game.stage).toBe('harvest');
  expect(game.wood).toBe(0);
  game = collectTimber(game);
  expect(game.wood).toBe(4);
  expect(game.selected).toBeNull();
  expect(collectTimber(game)).toBe(game);
  expect(chooseFoundation(game, 'aspen')).toBe(game);
});
it('uses receipt charge for guarded combat, earns a blueprint and builds a recurring camp', () => {
  let game = chooseRoute(chooseDayFocus(chapter(), 'courage'), 'ridge');
  game = chooseFoundation(game, 'combat');
  game = receive(game, 6);
  expect(availableColumns(game)).toEqual([]);
  expect(game.battle?.charge).toBe(6);
  game = combatAction(game, 'brace');
  expect(game.battle?.guard).toBe(5);
  game = combatAction(game, 'bite');
  expect(game.hp).toBe(maxHp(game));
  expect(game.battle?.hp).toBe(5);
  game = receive(game, 6);
  game = combatAction(game, 'bite');
  expect(game.stage).toBe('victory');
  expect(game.victories).toBe(1);
  expect(game.campBlueprint).toBe(true);
  expect(combatAction(game, 'bite')).toBe(game);
  expect(restoreGame(JSON.stringify(game))).toEqual(game);
  game = nextRound(game);
  expect(game.battle).toBeNull();
  const supplied = { ...game, wood: 4 };
  game = buildCamp(supplied);
  expect(game.wood).toBe(1);
  expect(game.campBuilt).toBe(true);
  expect(buildCamp(game)).toBe(game);
  expect(roster(game)).not.toContain('camp');
  game = finishRound(game);
  game = chooseRoute(game, 'meadow');
  expect(roster(game)).toContain('camp');
  let resting = chooseFoundation({ ...game, hp: 7, tableau: scentTableau(game.seed) }, 'camp');
  expect(resting.campRank).toBe(1);
  resting = receive(resting, 3);
  expect(resting.hp).toBe(10);
  expect(resting.campRank).toBe(4);
  expect(availableColumns(resting)).toEqual([]);
  expect(nextRound(resting).used).toContain('camp');
});
it('retains wounds on retreat, permits berry healing, and recovers without a soft lock', () => {
  let game = chooseFoundation(chooseRoute(chooseDayFocus(chapter(), 'provisions'), 'ridge'), 'combat');
  game = receive(game, 1);
  game = combatAction(game, 'bite');
  expect(game.hp).toBe(maxHp(game) - 3);
  expect(game.battle?.hp).toBe(11);
  game = combatAction({ ...game, berries: 2 }, 'heal');
  expect(game.hp).toBe(maxHp(game));
  expect(game.berries).toBe(1);
  game = combatAction({ ...game, hp: 1, battle: { ...game.battle!, charge: 1 } }, 'bite');
  expect(game.stage).toBe('recovery');
  game = nextRound(game);
  expect(game.hp).toBe(6);
  expect(game.used).toContain('combat');
  expect(game.battle?.hp).toBe(10);
});
it('gives Day restart a separate checkpoint and preserves new progression across saves', () => {
  const base = chapter();
  let session = advanceSession(newSession(42), base);
  session = advanceSession(session, chooseDayFocus(session.game, 'courage'));
  session = advanceSession(session, chooseRoute(session.game, 'ridge'));
  expect(restartSession(session, 'round').game.dayFocus).toBe('courage');
  expect(restartSession(session, 'round').game.route).toBeNull();
  expect(restartSession(session, 'day').game.day).toBe(2);
  expect(restartSession(session, 'day').game.dayFocus).toBeNull();
  expect(restartSession(session, 'full').game.stage).toBe('opening');
  expect(restoreGame(JSON.stringify(session.game))).toEqual(session.game);
});
it('migrates the earlier berry-only save without dropping its turn or resources', () => {
  let game = chooseFoundation(chooseRoute(chooseDayFocus(chapter(), 'provisions'), 'meadow'), 'berries');
  game = receive(game, 1);
  const legacy = { version: 2, seed: game.seed, tableau: game.tableau, rank: game.rank, receipts: game.receipts,
    round: game.round, stage: game.stage, scentFound: game.scentFound, heroRank: game.heroRank, berryRank: game.berryRank,
    selected: game.selected, used: game.used, berries: game.berries };
  const restored = restoreGame(JSON.stringify(legacy))!;
  expect(restored.rank).toBe(game.rank);
  expect(restored.receipts).toBe(1);
  expect(restored.berries).toBe(game.berries);
  expect(restored.selected).toBe('berries');
  expect(restored.tableau).toEqual(game.tableau);
  expect(restored.day).toBe(2);
  expect(restored.aspenUnlocked).toBe(false);
});
