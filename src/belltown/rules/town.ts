// The town: who lives there, what stands where, and what one ring of the bell gets done. Pure: no React, no drawing.
import { noise } from '../../hollow/rules/table';
import { CARRY, CENTRE, COATS, COMERS, CREW, CYCLE, DAWN, DEARER, DEEDS, DUSK, FORAGE, FULL, GOODS, GREAT, GROWN, LOTS, MOST, NAMES, NEIGHBOURS, PATIENCE, PLANS, RAISES, RINGS, SITES, STORE, SUPPER, TALLEST, TOWER_AT, YIELD, type Good, type Kind, type Plan, type Tile } from './data';
import { CALLINGS, type Calling, type PlaceId, type Relic } from './wilds';
import type { Gear, Prize } from './trip';

/** Someone who lives here. at: the lot they work on, or build on; -1 for nothing to do, BELL for the green. */
export interface Person { id: number; name: string; cat: boolean; coat: number; at: number; builds: boolean; step: number; hungry: boolean; /** What they are good at beyond the town. */ calling: Calling; level: number; xp: number; gear: Gear; /** Out on a trip. */ away: boolean; /** Back from a fall, and not going anywhere today. */ worn: boolean }
export interface Cost { wood: number; stone: number; work: number }
/** level: how high it stands, or will stand once the work on it is done. */
export interface Place extends Cost { lot: number; kind: Kind; level: number; need: Cost; done: boolean }
export interface Day { cards: number; best: number; made: Record<Good, number>; built: Kind[]; came: number; ate: number; short: number }
export interface Town {
  seed: number; rolls: number;
  day: number; minute: number;
  /** After dark, until the first card of the next morning. */
  night: boolean;
  store: Record<Good, number>;
  folk: Person[]; places: Place[];
  /** 1 a bell on a post, 2 a timber tower, 3 the great stone one. */
  bell: number;
  offer: Kind[];
  /** Cards since the last building site closed with nothing new begun. */
  waited: number;
  today: Day; total: { cards: number; best: number; made: number };
  /** The day the great bell was hung. */
  sung: number;
  /** Trips made, how often each place has been cleared, and what was brought back from there. */
  trips: number; cleared: Partial<Record<PlaceId, number>>; relics: Relic[];
}
/** The green in the middle, where the bell stands. */
export const BELL = 99;
export const spotOf = (lot: number): Tile => (lot === BELL ? CENTRE : LOTS[lot].at);

export type Deed = 'work' | 'haul' | 'fetch' | 'hammer' | 'forage' | 'dance';
export interface Act { who: number; deed: Deed; lot: number; good?: Good; n?: number }
export interface Ring {
  kind: 'ring' | 'rest' | 'dusk' | 'dawn';
  power: number; loud: number; reach: number;
  acts: Act[]; heard: number[]; chimes: number[];
  opened: number[]; began: number[]; came: number[];
  /** What the smithy had ready this morning. */
  forged?: Prize;
  /** Somebody found the store full, so the work is shared out again. */
  full?: boolean;
  say?: string;
}

const day = (): Day => ({ cards: 0, best: 0, made: { food: 0, wood: 0, stone: 0 }, built: [], came: 0, ate: 0, short: 0 });
const roll = (town: Town) => noise(town.seed ^ 0x3c1d, town.rolls++);

export const planOf = (town: Pick<Town, 'bell'>, kind: Kind): Plan => (kind === 'tower' && town.bell > 1 ? GREAT : PLANS[kind]);
/** Every building counted once for each level it has, or is getting. */
const levels = (town: Town, kind?: Kind) => town.places.reduce((n, p) => n + (!kind || p.kind === kind ? p.level : 0), 0);
export const costOf = (town: Town, kind: Kind): Cost => {
  const { wood, stone, work } = planOf(town, kind), more = kind === 'tower' ? 1 : 1 + DEARER * Math.max(0, levels(town, kind) - (kind === 'cottage' || kind === 'garden' ? 1 : 0)) + GROWN * Math.max(0, levels(town) - 4);
  return { wood: Math.round(wood * more), stone: Math.round(stone * more), work: Math.round(work * more) };
};
export const holds = (town: Town) => STORE * town.bell;
export const placeAt = (town: Town, lot: number) => town.places.find(p => p.lot === lot);
export const stands = (town: Town, kind: Kind) => town.places.filter(p => p.done && p.kind === kind);
export const sites = (town: Town) => town.places.filter(p => !p.done);
/** The levels of it that can be used: a building stays open while it is being raised. */
export const standing = (place: Place) => (place.done ? place.level : place.level - 1);
/** Where one more may sleep. */
export const beds = (town: Town) => Math.min(FULL, town.places.reduce((n, p) => n + (PLANS[p.kind].beds ?? 0) * standing(p), 1));
export const duskOf = (town: Town) => DUSK + stands(town, 'lanterns').length * 60 + (town.relics.includes('hill') ? 60 : 0);
export const freeLots = (town: Town) => LOTS.map((_, i) => i).filter(i => !placeAt(town, i));
/** Everywhere a plan can go: the free lots, and any of its kind that can still be raised. */
export function lotsFor(town: Town, kind: Kind): number[] {
  if (kind === 'tower') return placeAt(town, BELL) ? [] : [BELL];
  const same = town.places.filter(p => p.kind === kind);
  return [...(same.length < (MOST[kind] ?? LOTS.length) ? freeLots(town) : []), ...(RAISES.includes(kind) ? same.filter(p => p.done && p.level < TALLEST).map(p => p.lot) : [])];
}

/** Every lot the bell can be heard on at this loudness. Chimes pass it on to the lots beside them, one after another. */
export function hearing(town: Town, loud: number): { heard: Set<number>; chimes: number[] } {
  const reach = Math.min(RINGS, loud), heard = new Set<number>([BELL]), chimes: number[] = [];
  LOTS.forEach((lot, i) => { if (lot.ring <= reach) heard.add(i); });
  const strung = stands(town, 'chime').map(p => p.lot);
  for (let more = true; more;) {
    more = false;
    for (const lot of strung) if (heard.has(lot) && !chimes.includes(lot)) { chimes.push(lot); NEIGHBOURS[lot].forEach(n => heard.add(n)); more = true; }
  }
  return { heard, chimes };
}
export const loudness = (town: Town, power: number) => power + town.bell - 1 + +town.relics.includes('root');
/** Everyone who is not out on a trip. */
export const home = (town: Town) => town.folk.filter(p => !p.away);
/** Everyone the next ring will move. */
export const answering = (town: Town, power: number) => { const { heard } = hearing(town, loudness(town, power)); return home(town).filter(p => p.at < 0 || heard.has(p.at)).length; };

/** What a load from here holds. A kitchen next door doubles a garden's. */
export function loadOf(town: Town, place: Place): number {
  const good = PLANS[place.kind].makes!, more = +town.relics.includes(good === 'wood' ? 'whisper' : good === 'food' ? 'moon' : 'works');
  return (YIELD[good] + more) * (place.kind === 'garden' && NEIGHBOURS[place.lot].some(n => { const next = placeAt(town, n); return next?.done && next.kind === 'kitchen'; }) ? 2 : 1);
}

/* ---------- Who does what ---------- */
/** How many mornings the food will last. */
const larder = (town: Town) => town.store.food / Math.max(1, town.folk.length * SUPPER);
/** Fills the building sites and the workplaces. People stay where they are if they are still needed there. */
export function assign(town: Town) {
  const work = sites(town), all = home(town).length;
  let builders = work.length ? Math.min(all, Math.max(2, Math.round(all * CREW))) : 0;
  const posts: { lot: number; builds: boolean }[] = [];
  // Close sites first, as the bell is heard there soonest; the tower takes the largest crew.
  const order = [...work].sort((a, b) => ringOf(a.lot) - ringOf(b.lot));
  for (let round = 0; builders > 0 && round < 8; round++) for (const site of order) if (builders > 0 && round < (site.kind === 'tower' ? 8 : 4)) { posts.push({ lot: site.lot, builds: true }); builders--; }
  const need = (good: Good) => (good === 'food' ? (larder(town) < 2 ? 3 - larder(town) : 0.3) : 1 - town.store[good] / Math.max(20, work.reduce((n, s) => n + s.need[good] - s[good], 0) + 24));
  const shops = town.places.filter(p => PLANS[p.kind].makes && town.store[PLANS[p.kind].makes!] < holds(town)).flatMap(p => Array.from({ length: PLANS[p.kind].jobs * standing(p) }, (_, i) => ({ lot: p.lot, score: need(PLANS[p.kind].makes!) - i * 0.18 - ringOf(p.lot) * 0.12 })));
  for (const { lot } of shops.sort((a, b) => b.score - a.score)) posts.push({ lot, builds: false });
  // Whoever is still free lends a hand on the sites.
  for (let round = 0; order.length && posts.length < all && round < 12; round++) for (const site of order) if (round < (site.kind === 'tower' ? 12 : 3)) posts.push({ lot: site.lot, builds: true });
  const wanted = posts.slice(0, all), left = [...wanted], loose: Person[] = [];
  town.folk = town.folk.map(person => {
    if (person.away) return { ...person, at: -1, builds: false };
    const i = left.findIndex(post => post.lot === person.at && post.builds === person.builds);
    if (i < 0) { const free = { ...person }; loose.push(free); return free; }
    left.splice(i, 1);
    return person;
  });
  for (const person of loose) { const post = left.shift(); person.at = post ? post.lot : -1; person.builds = !!post?.builds; person.step = 0; }
}
const ringOf = (lot: number) => (lot === BELL ? 0 : LOTS[lot].ring);

/* ---------- Plans ---------- */
/** The three plans on offer lean toward what the town is short of. */
function offer(town: Town, keep: Kind[]): Kind[] {
  const has = (kind: Kind) => levels(town, kind), all = town.folk.length, free = freeLots(town).length > 0, most = free ? 3 : 2;
  const gardens = has('garden'), room = has('cottage') * PLANS.cottage.beds! + 1 - all;
  const score: Record<Kind, number> = {
    cottage: 2.2 - room * 0.45, garden: 1.9 + all / 5 - gardens * 1.25 - Math.min(1, larder(town) * 0.2), woodlot: 2.3 - has('woodlot') * 1.1 + all / 14, yard: has('woodlot') ? 1.7 - has('yard') * 1.2 + all / 14 : -9,
    kitchen: gardens > 1 && has('yard') ? 1.5 - has('kitchen') * 1.2 : -9, chime: has('yard') && all > 6 ? 1.35 - has('chime') * 0.8 + all / 30 : -9, lanterns: has('yard') && all > 5 ? 1.2 - has('lanterns') * 0.7 : -9,
    smithy: has('yard') && town.trips ? 2 - has('smithy') * 9 : -9,
    tower: town.bell < 3 && all >= TOWER_AT[town.bell] && !has('tower') ? 9 : -9,
  };
  // With the lots all taken there is less to choose, and the corner shows what comes next instead.
  const next = keep.filter(kind => lotsFor(town, kind).length).slice(0, most);
  while (next.length < most) {
    const kinds = (Object.keys(score) as Kind[]).filter(kind => !next.includes(kind) && score[kind] > -5 && lotsFor(town, kind).length > 0);
    if (!kinds.length) break;
    next.push(kinds.map(kind => ({ kind, at: score[kind] + roll(town) * 0.7 })).sort((a, b) => b.at - a.at)[0].kind);
  }
  // A taller bell never waits for a gap in the hand.
  if (score.tower > 0 && !next.includes('tower')) { next.length = Math.min(next.length, most - 1); next.push('tower'); }
  return next;
}
export const canBegin = (town: Town, kind: Kind, lot: number) => sites(town).length < SITES && town.offer.includes(kind) && lotsFor(town, kind).includes(lot);
/** Where the town itself would put it: work close to the bell, homes and lamps further out, help beside what it helps. */
export function bestLot(town: Town, kind: Kind): number {
  const lots = lotsFor(town, kind), free = lots.filter(lot => lot !== BELL && !placeAt(town, lot));
  if (!free.length) return lots.sort((a, b) => ringOf(a) - ringOf(b))[0] ?? -1;
  const near = (lot: number, test: (p: Place) => boolean) => NEIGHBOURS[lot].filter(n => { const p = placeAt(town, n); return p && test(p); }).length;
  const score = (lot: number) => {
    const { ring } = LOTS[lot], far = kind === 'cottage' || kind === 'lanterns';
    let s = far ? (ring === 2 ? 1 : ring === 3 ? 0.2 : -0.6) : 3 - ring;
    if (kind === 'kitchen') s += near(lot, p => p.kind === 'garden') * 2; if (kind === 'garden') s += near(lot, p => p.kind === 'kitchen') * 2;
    if (kind === 'chime') s = near(lot, p => !!PLANS[p.kind].jobs) * 0.8 + (ring === 2 ? 1.2 : 0) + free.filter(n => NEIGHBOURS[lot].includes(n)).length * 0.2;
    if (!far && near(lot, p => p.kind === 'chime')) s += 1;
    return s + noise(town.seed, lot + 400) * 0.3;
  };
  return free.sort((a, b) => score(b) - score(a))[0];
}
export const copy = (town: Town): Town => ({ ...town, store: { ...town.store }, folk: town.folk.map(p => ({ ...p })), places: town.places.map(p => ({ ...p })), offer: [...town.offer], today: { ...town.today, made: { ...town.today.made }, built: [...town.today.built] }, total: { ...town.total } });
const start = (town: Town, kind: Kind, lot: number) => {
  const old = placeAt(town, lot), site: Place = { lot, kind, level: (old?.level ?? 0) + 1, wood: 0, stone: 0, work: 0, need: costOf(town, kind), done: false };
  town.places = [...town.places.filter(p => p !== old), site];
  town.offer = offer(town, town.offer.filter((k, i) => i !== town.offer.indexOf(kind)));
  town.waited = 0;
  assign(town);
};
/** Mark out a site. The town brings what it needs and builds it. */
export function begin(town: Town, kind: Kind, lot: number): Town {
  if (!canBegin(town, kind, lot)) return town;
  const next = copy(town);
  start(next, kind, lot);
  return next;
}

/* ---------- One ring ---------- */
const quiet = (kind: Ring['kind'], power = 0): Ring => ({ kind, power, loud: 0, reach: 0, acts: [], heard: [], chimes: [], opened: [], began: [], came: [] });
/** Everyone in earshot does one thing, or more on a strong streak. */
export function ring(old: Town, power: number, minutes: number): { town: Town; ring: Ring } {
  const town = copy(old), dawn = town.night;
  let forged: Prize | undefined;
  if (dawn) { morning(town); forged = forge(town); }
  const loud = loudness(town, power), { heard, chimes } = hearing(town, loud), out: Ring = { ...quiet(dawn ? 'dawn' : 'ring', power), loud, reach: Math.min(RINGS, loud), heard: [...heard], chimes };
  out.forged = forged;
  if (dawn) out.came = town.folk.slice(old.folk.length).map(p => p.id);
  for (let turn = 0; turn < DEEDS[power]; turn++) for (const person of town.folk) {
    // With nothing to do they dance to it, once.
    if (person.away) continue;
    if (person.at < 0) { if (!turn) out.acts.push({ who: person.id, deed: 'dance', lot: BELL }); continue; }
    if (!heard.has(person.at) || (person.hungry && (town.today.cards + person.id + turn) % 2)) continue;
    const act = one(town, person, out);
    if (act) out.acts.push(act);
  }
  if (out.opened.length) town.offer = offer(town, town.offer);
  if (out.opened.length || out.full) assign(town);
  town.today.cards++; town.total.cards++;
  // Left to themselves, people pick a plan and get on with it.
  if (!sites(town).length && ++town.waited > PATIENCE && town.offer.length) {
    const kind = town.offer[0], lot = bestLot(town, kind);
    if (lot >= 0) { start(town, kind, lot); out.began.push(lot); }
  }
  pass(town, minutes, out);
  return { town, ring: out };
}
/** The bell rests for a while: time goes by and nobody works. */
export function rest(old: Town, minutes: number): { town: Town; ring: Ring } {
  const town = copy(old), out = quiet('rest');
  if (!town.night) pass(town, minutes, out);
  return { town, ring: out };
}

function one(town: Town, person: Person, out: Ring): Act | null {
  const place = placeAt(town, person.at);
  if (!place) return null;
  const plan = planOf(town, place.kind);
  if (!person.builds) {
    if (!standing(place) || !plan.makes) return null;
    if (++person.step < CYCLE[plan.makes]) return { who: person.id, deed: 'work', lot: place.lot, good: plan.makes };
    const n = Math.min(loadOf(town, place), holds(town) - town.store[plan.makes]);
    person.step = 0; if (n <= 0) { out.full = true; return null; } town.store[plan.makes] += n; town.today.made[plan.makes] += n; town.total.made += n;
    return { who: person.id, deed: 'haul', lot: place.lot, good: plan.makes, n };
  }
  if (place.done) return null;
  const { need } = place, all = need.wood + need.stone, have = place.wood + place.stone;
  // Work can go as far as what has been brought allows.
  if (place.work < Math.floor(need.work * (have / all)) && (have === all || person.id % 2 || place.work < need.work * (have / all) - 3)) {
    place.work++;
    if (place.work >= need.work && have === all) finish(town, place, out);
    return { who: person.id, deed: 'hammer', lot: place.lot };
  }
  const short = (['wood', 'stone'] as const).filter(good => place[good] < need[good]), good = short.find(g => town.store[g] > 0) ?? short[0];
  if (!good) return null;
  if (town.store[good] > 0) {
    const n = Math.min(CARRY, need[good] - place[good], town.store[good]);
    town.store[good] -= n; place[good] += n;
    return { who: person.id, deed: 'fetch', lot: place.lot, good, n };
  }
  if (++person.step < FORAGE) return { who: person.id, deed: 'forage', lot: place.lot, good };
  person.step = 0; place[good] += 1;
  return { who: person.id, deed: 'forage', lot: place.lot, good, n: 1 };
}
function finish(town: Town, place: Place, out: Ring) {
  place.done = true;
  town.today.built.push(place.kind); out.opened.push(place.lot);
  out.say = planOf(town, place.kind).name;
  if (place.kind !== 'tower') return;
  // The tower becomes part of the bell, so the green is free for the next one.
  town.bell++; town.places = town.places.filter(p => p !== place);
  if (town.bell === 3) town.sung = town.day;
}
function pass(town: Town, minutes: number, out: Ring) {
  town.minute += minutes;
  if (town.night || town.minute < duskOf(town)) return;
  town.night = true;
  if (out.kind !== 'dawn') out.kind = 'dusk';
  const fed = Math.min(town.folk.length, Math.floor(town.store.food / SUPPER));
  town.store.food -= fed * SUPPER; town.today.ate = fed * SUPPER; town.today.short = town.folk.length - fed;
}
/** Travellers who heard the bell last night come up the road, if there are beds and enough to eat. */
export const comers = (town: Town) => Math.max(0, Math.min(COMERS[1 + (town.today.best >= 4 ? 1 : 0) + (town.today.best >= 9 ? 1 : 0) + (town.today.best >= 16 ? 1 : 0)], beds(town) - town.folk.length, town.today.short ? 0 : Math.max(1, Math.floor(town.store.food / SUPPER))));
function morning(town: Town) {
  const come = comers(town), { short } = town.today;
  town.night = false; town.day++; town.minute = DAWN;
  town.folk.forEach((person, i) => { person.hungry = i >= town.folk.length - short; person.worn = false; });
  town.today = day(); town.today.came = come;
  for (let i = 0; i < come; i++) town.folk.push(someone(town, town.folk.length));
  town.offer = offer(town, town.offer);
  assign(town);
}
/** The smithy dresses whoever goes out with the poorest gear, a step better each morning, as far as it can. */
function forge(town: Town): Prize | undefined {
  if (!stands(town, 'smithy').length) return;
  const cap = 1 + town.bell, who = home(town).filter(p => (p.level > 1 || p.xp > 0) && Math.min(p.gear.arm, p.gear.coat) < cap).sort((a, b) => a.gear.arm + a.gear.coat - b.gear.arm - b.gear.coat || b.level - a.level)[0];
  if (!who) return;
  const slot = who.gear.arm <= who.gear.coat ? 'arm' as const : 'coat' as const, tier = who.gear[slot] + 1, price = 6 + tier * 4;
  if (town.store.wood < price || town.store.stone < price) return;
  town.store.wood -= price; town.store.stone -= price; who.gear = { ...who.gear, [slot]: tier };
  return { who: who.id, slot, tier, charm: '' };
}
/** Someone new, whoever they are. Hero is a blade and Banks a shield; after that the callings take turns, more or less. */
export const someone = (town: Town, id: number): Person => ({ id, name: NAMES[id % NAMES.length], cat: id < 2 ? id === 1 : roll(town) < 0.45, coat: id < 2 ? 0 : 1 + Math.floor(roll(town) * (COATS - 1)), at: -1, builds: false, step: 0, hungry: false, calling: id < 4 ? CALLINGS[id] : CALLINGS[Math.floor(noise(town.seed ^ 0x2b5, id) * 4)], level: 1, xp: 0, gear: { arm: 0, coat: 0, charm: '' }, away: false, worn: false });

export function newTown(seed: number): Town {
  const town: Town = { seed, rolls: 0, day: 1, minute: DAWN, night: false, store: { food: 10, wood: 20, stone: 0 }, folk: [], places: [], bell: 1, offer: [], waited: 0, today: day(), total: { cards: 0, best: 0, made: 0 }, sung: 0, trips: 0, cleared: {}, relics: [] };
  for (let i = 0; i < 5; i++) town.folk.push(someone(town, i));
  // One roof and one garden were here before the bell.
  for (const [lot, kind] of [[5, 'cottage'], [1, 'garden']] as const) { const { wood, stone, work } = PLANS[kind], need = { wood, stone, work }; town.places.push({ lot, kind, level: 1, ...need, need, done: true }); }
  town.offer = ['woodlot', 'cottage', 'garden'];
  assign(town);
  return town;
}
export const goodsIn = (town: Town) => GOODS.reduce((n, good) => n + town.store[good], 0);
