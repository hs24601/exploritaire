import { newGame, restoreGame, scentTableau, type Game } from './game';

export type RestartScope = 'turn' | 'round' | 'day' | 'full';
export type Session = { game: Game; checkpoints: { turn: Game | null; round: Game | null; day: Game | null } };
const isTurn = (game: Game) => game.stage === 'opening' || game.stage === 'kin' || game.stage === 'scent' || game.stage === 'grove-trail' || !!game.selected;

export function newSession(seed: number): Session {
  const game = newGame(seed);
  return { game, checkpoints: { turn: game, round: game, day: game } };
}

/** Checkpoints hold immutable game snapshots, including rewards, ranks and refill state. */
export function advanceSession(session: Session, game: Game): Session {
  if (game === session.game) return session;
  const newRound = game.round !== session.game.round;
  const newDay = game.day !== session.game.day;
  const focusChosen = !session.game.dayFocus && !!game.dayFocus;
  const newTurn = game.stage === 'scent' && session.game.stage === 'opening' ||
    game.stage === 'grove-trail' && session.game.stage === 'paths' ||
    game.stage === 'activities' && !!game.selected && !session.game.selected;
  return { game, checkpoints: { ...session.checkpoints,
    day: newDay ? game : session.checkpoints.day,
    round: newRound || focusChosen || session.game.stage === 'kin' && game.stage === 'paths' ? game : session.checkpoints.round,
    turn: newTurn || newDay && game.stage === 'kin' ? game : newRound ? null : session.checkpoints.turn,
  } };
}

export function restartSession(session: Session, scope: RestartScope): Session {
  if (scope === 'full') return newSession(session.game.seed);
  const game = session.checkpoints[scope];
  if (!game) return session;
  if (scope === 'turn') return { ...session, game };
  // Invalidate later checkpoints so a second restart cannot jump back into discarded progress.
  return { game, checkpoints: { ...session.checkpoints,
    turn: isTurn(game) ? game : null,
    round: game,
    ...(scope === 'day' ? { day: game } : {}),
  } };
}

export function restoreSession(raw: string | null): Session | null {
  try {
    const data = JSON.parse(raw ?? 'null');
    const game = restoreGame(JSON.stringify(data?.game ?? data));
    if (!game) return null;
    if (data?.checkpoints) {
      const checkpoint = (scope: string) => {
        const saved = restoreGame(JSON.stringify(data.checkpoints[scope]));
        return saved?.seed === game.seed ? saved : null;
      };
      return { game, checkpoints: { turn: checkpoint('turn'), round: checkpoint('round'), day: checkpoint('day')?.day === game.day ? checkpoint('day') : game.day === 1 ? newGame(game.seed) : null } };
    }
    // Legacy saves have no past snapshots. Recover only known boundaries; do not fabricate history.
    const opening = newGame(game.seed);
    const round = game.round === 1 ? opening : game.stage === 'activities' && !game.selected && !game.used.length ? game : null;
    let turn: Game | null = null;
    if (game.stage === 'opening') turn = opening;
    else if (game.stage === 'scent' || game.stage === 'reward') {
      const start = { ...game, stage: 'scent' as const, rank: 1 as const, receipts: 0, selected: null };
      // The authored trail is deterministic, so its initial snapshot is recoverable.
      turn = { ...start, tableau: scentTableau(game.seed) };
    } else if (game.selected && !game.receipts) turn = game;
    return { game, checkpoints: { turn, round, day: game.day === 1 ? opening : null } };
  } catch { return null; }
}
