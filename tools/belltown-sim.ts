// Plays whole games of Belltown with bots, to tune src/belltown/rules/data.ts.
//   npx vite-node tools/belltown-sim.ts [games] [novice|casual|planner|sharp] [near|town|idle] [log]
// near: puts every plan on the best lot. town: scatters plans at random. idle: never picks a plan at all.
import { AGES, SHIFTS, TIMES, TRADES, powerOf, type Trade } from '../src/belltown/rules/data';
import { ageOf, housesOf, morale, skillOf } from '../src/belltown/rules/folk';
import { build, draw, newGame, play, plays, tokenOf, welcome, wild, work, type Game } from '../src/belltown/rules/game';
import { beds, bestLot, canBegin, lotsFor } from '../src/belltown/rules/town';
import { plan } from '../src/furrow/rules/solver';
import { front, noise } from '../src/hollow/rules/table';

const GAMES = Number(process.argv[2] ?? 20), STYLE = (process.argv[3] ?? 'casual') as 'novice' | 'casual' | 'planner' | 'sharp', WHERE = process.argv[4] ?? 'near', LOG = process.argv[5] === 'log', LAST = 40;
const opened: { shift: number; cards: number; hands: number[]; got: number[]; day: number }[] = [];
function move(game: Game): Game {
  if (WHERE !== 'idle' && game.town.calls) return welcome(game, game.town.road[0]);
  if (WHERE !== 'idle' && !game.town.places.some(p => !p.done)) for (const kind of game.town.offer) {
    const free = lotsFor(game.town, kind), lot = WHERE === 'near' ? bestLot(game.town, kind) : free[Math.floor(noise(game.seed, game.turned) * free.length)];
    if (canBegin(game.town, kind, lot)) return build(game, kind, lot);
  }
  // The last shift is worked off while this one is played: three steps go by with every two cards.
  if (game.queue.length && (game.queue.length > 1 || (game.steps * 2) / 3 < game.town.total.cards + game.shift.cards)) return work(game);
  const open = plays(game);
  if (!open.length) return game.wilds && game.run >= (STYLE === 'novice' ? 1 : 4) ? wild(game, 0) : draw(game);
  if (STYLE === 'novice') { const pick = open[Math.floor(noise(game.seed, game.turned * 50 + game.run) * open.length)]; return play(game, pick.column, pick.seat); }
  if (STYLE === 'sharp') return sharp(game, 5).game;
  // A planner takes the bigger token when two cards lead equally far.
  const pick = plan(game, STYLE === 'casual' ? 2 : 6, STYLE === 'casual' ? 60 : 300)!;
  return play(game, pick.column, pick.seat);
}
/** Looks a few cards ahead for the line that brings the most, master cards and multipliers included. */
function sharp(game: Game, deep: number): { game: Game; score: number } {
  let best = { game, score: 0 };
  if (deep) for (const { column, seat } of plays(game).slice(0, 6)) {
    const after = play(game, column, seat), brought = TRADES.reduce((n, t) => n + after.shift.got[t] - game.shift.got[t], 0), score = brought + 12 + sharp(after, deep - 1).score;
    if (score > best.score) best = { game: after, score };
  }
  return best;
}
const perCard: number[] = [], runs: number[] = [], tiers = [0, 0, 0, 0, 0], end: number[] = [], cards: number[] = [], tower: number[] = [], shifts: number[] = [], sizes: number[] = [], found: number[] = [], wilds: number[] = [], built: Record<string, number[]> = {}, byDay: { folk: number; food: number; wood: number; stone: number; banked: number; cards: number; short: number; sure: number; glad: number; deft: number; clad: number; feats: number; got: number; houses: number; age: number; made: number[]; places: number }[][] = [];
for (let g = 0; g < GAMES; g++) {
  let game = newGame(500 + g * 7919), line = '', wild1 = 0, known = false;
  while (game.town.day <= LAST && !(game.town.sung && game.town.night)) {
    const was = game;
    game = move(game);
    if (game.town.begun && !known) { known = true; opened.push({ shift: game.shift.no, cards: game.town.total.cards + game.shift.cards, hands: game.town.paces.map(p => p.hands), got: game.town.paces.map(p => p.got), day: game.town.day }); }
    if (game.run > was.run) { tiers[powerOf(game.run)]++; if (was.table.cursor % 5 === 0) sizes.push(tokenOf(was, front(was.table, 0)!.id).n); } else if (was.run > game.run) runs.push(was.run);
    if (game.wilds > was.wilds) wild1++;
    if (game.struck > was.struck) { shifts.push(was.shift.cards); if (was.shift.loads.some(l => l.feats)) perCard.push(TRADES.reduce((n, t) => n + was.shift.got[t], 0) / Math.max(1, was.shift.cards) / was.shift.loads.reduce((n, l) => n + l.n * l.share, 0)); if (LOG && !g) line += `\n  shift ${was.shift.no}: ${was.shift.crew.length} in line, ${was.shift.loads.map(l => `${l.trade} ${(l.share * 100).toFixed(0)}% x${l.n.toFixed(1)}`).join(', ')}; ${was.shift.cards} cards best ${was.shift.best} -> ${TRADES.map((t: Trade) => `${t} ${was.shift.got[t]}`).join(', ')}`; }
    if (game.town.found.length > was.town.found.length) line += ` FOUND ${game.town.found[game.town.found.length - 1]}`;
    if (game.steps === was.steps) { if (game.town.places.length > was.town.places.length) line += ` [${game.town.places[game.town.places.length - 1].kind}@${game.town.places[game.town.places.length - 1].lot}]`; continue; }
    for (const lot of game.ring!.opened) { const kind = game.town.places.find(p => p.lot === lot)?.kind ?? `tower${game.town.bell}`; (built[kind] ??= []).push(game.town.day); line += ` ${kind}!`; if (kind === 'tower2') tower.push(game.town.day); }
    if (game.town.night && !was.town.night) {
      const t = game.town;
      (byDay[t.day] ??= []).push({ folk: t.folk.length, food: t.store.food, wood: t.store.wood, stone: t.store.stone, banked: t.banked, cards: t.today.cards, short: t.today.short, sure: t.folk.filter(p => p.sure).length, glad: Math.round(morale(t) * 100), deft: t.folk.filter(p => skillOf(p, p.love) >= 2).length, clad: t.folk.reduce((n, p) => n + p.wears, 0), feats: Math.round(game.shift.loads.reduce((n, l) => n + l.share * (l.feats ?? 0), 0) * 100), got: Math.max(0, ...game.queue.map(r => TRADES.reduce((n, k) => n + r.all[k], 0))), houses: housesOf(t), age: ageOf(t), made: [t.today.made.food, t.today.made.wood, t.today.made.stone], places: t.places.length });
      if (LOG && !g) console.log(`Day ${t.day}: ${t.today.cards} cards, best ${t.today.best}, ${t.folk.length}/${beds(t)} people, food ${t.store.food} wood ${t.store.wood} stone ${t.store.stone} banked ${t.banked}, made ${Object.values(t.today.made)}, short ${t.today.short}, offer ${t.offer}${line}`);
      line = '';
    }
  }
  end.push(game.town.sung || LAST + 1); cards.push(game.town.total.cards); found.push(game.town.found.length); wilds.push(wild1);
}
const mid = (list: number[], q = 0.5) => list.slice().sort((a, b) => a - b)[Math.floor(q * (list.length - 1))], sum = tiers.reduce((a, b) => a + b, 0);
console.log(`\n${GAMES} ${STYLE} games, plans ${WHERE}, ${SHIFTS} shifts a day, multipliers ${TIMES.slice(1)}`);
console.log('runs: middle', mid(runs), 'top tenth', mid(runs, 0.9), ' cards at plain/silver/gold/prism', tiers.slice(1).map(n => (n / sum).toFixed(2)).join(' '), ' cards a shift', mid(shifts), `(${mid(shifts, 0.1)}-${mid(shifts, 0.9)})`, ' finds', mid(found), 'wilds', mid(wilds));
console.log('opening over in shift', mid(opened.map(o => o.shift)), `(${mid(opened.map(o => o.shift), 0.1)}-${mid(opened.map(o => o.shift), 0.9)})`, 'cards', mid(opened.map(o => o.cards)), `(${mid(opened.map(o => o.cards), 0.1)}-${mid(opened.map(o => o.cards), 0.9)})`, ' hands and work by shift', [0, 1, 2, 3, 4].map(i => { const those = opened.filter(o => o.hands[i]); return those.length ? `${mid(those.map(o => o.hands[i]))}: ${mid(those.map(o => o.got[i]))}` : ''; }).filter(Boolean).join(', '));
for (const [day, list] of byDay.entries()) if (list && (day < 8 || day % 3 === 0)) { const m = (pick: (d: typeof list[0]) => number) => mid(list.map(pick)); console.log(`day ${day}: ${list.length} games, ${m(d => d.cards)} cards, ${m(d => d.folk)} people, ${m(d => d.places)} places, food ${m(d => d.food)} wood ${m(d => d.wood)} stone ${m(d => d.stone)} banked ${m(d => d.banked)}, short ${m(d => d.short)}, know ${m(d => d.sure)} deft ${m(d => d.deft)} clothes ${m(d => d.clad)} glad ${m(d => d.glad)}%, houses ${m(d => d.houses)} ${AGES[m(d => d.age)].name}, master cards ${m(d => d.feats)}%, last shift ${m(d => d.got)}, made ${[0, 1, 2].map(i => m(d => d.made[i]))}`); }
console.log('built by day', Object.entries(built).map(([kind, list]) => `${kind} x${(list.length / GAMES).toFixed(1)} first ${Math.min(...list)}`).join(', '));
console.log('with masters in line, a card brings', mid(perCard).toFixed(2), 'times what it is loaded with');
console.log('timber tower day', mid(tower), ' great bell day', mid(end), `(${mid(end, 0.1)} to ${mid(end, 0.9)})`, 'cards', mid(cards), ' never', end.filter(d => d > LAST).length);
