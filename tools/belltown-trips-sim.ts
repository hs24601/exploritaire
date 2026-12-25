// Sends bot parties beyond Belltown until all five places are cleared, to tune src/belltown/rules/wilds.ts.
//   npx vite-node tools/belltown-trips-sim.ts [games] [novice|casual|planner] [log|quiet] [levels below a place the party still dares it, 2]
import { build, choose, depart, draw, newGame, onward, play, plays, welcome, wild, work, type Game } from '../src/belltown/rules/game';
import { bestLot, canBegin } from '../src/belltown/rules/town';
import { canGo, leaning, levelOf, moving, rating, reachable, roomOf, volunteers } from '../src/belltown/rules/trip';
import { PLACES, WILDS, type PlaceId } from '../src/belltown/rules/wilds';
import { think } from '../src/belltown/rules/wits';
import { noise } from '../src/hollow/rules/table';

const GAMES = Number(process.argv[2] ?? 6), STYLE = (process.argv[3] ?? 'casual') as 'novice' | 'casual' | 'planner', LOG = process.argv[4] === 'log', GAP = Number(process.argv[5] ?? 2), DAYS = 26;
const mid = (list: number[], q = 0.5) => list.slice().sort((a, b) => a - b)[Math.floor(q * (list.length - 1))] ?? 0;
interface Row { tries: number; won: number; first: number; games: number; rating: number[]; rounds: number[]; day: number[]; fell: Record<string, number>; spare: number[] }
const all: Partial<Record<PlaceId, Row>> = {}, cleared: number[] = [], cards: number[] = [];
for (let g = 0; g < GAMES; g++) {
  let game = newGame(500 + (g + Number(process.env.FROM ?? 0)) * 7919), at: Row | null = null, tried = new Set<string>(), away = 0, last = '';
  while (game.town.day <= DAYS && game.town.relics.length < PLACES.length) {
    const was = game;
    if (game.town.calls) { game = welcome(game, game.town.road[0]); continue; }
    if (!game.town.places.some(p => !p.done)) for (const kind of game.town.offer) { const lot = bestLot(game.town, kind); if (canBegin(game.town, kind, lot)) { game = build(game, kind, lot); break; } }
    if (!game.trip && !game.shift.party && game.town.folk.length > 7) {
      const who = volunteers(game.town), mean = who.reduce((n, id) => n + rating(game.town.folk[id]), 0) / who.length, next = PLACES.find(p => !game.town.relics.includes(p));
      // Whoever is not ready for the next place goes back to the last one, where it has grown harder too.
      const place = next && reachable(game.town, next) && (mean >= WILDS[next].level - GAP || !game.town.relics.length) ? next : PLACES.filter(p => game.town.relics.includes(p) && levelOf({ place: p, stars: game.town.cleared[p] ?? 0 }) <= mean + 3)[0];
      if (place && canGo(game.town, who)) {
        game = depart(game, place, who);
        if (!game.town.relics.includes(place)) { at = all[place] ??= { tries: 0, won: 0, first: 0, games: 0, rating: [], rounds: [], day: [], fell: {}, spare: [] }; at.tries++; at.rating.push(mean); if (!tried.has(place)) at.games++; }
        if (LOG && !g) console.log(`Day ${game.town.day}: ${WILDS[place].name} (level ${levelOf(game.trip!)}) with ${who.map(id => { const p = game.town.folk[id]; return `${p.name} ${p.calling} ${p.level} [${p.gear.arm}/${p.gear.coat}]`; }).join(', ')}`);
      }
    }
    if (game.trip?.stage === 'fork') { const way = STYLE === 'novice' ? Math.floor(noise(game.seed, game.beaten) * 2) : leaning(game.trip); game = choose(game, way); continue; }
    if (game.trip && moving(game.trip)) {
      const { trip } = game, room = roomOf(trip);
      game = onward(game);
      if (LOG && !g) { const say = game.beats.map(b => b.kind === 'hit' ? `${b.n}${b.fell ? '!' : ''}` : b.kind === 'blow' ? `${b.verb}-${b.n}${b.fell ? ' DOWN' : ''}` : b.kind === 'art' ? b.name : b.kind === 'level' ? `L${b.level}` : b.kind === 'arrive' ? `>${b.room}` : b.kind).join(' '); last += ` ${say} |`; if (!game.trip || !moving(game.trip)) { console.log(last); last = ''; } }
      if (!game.trip) { const tale = game.tale!; if (at && !was.town.relics.includes(tale.place)) { if (tale.won) { at.won++; at.day.push(game.town.day); at.rounds.push(trip.rounds); if (!tried.has(tale.place)) at.first++; } else at.fell[room ?? '?'] = (at.fell[room ?? '?'] ?? 0) + 1; tried.add(tale.place); } if (LOG && !g) console.log('  home', JSON.stringify(tale)); }
      continue;
    }
    if (game.queue.length && (game.queue.length > 1 || (game.steps * 2) / 3 < game.town.total.cards + game.shift.cards)) { game = work(game); continue; }
    const open = plays(game);
    if (!open.length) { if (LOG && !g && game.shift.party && (!game.shift.pulls || !game.shift.left)) console.log(`  round ${game.trip!.rounds + 1}: ${game.shift.cards} cards, ${JSON.stringify(game.shift.got)}, breaks ${game.shift.breaks}, hp ${game.trip!.party.map(f => `${f.hp}/${f.max}`)}, dealt ${JSON.stringify(game.shift.dealt)}, foes ${game.trip!.foes.map(f => `${f.kind} ${f.hp}`)}`); game = game.wilds && game.shift.left !== 0 && game.run >= (STYLE === 'novice' ? 1 : 4) ? wild(game, 0) : draw(game); }
    else { const pick = STYLE === 'novice' ? open[Math.floor(noise(game.seed, game.turned * 50 + game.run) * open.length)] : think(game, STYLE === 'casual' ? 2 : 6, STYLE === 'casual' ? 60 : 300)!; if (game.shift.party) away++; game = play(game, pick.column, pick.seat); }
  }
  cleared.push(game.town.relics.length === PLACES.length ? game.town.day : DAYS + 1); cards.push(away);
}
console.log(`${GAMES} ${STYLE} games: all five cleared by day ${mid(cleared)} (${mid(cleared, 0.1)} to ${mid(cleared, 0.9)}), never ${cleared.filter(d => d > DAYS).length}; cards played for the party ${mid(cards)}`);
for (const place of PLACES) { const r = all[place]; if (r) console.log(`${WILDS[place].name} level ${WILDS[place].level}: ${r.games} games, won first time ${Math.round(r.first / r.games * 100)}%, tries a win ${(r.tries / Math.max(1, r.won)).toFixed(1)}, party rating ${mid(r.rating).toFixed(1)}, rounds ${mid(r.rounds)}, day ${mid(r.day)}, fell ${JSON.stringify(r.fell)}`); }
