// Plays whole games of Hollow with bots, to tune src/hollow/rules/data.ts.
//   npx vite-node tools/hollow-sim.ts [games] [novice|casual|planner]
import { noise } from '../src/hollow/rules/table';
import { BUILDINGS, CROPS, CROP_IDS, CREW, KIN, KNACKS, LIGHT_COST, PARTY, type BuildingId, type CropId, type KinId, type SiteId } from '../src/hollow/rules/data';
import * as T from '../src/hollow/rules/town';
import * as D from '../src/hollow/rules/delve';
import * as G from '../src/hollow/rules/game';
import { plan, worth } from '../src/hollow/rules/solver';

const GAMES = Number(process.argv[2] ?? 12);
const STYLE = (process.argv[3] ?? 'casual') as 'novice' | 'casual' | 'planner';
const MAX_DAYS = 45;
let rolls = 0;
const chance = () => noise(4242, rolls++);

interface Log { day: number; light2: number; light3: number; dem: number; won: number; kin: number; shifts: number[]; delves: { receipts: number; floor: number; fell: boolean; draws: number; light: number; hp: number }[]; runs: number[]; hungry: number; food: number[]; swept: number; seconds: number; appeal: number; buildings: number }

function move(game: G.Game) {
  if (STYLE === 'planner') return plan(game, 5, 160)?.play ?? null;
  const legal = G.plays(game);
  if (!legal.length) return null;
  // A casual player mostly takes the card that does something useful now, and sometimes just the first one they spot.
  if (chance() < (STYLE === 'novice' ? 0.85 : 0.35)) return legal[Math.floor(chance() * legal.length)];
  return legal.map(p => ({ p, v: worth(G.play(game, p.column, p.seat)) + chance() * 0.5 })).sort((a, b) => b.v - a.v)[0].p;
}
function knack(game: G.Game): G.Game {
  for (let i = 0; i < game.bout!.seats.length; i++) {
    if (!G.canKnack(game, i)) continue;
    const id = G.knackOf(game.bout!.seats[i])!;
    if (KNACKS[id].target === 'table') {
      if (id === 'standfast' && game.bout!.run < 2) continue;
      return G.useKnack(game, i);
    }
    let best = 0, score = -Infinity;
    for (let c = 0; c < 7; c++) { const v = worth(G.useKnack(game, i, c)); if (v > score) { score = v; best = c; } }
    return G.useKnack(game, i, best);
  }
  return game;
}
function runOut(game: G.Game, reserve: number, log: Log): G.Game {
  for (let guard = 0; guard < 400; guard++) {
    if (!G.canPlay(game) || G.swept(game)) return game;
    const m = move(game);
    if (m) { game = G.play(game, m.column, m.seat); continue; }
    const used = knack(game);
    if (used !== game) { game = used; continue; }
    if (game.delve?.stage === 'fight' && game.delve.hp < game.delve.maxHp - 6) {
      const at = game.delve.provisions.findIndex(c => c === 'turnip' || c === 'pumpkin');
      if (at >= 0) { game = G.eat(game, at, 0); continue; }
    }
    const berry = game.delve?.provisions.indexOf('berry') ?? -1;
    if (berry >= 0 && G.stock(game.bout!) < 2) { game = G.eat(game, berry, 0); continue; }
    log.runs.push(game.bout!.run);
    if (game.delve?.stage !== 'fight' && G.stock(game.bout!) <= reserve) return game;
    const seats = game.bout!.seats.map((s, i) => ({ i, st: s.kin ? s.stamina : -1 })).sort((a, b) => b.st - a.st);
    const seat = seats[0].i;
    const next = G.draw(game, G.canDraw(game, seat) ? seat : 0);
    if (next === game) return game;
    game = next;
  }
  return game;
}

const WANT: BuildingId[] = ['leanto', 'campfire', 'bench', 'stall', 'leanto', 'woodshed', 'rack', 'well', 'burrow', 'lantern', 'burrow'];
function manage(game: G.Game): G.Game {
  game = G.closeMorning(game);
  game = G.feedTree(game);
  for (const guest of game.town.guests) {
    const crop = [KIN[guest.id].loves, ...CROP_IDS.filter(c => c !== 'starbloom')].find(c => game.town.goods[c] > 0);
    if (crop) game = G.gift(game, guest.id, crop);
  }
  const wanted = WANT.filter((id, i) => T.tags && (BUILDINGS[id].beds ? game.town.lots.filter(x => x === id).length <= WANT.slice(0, i).filter(x => x === id).length : !T.built(game.town, id)));
  for (const id of wanted) {
    if (BUILDINGS[id].light > game.town.light) continue;
    if (BUILDINGS[id].beds && T.freeBeds(game.town) > 1) continue;
    const lot = game.town.lots.findIndex((b, i) => !b && !T.buildBlocker(game.town, id, i));
    if (lot >= 0) game = G.build(game, id, lot); else if (!T.buildBlocker(game.town, id)) break; else break;
  }
  for (const guest of game.town.guests) game = G.welcome(game, guest.id);
  const mouths = game.town.kin.length;
  game.town.plots.forEach((plot, i) => {
    if (plot.crop) return;
    const pick: CropId = game.town.seeds ? 'starbloom' : game.town.light > 1 && i % 2 ? 'pumpkin' : i % 3 === 0 || mouths > 3 ? 'turnip' : 'berry';
    game = G.sow(game, pick, i);
  });
  return game;
}
const food = (t: T.Town) => CROP_IDS.reduce((n, c) => n + t.goods[c] * CROPS[c].food, 0);

function day(game: G.Game, log: Log): G.Game {
  game = manage(game);
  const kin = () => G.rested(game.town).sort((a, b) => b.stamina - a.stamina);
  const partySize = Math.min(PARTY[game.town.light], game.town.kin.length);
  const many = game.town.kin.length > 3;
  const delving = many || game.town.day % 2 === 0;
  const keep = delving ? partySize : 0;
  const crews = Math.max(0, game.town.kin.length - keep);
  const party = kin().slice(0, keep).map(k => k.id);
  let hands = kin().filter(k => !party.includes(k.id)).map(k => k.id);
  void crews;
  while (hands.length) {
    const need = game.town.plots.filter(p => p.crop && (p.left || !p.wet)).length;
    const trees = game.town.trees.filter(t => t.hp > 0).length;
    const site: SiteId = need >= 3 && (food(game.town) < game.town.kin.length * 4 || need >= 5) ? 'field'
      : game.town.light > 1 && (game.town.goods.stone < game.town.goods.wood || !trees) && game.town.seams.some(x => x.left) ? 'quarry' : trees ? 'grove' : 'field';
    if (!Array.from({ length: 7 }, (_, c) => T.placeValue(game.town, site, c)).some(Boolean)) break;
    const crew = hands.splice(0, Math.min(hands.length > 2 ? CREW[game.town.light] : 1, hands.length));
    game = G.startShift(game, site, crew);
    if (!game.bout) throw new Error('no shift');
    game = runOut(game, 0, log);
    log.shifts.push(game.bout!.receipts); if (G.swept(game)) log.swept++;
    game = G.endShift(game);
  }
  if (!delving) return G.sleep(game);
  const provisions: CropId[] = [];
  const limit = G.provisionLimit(game.town);
  const spare = food(game.town) - game.town.kin.length * 2;
  for (const c of ['pumpkin', 'turnip', 'berry', 'turnip'] as CropId[]) if (provisions.length < Math.min(limit, spare) && game.town.goods[c] > provisions.filter(x => x === c).length) provisions.push(c);
  game = G.startDelve(game, party, provisions, game.town.light === 3);
  if (!game.delve) return G.sleep(game);
  const light = game.town.light;
  let receipts = 0, draws = 0;
  for (let i = 0; i < 40 && game.delve; i++) {
    const d: D.Delve = game.delve;
    if (d.stage === 'route') {
      const rooms = D.nextRooms(d);
      const weak = d.hp < d.maxHp * 0.4 || (G.stock(game.bout!) < 2 && d.hp < d.maxHp * 0.7);
      const pick = rooms.find(r => r.kind === 'boss' || r.kind === 'lost') ?? rooms.find(r => r.kind === 'spring' && d.hp < d.maxHp * 0.75) ?? rooms[Math.floor(chance() * rooms.length)];
      if (!pick || (weak && pick.kind !== 'spring')) { log.delves.push({ receipts, floor: d.floor, fell: false, draws, light, hp: Math.round(100 * d.hp / d.maxHp) }); game = G.goHome(game); break; }
      game = G.enter(game, pick.lane);
      continue;
    }
    if (d.stage === 'fight' || d.stage === 'cache') {
      const before = game.bout!.receipts, drew = game.bout!.draws;
      game = runOut(game, d.floor < d.floors.length ? 3 : 0, log);
      receipts += game.bout!.receipts - before; draws += game.bout!.draws - drew;
      if (game.delve!.stage === 'cache') game = G.leaveCache(game);
      continue;
    }
    if (d.stage === 'spring') { game = G.bathe(game, d.hp < d.maxHp * 0.6 ? 'heal' : 'rest'); continue; }
    if (d.stage === 'spoils') { const boon = d.floor < d.floors.length - 1 ? 2 : 0; game = G.takeSpoil(game, boon); continue; }
    log.delves.push({ receipts, floor: d.floor, fell: true, draws, light, hp: 0 });
    game = G.goHome(game);
  }
  return game;
}

const logs: Log[] = [];
for (let g = 0; g < GAMES; g++) {
  const started = Date.now();
  let game = G.newGame(1000 + g * 17);
  const log: Log = { day: 0, light2: 0, light3: 0, dem: 0, won: 0, kin: 0, shifts: [], delves: [], runs: [], hungry: 0, food: [], swept: 0, seconds: 0, appeal: 0, buildings: 0 };
  while (game.town.day <= MAX_DAYS && !game.town.won) {
    game = day(game, log);
    const t = game.town;
    if (t.light > 1 && !log.light2) log.light2 = t.day;
    if (t.light > 2 && !log.light3) log.light3 = t.day;
    if (!log.dem && t.kin.some(k => k.id === 'dem')) log.dem = t.day;
    if (t.heartwood && !log.won) log.won = t.day;
    log.hungry += game.morning?.dawn.hungry.length ?? 0;
    log.food.push(food(t));
    game = G.feedTree(game);
  }
  log.day = game.town.day; log.kin = game.town.kin.length; log.seconds = (Date.now() - started) / 1000;
  log.appeal = T.appeal(game.town); log.buildings = game.town.lots.filter(Boolean).length;
  logs.push(log);
}
const med = (list: number[]) => { const s = list.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const spread = (list: number[]) => { const s = [...list].sort((a, b) => a - b); return s.length ? `${s[Math.floor(s.length * 0.1)]}/${med(s)}/${s[Math.floor(s.length * 0.9)]}` : '-'; };
const all = logs.flatMap(l => l.delves);
console.log(`${STYLE}: ${GAMES} games, ${med(logs.map(l => l.seconds)).toFixed(1)}s each. Values are p10/median/p90.`);
console.log(`Light 2 on day ${spread(logs.map(l => l.light2 || 99))} (cost ${LIGHT_COST[1]}), Light 3 on day ${spread(logs.map(l => l.light3 || 99))} (cost ${LIGHT_COST[2]}), Dem home on day ${spread(logs.map(l => l.dem || 99))}, Heartwood on day ${spread(logs.map(l => l.won || 99))}`);
console.log(`Kin at the end ${spread(logs.map(l => l.kin))}, buildings ${spread(logs.map(l => l.buildings))}, appeal ${spread(logs.map(l => l.appeal))}`);
console.log(`Cards per shift ${spread(logs.flatMap(l => l.shifts))}; ${(100 * logs.reduce((n, l) => n + l.swept, 0) / logs.flatMap(l => l.shifts).length).toFixed(0)}% of shifts swept clean; run length at a draw ${spread(logs.flatMap(l => l.runs))}`);
for (const light of [1, 2, 3]) {
  const at = all.filter(d => d.light === light);
  console.log(`Delves at light ${light}: ${at.length}, fell ${(100 * at.filter(d => d.fell).length / Math.max(1, at.length)).toFixed(0)}%, floor ${spread(at.map(d => d.floor))}, cards ${spread(at.map(d => d.receipts))}, draws ${spread(at.map(d => d.draws))}, HP left % ${spread(at.map(d => d.hp))}`);
}
const caps = logs.flatMap(l => l.runs); console.log(`Runs of 0-1 ${(100 * caps.filter(r => r <= 1).length / caps.length).toFixed(0)}%, 2-4 ${(100 * caps.filter(r => r >= 2 && r < 5).length / caps.length).toFixed(0)}%, 5+ ${(100 * caps.filter(r => r >= 5).length / caps.length).toFixed(0)}%, 20+ ${(100 * caps.filter(r => r >= 20).length / caps.length).toFixed(0)}%`);
console.log(`Hungry kin-nights per game ${spread(logs.map(l => l.hungry))}; food in store ${spread(logs.flatMap(l => l.food))}`);
