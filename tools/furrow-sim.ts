// Plays whole games of Furrow with bots, to tune src/furrow/rules/data.ts.
//   npx vite-node tools/furrow-sim.ts [games] [novice|casual|planner] [log]
import { powerOf } from '../src/furrow/rules/data';
import { draw, newGame, play, plays, type Game } from '../src/furrow/rules/game';
import { plan } from '../src/furrow/rules/solver';
import { noise } from '../src/hollow/rules/table';

const GAMES = Number(process.argv[2] ?? 20);
const STYLE = (process.argv[3] ?? 'casual') as 'novice' | 'casual' | 'planner';
const LOG = process.argv[4] === 'log';
const DEPTH = { novice: 1, casual: 2, planner: 8 }[STYLE];
const clock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

function move(game: Game): Game {
  const open = plays(game);
  if (!open.length) return draw(game);
  // A novice takes the first card they notice; the others look ahead.
  const pick = STYLE === 'novice' ? open[Math.floor(noise(game.seed, game.beats) * open.length)] : plan(game, DEPTH, STYLE === 'casual' ? 60 : 500)!;
  return play(game, pick.column, pick.seat);
}

const built: Record<string, number[]> = {}, verbs: Record<string, number> = {}, tiers = [0, 0, 0, 0, 0], runs: number[] = [];
const days: { cards: number; draws: number; coins: number; end: number; energy: number }[] = [], fair: number[] = [], ribbon: number[] = [], total: number[] = [];
let faints = 0;
const points: number[] = [];
const byDay: number[][] = [];
for (let g = 0; g < GAMES; g++) {
  let game = newGame(1000 + g * 7919), line: string[] = [];
  while (game.farm.day <= 24 && !game.farm.ribbon) {
    const was = game, before = game.farm;
    game = move(game);
    const { farm, beat } = game;
    if (beat!.verb !== 'draw') { verbs[beat!.verb] = (verbs[beat!.verb] ?? 0) + 1; tiers[powerOf(game.run)]++; } else if (was.run) runs.push(was.run);
    if (LOG && !g) line.push(beat!.verb === 'draw' ? '|' : `${beat!.verb}${'*'.repeat(beat!.power - 1)}`);
    for (const id of farm.built) if (!before.built.includes(id)) (built[id] ??= []).push(before.day);
    if (farm.asleep && !before.asleep) { (byDay[before.day] ??= []).push(before.today.coins); days.push({ cards: before.today.cards, draws: before.today.draws, coins: before.today.coins, end: before.minute, energy: before.energy }); if (farm.fainted) faints++; }
    if (LOG && !g && farm.day !== before.day) { console.log(`\nDay ${before.day} bed ${clock(days[days.length - 1].end)} coins ${farm.coins} wood ${farm.wood} stone ${farm.stone} energy ${farm.full}\n ${line.join(' ')}`); line = []; }
  }
  fair.push(game.farm.fairDay || 25); ribbon.push(game.farm.ribbon); points.push(game.farm.fair?.points ?? 0); total.push(game.farm.total.cards);
}
const mid = (list: number[], q = 0.5) => list.slice().sort((a, b) => a - b)[Math.floor(q * (list.length - 1))];
const mean = (list: number[]) => (list.reduce((a, b) => a + b, 0) / list.length).toFixed(1);
const played = tiers.reduce((a, b) => a + b, 0);
console.log(`\n${GAMES} ${STYLE} games`);
console.log('runs: mean', mean(runs), 'quartiles', [0.25, 0.5, 0.75, 0.9].map(q => mid(runs, q)).join(' '), ' plain/silver/gold/prism', tiers.slice(1).map(n => (n / played).toFixed(2)).join(' '));
console.log('a day: cards', mean(days.map(d => d.cards)), 'draws', mean(days.map(d => d.draws)), 'coins', mean(days.map(d => d.coins)), 'bed', clock(mid(days.map(d => d.end))), 'energy left', mean(days.map(d => d.energy)), 'fainted', faints);
console.log('coins earned by day:', byDay.slice(1).map(list => mid(list)).join(' '));
console.log('built on day:', Object.entries(built).map(([id, list]) => `${id} ${mid(list)} (${list.length})`).join(', '));
console.log('fair: day', mid(fair), 'range', mid(fair, 0), mid(fair, 1), ' ribbons', [1, 2, 3, 4].map(r => ribbon.filter(x => x === r).length).join('/'), ' points', [0.1, 0.25, 0.5, 0.75, 0.9].map(q => mid(points, q)).join(' '), ' cards to the fair', mid(total));
console.log('cards by verb:', Object.entries(verbs).sort((a, b) => b[1] - a[1]).map(([v, n]) => `${v} ${((n / played) * 100).toFixed(1)}%`).join(', '));
