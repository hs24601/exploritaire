// How Auto and the bots choose a card: the longest run they can see, and between two that are as good, the one that brings more. It drives nothing the player sees,
// except which foundation a tapped card goes to when it fits several.
import { reach } from '../../furrow/rules/solver';
import { type Play } from '../../hollow/rules/table';
import { play, plays, type Game } from './game';
import { FILLS } from './wilds';
import { knows } from './trip';

/** What a card is worth beyond the streak it carries on, counted in cards of that streak. */
function bonus(game: Game, next: Game, { seat }: Play): number {
  const { shift } = game, trade = next.shift.after!, gain = next.shift.got[trade] - shift.got[trade], mean = shift.loads.reduce((n, load) => n + load.n * load.share, 0) || 1;
  // In the right hands, or a full one: a flame that lights the next step of somebody's art is worth more than one that does not.
  const who = shift.crew[seat], f = game.trip?.party.find(one => one.id === who), had = (f?.fuel ?? 0) + (shift.dealt?.[seat].fuel ?? 0), lit = trade === 'flame' && f ? FILLS.slice(0, knows(game.town.folk[who])).filter(fill => had < fill && had + gain >= fill).length : 0;
  return Math.min(0.9, gain / mean * 0.14) + lit * 0.3 + (next.shift.holds?.filter(Boolean).length ?? 0) * -0.25;
}
export function think(game: Game, depth = 8, budget = 700, only?: number): Play | null {
  const open = plays(game).filter(move => only === undefined || move.column === only), each = Math.max(40, Math.floor(budget / Math.max(1, open.length)));
  let choice: Play | null = null, top = -1;
  for (const move of open) { const next = play(game, move.column, move.seat), score = reach(next.table, next.seats, depth - 1, each) + bonus(game, next, move); if (score > top) { top = score; choice = move; } }
  return choice;
}
