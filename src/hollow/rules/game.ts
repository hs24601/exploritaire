// The whole game as one value and a set of pure moves on it.
import { dealTable, fits, freshFronts, jobsFor, legalPlays, noise, openAlive, step, stockRank, take, COLUMNS, FLOURISH, type Rank, type Table } from './table';
import {
  CAMP_GUARD, CREW, CROPS, DRAW_BEATS, GOOD_NAMES, KIN, KNACKS, MAX_AP, MAX_GUARD, PARTY, PROVISIONS, SHIFT_CHEERS, SITES, SPENT, SPRING_HEAL,
  levelOf, maxHp, type CropId, type Good, type Goods, type KinId, type KnackId, type SiteId,
} from './data';
import * as land from './town';
import * as deep from './delve';
import type { DawnReport, Town } from './town';
import type { Delve, Pack } from './delve';

export type Tone = 'gain' | 'water' | 'soil' | 'hit' | 'break' | 'guard' | 'hurt' | 'heart' | 'info';
/** One thing that just happened, for the view to float over a column, a seat or a foe. */
export interface Fx { text: string; tone: Tone; column?: number; seat?: number; foe?: number; jobs?: number }

export interface Seat { /** null is the land's own foundation: it works, but has no stamina or knack. */ kin: KinId | null; rank: Rank; stamina: number; ap: number; xp: number }
/** A sitting at the table, whichever loop it belongs to. */
export interface Bout { table: Table; seats: Seat[]; run: number; best: number; receipts: number; draws: number; /** Stand Fast: the next draw keeps the run. */ held: boolean }
export interface Shift { site: SiteId; crew: KinId[]; cheers: number; gains: Goods }
export interface DelveReport { floor: number; fell: boolean; haul: Pack }
export interface Stats { receipts: number; bestRun: number; deepest: number; delves: number }

export interface Game {
  version: 1;
  seed: number;
  /** Counts moves; `fx` belongs to this one. */
  beat: number;
  fx: Fx[];
  town: Town;
  bout: Bout | null;
  shift: Shift | null;
  delve: Delve | null;
  morning: { dawn: DawnReport; delve: DelveReport | null } | null;
  /** Things worth telling at breakfast. */
  news: string[];
  stats: Stats;
}

export const newGame = (seed: number): Game => ({
  version: 1, seed, beat: 0, fx: [], town: land.newTown(seed), bout: null, shift: null, delve: null, morning: null, news: [],
  stats: { receipts: 0, bestRun: 0, deepest: 0, delves: 0 },
});

const next = (game: Game, change: Partial<Game>, fx: Fx[] = []): Game => ({ ...game, ...change, fx, beat: game.beat + 1 });
const inTown = (game: Game, town: Town, fx: Fx[] = []) => (town === game.town ? game : next(game, { town }, fx));

// ---------- Town moves ----------

export const busy = (game: Game) => !!(game.shift || game.delve);
export const sow = (game: Game, crop: CropId, at: number) => (busy(game) ? game : inTown(game, land.sow(game.town, crop, at)));
export const build = (game: Game, id: Parameters<typeof land.build>[1], lot: number) => (busy(game) ? game : inTown(game, land.build(game.town, id, lot)));
export const unbuild = (game: Game, lot: number) => (busy(game) ? game : inTown(game, land.clear(game.town, lot)));
export const feedTree = (game: Game) => (busy(game) ? game : inTown(game, land.feedTree(game.town)));
export const gift = (game: Game, id: KinId, crop: CropId) => (busy(game) ? game : inTown(game, land.gift(game.town, id, crop)));
export const welcome = (game: Game, id: KinId) => (busy(game) ? game : inTown(game, land.welcome(game.town, id, game.seed)));
export const closeMorning = (game: Game): Game => (game.morning ? next(game, { morning: null, news: [] }) : game);

export const provisionLimit = (town: Town) => PROVISIONS + (land.built(town, 'rack') ? 2 : 0);
export const rested = (town: Town) => town.kin.filter(k => !k.worked);

// ---------- Sitting down at the table ----------

function sit(game: Game, crew: KinId[], grain: number, extra: Seat[] = []): Bout {
  const lead = crew.includes('hero') ? 1 : 0;
  const seats: Seat[] = crew.map(id => {
    const kin = game.town.kin.find(k => k.id === id)!;
    return { kin: id, rank: kin.rank, stamina: kin.stamina, ap: lead, xp: 0 };
  });
  return freshTable(game, { table: dealTable(0, grain), seats: [...seats, ...extra], run: 0, best: 0, receipts: 0, draws: 0, held: false }, grain, 0);
}
function freshTable(game: Game, bout: Bout, grain: number, salt: number): Bout {
  const seed = Math.floor(noise(game.seed + salt * 101, game.town.day * 7 + game.beat) * 2 ** 31);
  return { ...bout, run: 0, held: false, table: openAlive(dealTable(seed, grain), bout.seats.map(s => s.rank)) };
}

export function startShift(game: Game, site: SiteId, crew: KinId[]): Game {
  const free = rested(game.town).map(k => k.id);
  if (busy(game) || !land.siteOpen(game.town, site) || !crew.length || crew.length > CREW[game.town.light] || !crew.every(id => free.includes(id))) return game;
  const own: Seat = { kin: null, rank: game.town.land[site], stamina: 0, ap: 0, xp: 0 };
  return next(game, { bout: sit(game, crew, SITES[site].grain, [own]), shift: { site, crew, cheers: 0, gains: land.emptyGoods() } });
}

/** Stamina, ranks and experience go back to the kin who sat down. */
function standUp(game: Game): { town: Town; news: string[] } {
  const news: string[] = [];
  const seats = game.bout?.seats ?? [];
  const kin = game.town.kin.map(k => {
    const seat = seats.find(s => s.kin === k.id);
    if (!seat) return k;
    const xp = k.xp + seat.xp, up = levelOf(xp) - levelOf(k.xp);
    if (up > 0) news.push(`${KIN[k.id].name} reached level ${levelOf(xp)}`);
    return { ...k, xp, rank: seat.rank, stamina: seat.stamina + Math.max(0, up) };
  });
  return { town: { ...game.town, kin }, news };
}
const tally = (game: Game): Stats => {
  const bout = game.bout;
  return bout ? { ...game.stats, receipts: game.stats.receipts + bout.receipts, bestRun: Math.max(game.stats.bestRun, bout.best) } : game.stats;
};

export function endShift(game: Game): Game {
  const { shift, bout } = game;
  if (!shift || !bout) return game;
  const { town, news } = standUp(game);
  const rank = bout.seats.find(s => s.kin === null)?.rank ?? town.land[shift.site];
  return next(game, {
    town: { ...town, land: { ...town.land, [shift.site]: rank }, kin: town.kin.map(k => (shift.crew.includes(k.id) ? { ...k, worked: true } : k)) },
    bout: null, shift: null, news: [...game.news, ...news], stats: tally(game),
  });
}

// ---------- Playing ----------

/** Cards can be played: a shift, a fight still on, or a cache being dug. */
export const canPlay = (game: Game) => !!game.bout && (!!game.shift || game.delve?.stage === 'fight' || game.delve?.stage === 'cache');
export const ranks = (bout: Bout) => bout.seats.map(s => s.rank);
export const plays = (game: Game) => (canPlay(game) ? legalPlays(game.bout!.table, ranks(game.bout!)) : []);
/** Work is left at this place, so a job here still does something. */
export function hasWork(game: Game, column: number): boolean {
  if (game.shift) return land.placeValue(game.town, game.shift.site, column) > 0;
  if (game.delve?.stage === 'cache') return game.delve.pots[column].hp > 0;
  return game.delve?.stage === 'fight';
}
/** Every place is worked out: the shift is swept, or the cache is empty. */
export const swept = (game: Game) => canPlay(game) && !Array.from({ length: COLUMNS }, (_, c) => c).some(c => hasWork(game, c));
export const flourishEvery = (game: Game) => (game.delve?.boons.includes('keen') ? 4 : FLOURISH);

/** Do `jobs` at the place behind a column, in whichever loop is being played. */
function workAt(game: Game, column: number, jobs: number, fx: Fx[]): Game {
  if (game.shift) {
    let { town } = game;
    const { shift } = game;
    let gains = shift.gains, note = '';
    const got = land.emptyGoods();
    let did = 0;
    for (let j = 0; j < jobs; j++) {
      const job = land.workPlace(town, shift.site, column, shift.crew);
      if (job.town === town) break;
      town = { ...job.town, goods: land.addGoods(job.town.goods, job.gain) };
      gains = land.addGoods(gains, job.gain);
      for (const good of Object.keys(job.gain) as Good[]) got[good] += job.gain[good]!;
      note = job.note || note;
      did++;
    }
    const haul = (Object.keys(got) as Good[]).filter(good => got[good]).map(good => `+${got[good]} ${GOOD_NAMES[good].toLowerCase()}`).join(' ');
    if (did) fx.push({ column, jobs: did, text: haul || note, tone: haul ? 'gain' : note === 'Watered' ? 'water' : 'soil' });
    return { ...game, town, shift: { ...shift, gains } };
  }
  let delve = game.delve!;
  if (delve.stage === 'cache') {
    for (let j = 0; j < jobs; j++) {
      const pot = delve.pots[column];
      if (pot.hp <= 0) break;
      const open = pot.hp === 1;
      delve = { ...delve, pots: delve.pots.map((p, i) => (i === column ? { ...p, hp: p.hp - 1 } : p)), pack: open ? deep.stow(delve.pack, pot.good, pot.n) : delve.pack };
      if (open) fx.push({ column, text: `+${pot.n} ${pot.good === 'seed' ? 'starbloom seed' : GOOD_NAMES[pot.good].toLowerCase()}`, tone: 'gain' });
    }
    return { ...game, delve };
  }
  let hit = 0, guard = 0, last = '';
  let tone: Tone = 'hit';
  const at = deep.foeIn(delve, column);
  for (let j = 0; j < jobs; j++) {
    const blow = deep.strikeLane(delve, column);
    delve = blow.delve;
    if (blow.tone === 'guard') guard++;
    else { hit += blow.amount; if (blow.tone !== 'hit') { last = blow.note; tone = 'break'; } }
  }
  if (hit) fx.push({ column, foe: at, jobs, text: last ? `-${hit} ${last}` : `-${hit}`, tone });
  if (guard) fx.push({ column, text: `+${guard} guard`, tone: 'guard' });
  return { ...game, delve };
}

/** Rooted neighbours tear loose; against the Old Root that is the way to hurt it. */
function tear(game: Game, freed: number[], fx: Fx[]): Game {
  let after = game;
  if (!after.delve) return after;
  for (const column of freed) {
    const boss = deep.tornRoots(after.delve!);
    if (boss >= 0) { after = { ...after, delve: deep.tearRoot(after.delve!) }; fx.push({ column, foe: boss, text: 'Root torn!', tone: 'break' }); }
    else fx.push({ column, text: 'Freed', tone: 'info' });
    if (after.delve!.boons.includes('shears')) after = workAt(after, column, 2, fx);
  }
  return after;
}

/** The last foe is down: whoever was held here is free, and there is something to pick up. */
function settle(game: Game): Game {
  const { delve } = game;
  if (delve?.stage !== 'fight' || !deep.fightWon(delve)) return game;
  const kind = deep.room(delve)?.kind;
  const pack = kind === 'lost' ? { ...delve.pack, freed: [...delve.pack.freed, 'dem' as const] } : kind === 'boss' ? { ...delve.pack, heartwood: true } : delve.pack;
  const spoils = deep.drawSpoils(delve, game.town.light, game.town.light > 1);
  return { ...game, delve: { ...delve, pack, spoils, stage: 'spoils', guard: 0 }, bout: { ...game.bout!, run: 0, held: false } };
}

export function play(game: Game, column: number, seat: number): Game {
  const { bout } = game;
  if (!bout || !canPlay(game) || !bout.seats[seat] || !fits(bout.table, column, bout.seats[seat].rank)) return game;
  const { table, card, freed } = take(bout.table, column);
  const run = bout.run + 1;
  const fang = game.delve?.stage === 'fight' && game.delve.fresh && game.delve.boons.includes('fang') ? 2 : 0;
  const every = flourishEvery(game);
  const jobs = jobsFor(run, every) + fang;
  const seats = bout.seats.map((s, i) => (i === seat ? { ...s, rank: card.rank, xp: s.xp + 1, ap: s.kin ? Math.min(MAX_AP, s.ap + 1) : 0 } : s));
  const fx: Fx[] = [];
  let after: Game = { ...game, bout: { ...bout, table, seats, run, best: Math.max(bout.best, run), receipts: bout.receipts + 1 } };
  if (after.delve) after = { ...after, delve: { ...after.delve, fresh: false } };
  after = workAt(after, column, jobs, fx);
  after = tear(after, freed, fx);
  if (after.shift && run % every === 0) after = cheer(after, fx);
  after = settle(after);
  if (after.delve?.stage === 'fight') after = pass(after, 1, fx);
  return next(after, {}, fx);
}

/** Beats go by in a fight: foes whose count runs out act on the party, the table or its stamina. */
function pass(game: Game, beats: number, fx: Fx[]): Game {
  const bout = game.bout!;
  const now = deep.tick(game.delve!, bout.table, beats);
  let { seats } = bout;
  for (let n = 0; n < now.drain; n++) {
    const most = seats.reduce((best, s, i) => (s.stamina > seats[best].stamina ? i : best), 0);
    seats = seats.map((s, i) => (i === most && s.stamina > 0 ? { ...s, stamina: s.stamina - 1 } : s));
  }
  for (const did of now.acts) fx.push({ foe: did.foe, text: did.note, tone: did.hurt ? 'hurt' : 'info' });
  const delve = now.delve.hp > 0 ? now.delve : { ...now.delve, stage: 'fallen' as const, fell: true, pack: deep.halve(now.delve.pack) };
  return { ...game, delve, bout: { ...bout, table: now.table, seats } };
}

/** Guests at the gate watch the work; a flourish warms them. */
function cheer(game: Game, fx: Fx[]): Game {
  const shift = game.shift!;
  const guest = game.town.guests.find(g => !land.isReady(g));
  if (!guest || shift.cheers >= SHIFT_CHEERS) return game;
  fx.push({ text: `${KIN[guest.id].name} cheers`, tone: 'heart' });
  return { ...game, town: land.warm(game.town, guest.id, 1), shift: { ...shift, cheers: shift.cheers + 1 } };
}

/** Whose stamina pays when this seat draws: its own kin, or the freshest worker for the land. */
export function payer(bout: Bout, seat: number): number {
  if (bout.seats[seat].kin) return seat;
  return bout.seats.reduce((best, s, i) => (s.kin && (best < 0 || s.stamina > bout.seats[best].stamina) ? i : best), -1);
}
export const stock = (bout: Bout) => bout.seats.reduce((n, s) => n + s.stamina, 0);
export const canDraw = (game: Game, seat: number, by?: number): boolean => {
  if (!game.bout?.seats[seat] || !canPlay(game)) return false;
  const pays = game.bout.seats[by ?? payer(game.bout, seat)];
  // Below ground a spent party can always force one more card, at a price.
  return !!pays?.kin && (pays.stamina > 0 || (game.delve?.stage === 'fight' && !stock(game.bout)));
};

/** The one clock both loops share: a draw costs stamina, ends the run, and below ground it gives the foes time.
 *  `by` is the kin who pays; any kin's stamina can turn any foundation. */
export function draw(game: Game, seat: number, by?: number): Game {
  if (!canDraw(game, seat, by)) return game;
  const bout = game.bout!;
  const pays = by ?? payer(bout, seat);
  const spent = bout.seats[pays].stamina < 1;
  const fx: Fx[] = spent ? [{ seat: pays, text: `-${SPENT} HP`, tone: 'hurt' }] : [];
  const paid = bout.seats.map((s, i) => (i === pays && !spent ? { ...s, stamina: s.stamina - 1 } : s));
  let after: Game = { ...game, bout: { ...bout, seats: paid, draws: bout.draws + 1, run: bout.held ? bout.run : 0, held: false } };
  if (after.delve?.stage === 'fight') {
    if (spent) after = { ...after, delve: { ...after.delve, hp: Math.max(1, after.delve.hp - SPENT) } };
    after = pass(after, DRAW_BEATS, fx);
    const delve = after.delve!;
    after = { ...after, delve: { ...delve, fresh: true, guard: Math.min(MAX_GUARD, delve.guard + (delve.boons.includes('bark') ? 2 : 0)) } };
  }
  const { table, seats, draws } = after.bout!;
  const rank = drawnRank(table, seats.map(s => s.rank), seat, draws);
  return next(after, { bout: { ...after.bout!, seats: seats.map((s, i) => (i === seat ? { ...s, rank } : s)) } }, fx);
}

/** The next stock card: the livelier of two rolls, and if neither fits anything it turns up as one that does. A draw is never wasted. */
function drawnRank(table: Table, held: Rank[], seat: number, n: number): Rank {
  const open = (rank: Rank) => legalPlays(table, held.map((r, i) => (i === seat ? rank : r))).length;
  const roll = (salt: number) => { const rank = stockRank(table.seed + salt, n); return rank === held[seat] ? step(rank, 1 + Math.floor(noise(table.seed, n + 900) * 12)) : rank; };
  const [a, b] = [roll(0), roll(31)];
  const rank = open(b) > open(a) ? b : a;
  if (open(rank)) return rank;
  const free = Array.from({ length: COLUMNS }, (_, c) => (c + n) % COLUMNS).find(c => !table.bound[c]);
  if (free === undefined) return rank;
  const cards = table.columns[free];
  return step(cards[cards.length - 1].rank, noise(table.seed, n + 700) < 0.5 ? 1 : -1);
}

// ---------- Knacks: the same six abilities in both loops ----------

export const knackOf = (seat: Seat): KnackId | null => (seat.kin ? KIN[seat.kin].knack : null);
export const canKnack = (game: Game, seat: number): boolean => {
  const s = game.bout?.seats[seat];
  const id = s && knackOf(s);
  return !!id && canPlay(game) && s.ap >= KNACKS[id].cost;
};
export function useKnack(game: Game, seat: number, column?: number): Game {
  if (!canKnack(game, seat)) return game;
  const bout = game.bout!;
  const id = knackOf(bout.seats[seat])!;
  const def = KNACKS[id];
  if (def.target === 'place' && (column === undefined || column < 0 || column >= COLUMNS)) return game;
  const fx: Fx[] = [{ seat, text: def.name, tone: 'info' }];
  let after: Game = { ...game, bout: { ...bout, seats: bout.seats.map((s, i) => (i === seat ? { ...s, ap: s.ap - def.cost } : s)) } };
  const seats = (change: (s: Seat) => Seat) => { after = { ...after, bout: { ...after.bout!, seats: after.bout!.seats.map(s => (s.kin ? change(s) : s)) } }; };
  if (id === 'pounce') after = workAt(after, column!, 4, fx);
  else if (id === 'shoulder') { for (const c of [column! - 1, column!, column! + 1]) if (c >= 0 && c < COLUMNS) after = workAt(after, c, 2, fx); }
  else if (id === 'flurry') { for (let c = 0; c < COLUMNS; c++) after = workAt(after, c, 1, fx); }
  else if (id === 'ebb') seats(s => ({ ...s, stamina: s.stamina + 1 }));
  else if (id === 'standfast') after = { ...after, bout: { ...after.bout!, held: true }, delve: after.delve?.stage === 'fight' ? { ...after.delve, guard: Math.min(MAX_GUARD, after.delve.guard + 5) } : after.delve };
  else {
    const freed = after.bout!.table.bound.flatMap((b, c) => (b ? [c] : []));
    after = { ...after, bout: { ...after.bout!, table: openAlive(freshFronts(after.bout!.table), ranks(after.bout!)) } };
    after = tear(after, freed, fx);
  }
  return next(settle(after), {}, fx);
}

// ---------- The Underroot ----------

export function delveBlocker(game: Game, party: KinId[], provisions: CropId[] = []): string | null {
  const { town } = game;
  if (busy(game)) return 'Busy';
  if (party.length < 2 || party.length > PARTY[town.light] || !party.every(id => town.kin.some(k => k.id === id))) return 'Pick a party';
  if (provisions.length > provisionLimit(town)) return 'Too much to carry';
  const need = land.emptyGoods();
  provisions.forEach(id => need[id]++);
  return land.afford(town.goods, need) ? null : 'Not enough food';
}
export const canSkipDown = (town: Town) => town.light === 3;
export function startDelve(game: Game, party: KinId[], provisions: CropId[] = [], waystone = false): Game {
  if (delveBlocker(game, party, provisions)) return game;
  const eaten = land.emptyGoods();
  provisions.forEach(id => eaten[id]++);
  const town = { ...game.town, goods: land.addGoods(game.town.goods, eaten, -1) };
  const seed = Math.floor(noise(game.seed + 77, town.day) * 2 ** 31);
  const hp = party.reduce((n, id) => n + maxHp(id, town.kin.find(k => k.id === id)!.xp), 0);
  const start = waystone && canSkipDown(town) ? 4 : 1;
  const demFree = town.kin.some(k => k.id === 'dem') || town.guests.some(g => g.id === 'dem') || town.freed.includes('dem');
  const base = { ...game, town };
  return next(base, {
    bout: sit(base, party, 0.25), stats: { ...game.stats, delves: game.stats.delves + 1 },
    delve: { seed, party, hp, maxHp: hp, guard: 0, floors: deep.drawRoute(seed, town.light, demFree), floor: start - 1, lane: -1, start, stage: 'route', turn: 0,
      foes: [], pots: [], spoils: [], provisions, boons: [], pack: deep.emptyPack(), fresh: true, fell: false },
  });
}

const rootGrain = (game: Game, floor: number) => Math.max(0.14, 0.3 - floor * 0.02)
  + (land.built(game.town, 'lantern') ? 0.06 : 0) + (game.delve!.party.includes('cir') ? 0.06 : 0);

export function enter(game: Game, lane: number): Game {
  const { delve, bout } = game;
  const target = delve?.stage === 'route' ? deep.nextRooms(delve).find(r => r.lane === lane) : undefined;
  if (!delve || !bout || !target) return game;
  const floor = delve.floor + 1;
  const here: Delve = { ...delve, floor, lane, guard: 0, foes: [], pots: [], spoils: [], turn: 0, fresh: true };
  const stats = { ...game.stats, deepest: Math.max(game.stats.deepest, floor) };
  if (target.kind === 'spring') return next(game, { stats, delve: { ...here, stage: 'spring' } });
  const deal = freshTable(game, bout, rootGrain(game, floor), floor);
  if (target.kind === 'cache') return next(game, { stats, bout: deal, delve: { ...here, stage: 'cache', pots: deep.buryPots(delve.seed, floor) } });
  const guard = (land.built(game.town, 'campfire') ? CAMP_GUARD : 0) + (delve.boons.includes('bark') ? 2 : 0);
  return next(game, { stats, bout: deal, delve: { ...here, stage: 'fight', guard, foes: deep.meet(target.kind, floor, delve.seed) } });
}
export const leaveCache = (game: Game): Game => (game.delve?.stage === 'cache' ? next(game, { delve: { ...game.delve, stage: 'route' }, bout: { ...game.bout!, run: 0 } }) : game);

export function bathe(game: Game, choice: 'heal' | 'rest'): Game {
  const { delve, bout } = game;
  if (delve?.stage !== 'spring' || !bout) return game;
  return choice === 'heal' ? next(game, { delve: { ...delve, stage: 'route', hp: Math.min(delve.maxHp, delve.hp + SPRING_HEAL) } })
    : next(game, { delve: { ...delve, stage: 'route' }, bout: { ...bout, seats: bout.seats.map(s => ({ ...s, stamina: s.stamina + 1 })) } });
}

export function takeSpoil(game: Game, at: number): Game {
  const { delve, bout } = game;
  const spoil = delve?.stage === 'spoils' ? delve.spoils[at] : undefined;
  if (!delve || !bout || !spoil) return game;
  const on: Delve = { ...delve, stage: 'route', spoils: [] };
  if (spoil.kind === 'goods') return next(game, { delve: { ...on, pack: deep.stow(on.pack, spoil.good, spoil.n) } });
  if (spoil.boon === 'lungs') return next(game, { delve: on, bout: { ...bout, seats: bout.seats.map(s => ({ ...s, stamina: s.stamina + 1 })) } });
  return next(game, { delve: { ...on, boons: [...on.boons, spoil.boon] } });
}

/** Eat a crop on the trail. Berries and starblooms go to one kin; the rest is shared. */
export function eat(game: Game, at: number, seat: number): Game {
  const { delve, bout } = game;
  const crop = delve?.provisions[at];
  if (!delve || !bout || !crop || !bout.seats[seat] || delve.stage === 'fallen') return game;
  const provisions = delve.provisions.filter((_, i) => i !== at);
  const heal = crop === 'turnip' ? 5 : crop === 'pumpkin' ? 12 : 0;
  if (heal && delve.hp >= delve.maxHp) return game;
  const fed = (s: Seat): Seat => (crop === 'berry' ? { ...s, stamina: s.stamina + 1 } : crop === 'starbloom' ? { ...s, ap: MAX_AP } : s);
  return next(game, { delve: { ...delve, provisions, hp: Math.min(delve.maxHp, delve.hp + heal) }, bout: { ...bout, seats: bout.seats.map((s, i) => (i === seat ? fed(s) : s)) } },
    [{ seat, text: CROPS[crop].trail, tone: 'gain' }]);
}

/** Leaving on foot between rooms keeps the whole pack. Running from a fight drops half, but nobody is carried home. */
export function goHome(game: Game): Game {
  const { delve } = game;
  if (!delve || delve.stage === 'spoils' || delve.stage === 'home') return game;
  const fled = delve.stage === 'fight';
  const haul = fled ? deep.halve(delve.pack) : delve.pack;
  const { town, news } = standUp(game);
  const back = land.emptyGoods();
  delve.provisions.forEach(id => back[id]++);
  const stowed: Town = {
    ...town, seeds: town.seeds + haul.seeds, freed: [...town.freed, ...haul.freed], heartwood: town.heartwood || haul.heartwood,
    goods: land.addGoods(land.addGoods(town.goods, haul.goods), back),
  };
  return toMorning({ ...game, town: stowed, stats: tally(game) }, delve.fell ? delve.party : [], { floor: delve.floor, fell: delve.fell, haul }, news);
}

/** Bed without a delve. Whatever stamina is left does nobody any good tomorrow. */
export const sleep = (game: Game): Game => (busy(game) ? game : toMorning(game, [], null, []));

function toMorning(game: Game, sore: KinId[], delve: DelveReport | null, news: string[]): Game {
  const { town, report } = land.dawn(game.town, game.seed, sore);
  return next(game, { town, bout: null, shift: null, delve: null, morning: { dawn: report, delve }, news: [...game.news, ...news] });
}

