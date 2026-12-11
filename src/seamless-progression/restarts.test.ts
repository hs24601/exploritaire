import { expect, it } from 'vitest';
import { availableColumns, chooseFoundation, chooseDayFocus, chooseRoute, nextRound, playCard } from './game';
import { advanceSession, newSession, restartSession, restoreSession, type Session } from './restarts';

function unlock(): Session {
  let session = newSession(42);
  for (let i = 0; !session.game.scentFound && i < 35; i++) session = advanceSession(session, playCard(session.game, availableColumns(session.game)[0]));
  session = advanceSession(session, nextRound(session.game));
  for (let i = 0; i < 12; i++) session = advanceSession(session, playCard(session.game, availableColumns(session.game)[0]));
  session = advanceSession(session, nextRound(session.game));
  session = advanceSession(session, nextRound(session.game));
  session = advanceSession(session, chooseDayFocus(session.game, 'provisions'));
  return advanceSession(session, chooseRoute(session.game, 'meadow'));
}
it('restarts a turn including its exact cards, rank, rewards and discovery state', () => {
  const initial = newSession(42);
  const played = advanceSession(initial, playCard(initial.game, 0));
  expect(restartSession(played, 'turn').game).toEqual(initial.game);
  let session = unlock();
  session = advanceSession(session, chooseFoundation(session.game, 'berries'));
  const start = session.game;
  session = advanceSession(session, playCard(session.game, availableColumns(session.game)[0]));
  expect(session.game.berries).toBe(1);
  session = advanceSession(session, nextRound(session.game));
  expect(restartSession(session, 'turn').game).toEqual(start);
  expect(restartSession(session, 'turn').game.used).toEqual([]);
});
it('restarts a round without losing earlier unlocks, and resets later turn checkpoints', () => {
  let session = unlock();
  const start = session.checkpoints.round;
  session = advanceSession(session, chooseFoundation(session.game, 'berries'));
  session = advanceSession(session, playCard(session.game, availableColumns(session.game)[0]));
  const restarted = restartSession(session, 'round');
  expect(restarted.game).toEqual(start);
  expect(restarted.game.stage).toBe('paths');
  expect(restarted.checkpoints.turn).toBeNull();
  expect(restartSession(restarted, 'turn')).toBe(restarted);
  expect(restartSession(session, 'day').game).toEqual(session.checkpoints.day);
  expect(restartSession(session, 'day').game.day).toBe(2);
  expect(restartSession(session, 'full')).toEqual(newSession(42));
});
it('saves restart boundaries across reloads and migrates old progress without inventing history', () => {
  let session = unlock();
  session = advanceSession(session, chooseFoundation(session.game, 'berries'));
  session = advanceSession(session, playCard(session.game, availableColumns(session.game)[0]));
  const restored = restoreSession(JSON.stringify(session))!;
  expect(restored).toEqual(session);
  expect(restartSession(restored, 'turn').game.berries).toBe(0);
  const legacy = restoreSession(JSON.stringify(session.game))!;
  expect(legacy.game).toEqual(session.game);
  expect(legacy.checkpoints.turn).toBeNull();
  expect(legacy.checkpoints.round).toBeNull();
  expect(legacy.checkpoints.day).toBeNull();
});
it('retains the scent turn checkpoint at its reward and restarts the entire opening round', () => {
  let session = newSession(42);
  for (let i = 0; !session.game.scentFound && i < 35; i++) session = advanceSession(session, playCard(session.game, availableColumns(session.game)[0]));
  session = advanceSession(session, nextRound(session.game));
  const scentStart = session.game;
  for (let i = 0; i < 12; i++) session = advanceSession(session, playCard(session.game, availableColumns(session.game)[0]));
  expect(session.game.stage).toBe('reward');
  expect(restartSession(session, 'turn').game).toEqual(scentStart);
  expect(restartSession(session, 'round').game).toEqual(newSession(42).game);
});
