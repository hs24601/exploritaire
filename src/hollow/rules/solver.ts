// Looks ahead with the cards a person can see. Drives Auto in the game and the bots in the simulation.
import { front, type Play } from './table';
import type { Good } from './data';
import { threat } from './delve';
import { play, plays, type Game } from './game';

export const WORTH: Record<Good, number> = { turnip: 1, berry: 1, pumpkin: 2, starbloom: 3, wood: 1, stone: 1.2, ember: 3 };

/** How good a position is, in rough "one unit of wood" terms. */
export function worth(game: Game): number {
  const { delve, shift, bout, town } = game;
  let score = 0;
  if (bout) score += bout.seats.reduce((n, s) => n + s.ap * 0.12, 0);
  if (shift) {
    for (const good of Object.keys(shift.gains) as Good[]) score += shift.gains[good] * WORTH[good];
    if (shift.site === 'field') for (const plot of town.plots) score += (plot.crop && (plot.wet || plot.left) ? 2.6 : 0) + plot.rich * 0.9;
    if (shift.site === 'grove') for (const tree of town.trees) score += (4 - tree.hp) * 0.4;
    if (shift.site === 'quarry') for (const seam of town.seams) score += (5 - seam.left) * 0.2;
    return score + shift.cheers * 3;
  }
  if (!delve) return score;
  if (delve.stage === 'spoils') return score + 60 + delve.hp;
  if (delve.stage === 'cache') return score + delve.pots.reduce((n, pot) => n + (pot.hp <= 0 ? pot.n * (pot.good === 'seed' ? 4 : WORTH[pot.good]) + 1 : -pot.hp * 0.4), 0);
  // Harm that lands within the line counts in full; what is still coming counts more the sooner it is.
  score += delve.hp * 1.3;
  let guard = delve.guard;
  for (const f of delve.foes) {
    if (f.hp <= 0) { score += 7; continue; }
    score -= f.hp;
    score += f.broken ? 3 : (f.maxPoise - f.poise) * 0.4;
    const n = threat(f), soaked = Math.min(guard, n);
    guard -= soaked;
    score -= (n - soaked) * (f.fuse <= 2 ? 0.9 : f.fuse <= 5 ? 0.6 : 0.35);
  }
  return score - (bout?.table.bound.filter(Boolean).length ?? 0) * 0.6;
}

export interface Plan { play: Play; score: number }
/** The first card of the best line within reach. `budget` caps the positions looked at. */
export function plan(game: Game, depth = 7, budget = 900): Plan | null {
  if (!game.bout) return null;
  const known = game.bout.table.cursor;
  let left = budget;
  const search = (at: Game, deep: number): number => {
    let best = worth(at);
    if (!deep || left <= 0) return best + plays(at).length * 0.25;
    for (const move of plays(at)) {
      if (front(at.bout!.table, move.column)!.id >= known || left-- <= 0) continue;
      best = Math.max(best, search(play(at, move.column, move.seat), deep - 1) + 0.15);
    }
    return best;
  };
  let choice: Plan | null = null;
  const first = plays(game);
  for (const move of first) {
    left = Math.max(40, Math.floor(budget / first.length));
    const score = search(play(game, move.column, move.seat), depth - 1);
    if (!choice || score > choice.score) choice = { play: move, score };
  }
  return choice;
}
