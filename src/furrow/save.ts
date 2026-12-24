import { draw, newGame, play, plays, type Game } from './rules/game';
import { plan } from './rules/solver';
import { PLOTS, ROCKS, TREES } from './rules/data';

export const SAVE_KEY = 'exploritaire.furrow.v1';

/** Reads a save back, or null when it is missing or from another shape of the game. */
export function restore(raw: string | null): Game | null {
  if (!raw) return null;
  try {
    const game = JSON.parse(raw) as Game;
    const farm = game?.farm;
    const sound = game?.version === 1 && Number.isFinite(game.seed) && game.table?.columns?.length === 7 && [1, 2].includes(game.seats?.length)
      && farm?.plots?.length === PLOTS.length && farm.trees?.length === TREES.length && farm.rocks?.length === ROCKS.length
      && [farm.day, farm.minute, farm.coins, farm.wood, farm.stone, farm.energy].every(n => Number.isFinite(n) && n >= 0) && !!farm.task?.job;
    return sound ? { ...game, beat: null } : null;
  } catch { return null; }
}
export function load(): Game | null { try { return restore(localStorage.getItem(SAVE_KEY)); } catch { return null; } }
export function save(game: Game) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(game)); } catch { /* Private windows may refuse storage; the game still plays. */ } }

/** Starting points for playtests: ?state=night|duo|late|fair. Reached by playing there, and they never touch the save. */
export function checkpoint(name: string, seed: number): Game {
  const there: Record<string, (game: Game) => boolean> = {
    night: ({ farm }) => farm.asleep > 0 && farm.day > 2, duo: ({ farm }) => !!farm.mate && !farm.asleep, late: ({ farm }) => farm.day === 9 && farm.minute > 420, fair: ({ farm }) => !!farm.fair && farm.task.job === 'show',
  };
  let game = newGame(seed);
  for (let i = 0; there[name] && !there[name](game) && i < 4000; i++) {
    const next = plays(game).length ? plan(game, 3, 90)! : null;
    game = next ? play(game, next.column, next.seat) : draw(game);
  }
  return { ...game, beat: null };
}
