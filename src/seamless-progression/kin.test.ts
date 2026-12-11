import { expect, it } from 'vitest';
import { availableColumns, bitePower, chooseDayFocus, chooseFoundation, chooseRoute, maxHp, newGame, nextRound, playCard, restoreGame, roster, worldMinutes, type Game } from './game';
import { advanceSession, newSession, restartSession, restoreSession } from './restarts';

function firstNight(): Game {
  let game = newGame(42);
  while (!game.scentFound) game = playCard(game, availableColumns(game)[0]);
  const dawn = nextRound(game);
  expect(dawn.kinUsedDay).toBe(1);
  game = dawn;
  while (game.stage === 'scent') game = playCard(game, availableColumns(game)[0]);
  return nextRound(game);
}
function completeDay(game: Game): Game {
  for (let round = 0; round < 3; round++) {
    game = chooseRoute(game.dayFocus ? game : chooseDayFocus(game, 'provisions'), 'meadow');
    game = chooseFoundation(game, 'berries');
    if (availableColumns(game).length) game = playCard(game, availableColumns(game)[0]);
    game = nextRound(nextRound(game));
  }
  return game;
}
it('puts a once-daily kin grouping before morning and excludes Hero from daytime activity rosters', () => {
  let game = firstNight();
  expect(game.stage).toBe('kin');
  expect(game.day).toBe(2);
  expect(worldMinutes(game)).toBe(-60);
  expect(game.selected).toBe('hero');
  expect(chooseDayFocus(game, 'courage')).toBe(game);
  game = nextRound(game);
  expect(game.kinUsedDay).toBe(2);
  expect(game.stage).toBe('paths');
  const settledXp = game.heroXp;
  expect(nextRound(game)).toBe(game);
  game = chooseRoute(chooseDayFocus(game, 'provisions'), 'meadow');
  expect(roster(game)).toEqual(['berries']);
  expect(chooseFoundation(game, 'hero')).toBe(game);
  expect(game.heroXp).toBe(settledXp);
  game = completeDay(game);
  expect(game.stage).toBe('kin');
  expect(game.day).toBe(3);
  expect(game.kinUsedDay).toBe(2);
});
it('replays actual accomplishments as memory cards without duplicating any world rewards', () => {
  let game = firstNight();
  expect(game.memories.dig).toBe(1);
  expect(game.memories.trail).toBe(12);
  expect(game.tableau.columns.flat().every(card => card.memory)).toBe(true);
  const before = { berries: game.berries, wood: game.wood, victories: game.victories, dailyFeats: game.dailyFeats, hp: game.hp };
  const level = game.heroLevel;
  for (let i = 0; i < 8; i++) game = playCard(game, availableColumns(game)[0]);
  expect(game.kinPendingXp).toBe(16);
  expect(game.heroLevel).toBe(level);
  expect(game.berries).toBe(before.berries);
  expect(game.wood).toBe(before.wood);
  expect(game.victories).toBe(before.victories);
  expect(game.dailyFeats).toEqual(before.dailyFeats);
  expect(game.hp).toBe(before.hp);
  expect(game.tableau.columns.flat()).toHaveLength(27);
  expect(restoreGame(JSON.stringify(game))).toEqual(game);
  const dawn = nextRound(game);
  expect(dawn.heroLevel).toBeGreaterThan(level);
  expect(maxHp(dawn)).toBeGreaterThan(maxHp(game));
  expect(bitePower(dawn)).toBeGreaterThan(bitePower(game));
  expect(dawn.nightReport?.xp).toBe(26);
  expect(dawn.kinPendingXp).toBe(0);
  expect(dawn.nightBonus).toBe(0);
});
it('awards direct night experience once and rolls it back with saved turn/day checkpoints', () => {
  let session = advanceSession(newSession(42), firstNight());
  const before = session.game;
  session = advanceSession(session, playCard(session.game, availableColumns(session.game)[0]));
  session = advanceSession(session, nextRound(session.game));
  const after = session.game;
  expect(after.nightReport?.xp).toBe(before.nightBonus + 2);
  const restored = restoreSession(JSON.stringify(session))!;
  expect(restored).toEqual(session);
  expect(nextRound(restored.game)).toBe(restored.game);
  const restart = restartSession(restored, 'day');
  expect(restart.game).toEqual(before);
  const repeated = advanceSession(restart, nextRound(playCard(restart.game, availableColumns(restart.game)[0])));
  expect(repeated.game.heroXp).toBe(after.heroXp);
  expect(repeated.game.heroLevel).toBe(after.heroLevel);
  expect(repeated.game.hp).toBe(after.hp);
});
