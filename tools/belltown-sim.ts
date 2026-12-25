// Plays whole games of Belltown with bots, to tune src/belltown/rules/data.ts.
//   npx vite-node tools/belltown-sim.ts [games] [novice|casual|planner] [near|town|idle] [log]
// near: puts every plan on the best lot. town: scatters plans at random. idle: never picks a plan at all.
import { powerOf, type Kind } from '../src/belltown/rules/data';
import { build, draw, newGame, play, plays, type Game } from '../src/belltown/rules/game';
import { beds, bestLot, canBegin, hearing, loudness, lotsFor } from '../src/belltown/rules/town';
import { plan } from '../src/furrow/rules/solver';
import { noise } from '../src/hollow/rules/table';

const GAMES = Number(process.argv[2] ?? 20), STYLE = (process.argv[3] ?? 'casual') as 'novice' | 'casual' | 'planner', WHERE = process.argv[4] ?? 'near', LOG = process.argv[5] === 'log', LAST = 40;
function move(game: Game): Game {
  if (WHERE !== 'idle' && !game.town.places.some(p => !p.done)) for (const kind of game.town.offer) {
    const free = lotsFor(game.town, kind), lot = WHERE === 'near' ? bestLot(game.town, kind) : free[Math.floor(noise(game.seed, game.rings) * free.length)];
    if (canBegin(game.town, kind, lot)) return build(game, kind, lot);
  }
  const open = plays(game);
  if (!open.length) return draw(game);
  const pick = STYLE === 'novice' ? open[Math.floor(noise(game.seed, game.rings) * open.length)] : plan(game, STYLE === 'casual' ? 2 : 6, STYLE === 'casual' ? 60 : 300)!;
  return play(game, pick.column, pick.seat);
}
const runs: number[] = [], tiers = [0, 0, 0, 0, 0], end: number[] = [], cards: number[] = [], tower: number[] = [], built: Record<string, number[]> = {}, byDay: { folk: number; food: number; wood: number; stone: number; cards: number; short: number; share: number; made: number[]; places: number }[][] = [];
for (let g = 0; g < GAMES; g++) {
  let game = newGame(500 + g * 7919), line = '', heard = 0, all = 0;
  while (game.town.day <= LAST && !(game.town.sung && game.town.night)) {
    const was = game;
    if (!game.town.night && game.run) { const { heard: on } = hearing(game.town, loudness(game.town, powerOf(game.run))); heard += game.town.folk.filter(p => p.at >= 0 && on.has(p.at)).length; all += game.town.folk.length; }
    game = move(game);
    if (game.rings === was.rings) { line += ` [${game.town.places[game.town.places.length - 1].kind}@${game.town.places[game.town.places.length - 1].lot}]`; continue; }
    if (game.run) tiers[powerOf(game.run)]++; else if (was.run) runs.push(was.run);
    for (const lot of game.ring!.opened) { const kind = game.town.places.find(p => p.lot === lot)?.kind ?? (`tower${game.town.bell}` as Kind); (built[kind] ??= []).push(game.town.day); line += ` ${kind}!`; if (kind === ('tower2' as Kind)) tower.push(game.town.day); }
    if (game.town.night && !was.town.night) {
      const t = game.town;
      (byDay[t.day] ??= []).push({ folk: t.folk.length, food: t.store.food, wood: t.store.wood, stone: t.store.stone, cards: t.today.cards, short: t.today.short, share: heard / Math.max(1, all), made: [t.today.made.food, t.today.made.wood, t.today.made.stone], places: t.places.length });
      if (LOG && !g) console.log(`Day ${t.day}: ${t.today.cards} cards, best ${t.today.best}, ${t.folk.length}/${beds(t)} people, food ${t.store.food} wood ${t.store.wood} stone ${t.store.stone}, made ${Object.values(t.today.made)}, short ${t.today.short}, offer ${t.offer}\n  ${line}`);
      line = ''; heard = all = 0;
    }
  }
  end.push(game.town.sung || LAST + 1); cards.push(game.town.total.cards);
}
const mid = (list: number[], q = 0.5) => list.slice().sort((a, b) => a - b)[Math.floor(q * (list.length - 1))], sum = tiers.reduce((a, b) => a + b, 0);
console.log(`\n${GAMES} ${STYLE} games, plans ${WHERE}`);
console.log('runs: middle', mid(runs), 'top tenth', mid(runs, 0.9), ' cards at plain/silver/gold/prism', tiers.slice(1).map(n => (n / sum).toFixed(2)).join(' '));
for (const [day, list] of byDay.entries()) if (list && (day < 8 || day % 3 === 0)) { const m = (pick: (d: typeof list[0]) => number) => mid(list.map(pick)); console.log(`day ${day}: ${list.length} games, ${m(d => d.cards)} cards, ${m(d => d.folk)} people, ${m(d => d.places)} places, food ${m(d => d.food)} wood ${m(d => d.wood)} stone ${m(d => d.stone)}, short ${m(d => d.short)}, made ${[0, 1, 2].map(i => m(d => d.made[i]))}, ${(m(d => d.share) * 100).toFixed(0)}% answer a card`); }
console.log('built by day', Object.entries(built).map(([kind, list]) => `${kind} x${(list.length / GAMES).toFixed(1)} first ${Math.min(...list)}`).join(', '));
console.log('timber tower day', mid(tower), ' great bell day', mid(end), `(${mid(end, 0.1)} to ${mid(end, 0.9)})`, 'cards', mid(cards), ' never', end.filter(d => d > LAST).length);
