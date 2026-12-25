// The town: who lives there, what stands where, and how a shift gets its work done. Pure: no React, no drawing.
import { noise } from '../../hollow/rules/table';
import { BETTER, CARRY, CENTRE, COATS, COMERS, CREW, DAWN, DEARER, DUSK, FAR, FEAT_EACH, FEAT_MOST, FEW, FINDS, FIRESIDE, FIRST_PLANS, FORAGE, FULL, GLAD, GOODS, GREAT, GROWN, HOUSES, HUNGRY, KITCHEN, LAND, LAND_AT, LOAD, LOTS, MASTER, MOST, NAMES, NEIGHBOURS, PATIENCE, PLANS, PULLS, RAISES, ROAD_FOLK, SHIFTS, SITES, STORE, SUPPER, TALLEST, TOWER_AT, TRADES, isHouse, type Find, type Good, type House, type Kind, type Love, type Plan, type Tile, type Trade } from './data';
import { ageOf, befriend, dress, gift, jobOf, keeps, keptBy, morale, practise, skillOf, suits, tasteOf, wanted, type Moment } from './folk';
import { ARMS, CALLINGS, type Arm, type Calling, type PlaceId, type Relic } from './wilds';
import type { Gear, Prize } from './trip';

/** Someone who lives here. at: the lot they work on, or build on, or a place in LAND where they gather by hand; -1 for nothing to do, BELL for the green. */
export interface Person { id: number; name: string; cat: boolean; coat: number; at: number; builds: boolean; step: number; hungry: boolean;
  /** What they love, whether they have found that out, how many shifts they have put into each thing, how fine their clothes for it are, and their closest friend. */
  love: Love; sure: boolean; did: Partial<Record<Love, number>>; wears: number; pal: number;
  /** What they are good at beyond the town. */ calling: Calling; level: number; xp: number; gear: Gear; /** Out on a trip. */ away: boolean; /** Back from a fall, and not going anywhere today. */ worn: boolean }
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
  /** Steps since the last building site closed with nothing new begun. */
  waited: number;
  /** What streaks have turned up: new buildings and better tools. */
  found: Find[];
  /** Building tokens put by while there was nothing to build. */
  banked: number;
  today: Day; total: { cards: number; best: number; made: number };
  /** The day the great bell was hung. */
  sung: number;
  /** The opening: who is still on the road, and how many of them the last bell has brought. It is over when nobody is left out there. */
  road: number[]; calls: number;
  /** What each shift of the opening brought, and how many lined up for it. begun: the day all five had a roof. */
  paces: { hands: number; got: number }[]; begun: number;
  /** Trips made, how often each place has been cleared, and what was brought back from there. */
  trips: number; cleared: Partial<Record<PlaceId, number>>; relics: Relic[];
}
/** The green in the middle, where the bell stands. */
export const BELL = 99;
export const spotOf = (lot: number): Tile => (lot === BELL ? CENTRE : LAND_AT[lot] ?? LOTS[lot].at);
/** What is gathered here by hand, if this is not a lot at all but a corner of the land. */
export const wildGood = (lot: number): Good | undefined => GOODS.find(good => LAND[good] === lot);
/** Still the opening: some of the first five are on the road. */
export const young = (town: Pick<Town, 'road'>) => town.road.length > 0;

export type Deed = 'work' | 'haul' | 'fetch' | 'hammer' | 'forage' | 'dance';
export interface Act { who: number; deed: Deed; lot: number; good?: Good; n?: number }
export interface Ring {
  kind: 'ring' | 'dusk' | 'dawn';
  acts: Act[];
  opened: number[]; began: number[]; came: number[];
  /** What happened to people: a love found, a skill gained, new clothes, a friend made. */
  life: Moment[]; /** The town has a new name for itself. */ grew?: number;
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
/** Where one more may sleep: under a roof, or round the fire. */
export const beds = (town: Town) => Math.min(FULL, town.places.reduce((n, p) => n + (PLANS[p.kind].beds ?? 0) * standing(p), FIRESIDE));
export const freeLots = (town: Town) => LOTS.map((_, i) => i).filter(i => !placeAt(town, i));
const ONLY = (Object.keys(MOST) as Kind[]).filter(kind => MOST[kind] === 1);
/** Everywhere a plan can go: the free lots, and any of its kind that can still be raised. */
export function lotsFor(town: Town, kind: Kind): number[] {
  if (kind === 'tower') return placeAt(town, BELL) ? [] : [BELL];
  const same = town.places.filter(p => p.kind === kind);
  // Homes leave a lot for everything the town can have only one of, or a full town could never get its guild hall.
  const kept = kind === 'cottage' ? ONLY.filter(k => !town.places.some(p => p.kind === k)).length : 0;
  return [...(same.length < (MOST[kind] ?? LOTS.length) && freeLots(town).length > kept ? freeLots(town) : []), ...(RAISES.includes(kind) ? same.filter(p => p.done && p.level < TALLEST).map(p => p.lot) : [])];
}

/** Whether the bell is heard here: one circle out for each step it has been raised, and next door to any chime. Work out of earshot starts late and gets half as much done. */
export const hears = (town: Town, lot: number) => lot === BELL || !!wildGood(lot) || LOTS[lot].ring <= town.bell + +town.relics.includes('root') || NEIGHBOURS[lot].some(n => { const next = placeAt(town, n); return next?.kind === 'chime' && next.done; });
/** Everyone who is not out on a trip. */
export const home = (town: Town) => town.folk.filter(p => !p.away);

/* ---------- Who lines up ---------- */
/** What someone brings to a shift: whatever they work at just now. With nothing else to do they help to build. */
export const tradeOf = (town: Town, person: Person): Trade => { const place = placeAt(town, person.at); return person.builds ? 'build' : (place ? PLANS[place.kind].makes : wildGood(person.at)) ?? 'build'; };
/** How much of it, set beside anyone else in the same trade. */
export function strengthOf(town: Town, person: Person): number {
  const trade = tradeOf(town, person), place = placeAt(town, person.at), relic = trade === 'wood' ? 'whisper' : trade === 'food' ? 'moon' : trade === 'stone' ? 'works' : null;
  const fed = trade === 'food' && place && NEIGHBOURS[place.lot].some(n => { const next = placeAt(town, n); return next?.done && next.kind === 'kitchen'; });
  return gift(town, person, trade) * (person.at < 0 || hears(town, person.at) ? 1 : FAR) * (person.hungry ? HUNGRY : 1) * (fed ? KITCHEN : 1) * (1 + BETTER * (+!!(relic && town.relics.includes(relic)) + town.found.filter(id => FINDS[id].helps === trade).length));
}
/** Everyone who can stand in line. Whoever keeps a house stays there. */
const handsOf = (town: Town) => home(town).filter(p => !keeps(town, p));
/** A handful of people all line up together. Once there are more they take turns: every other villager lines up while the rest are at work. */
export const crewOf = (town: Town, no: number) => { const line = handsOf(town), mine = line.length > FEW ? line.filter(p => p.id % 2 === no % 2) : line; return (mine.length ? mine : line).map(p => p.id); };
/** What the line loads the cards with: how many of them in ten carry each trade, and how much one card of it holds. */
export interface Load { trade: Mark; share: number; n: number; /** How many of its cards in ten are master cards. */ feats?: number }
export function loadsOf(town: Town, crew: number[]): Load[] {
  const folk = crew.map(id => town.folk[id]), hands = handsOf(town).length;
  return TRADES.flatMap(trade => {
    const those = folk.filter(person => tradeOf(town, person) === trade);
    const masters = those.filter(person => skillOf(person, trade) >= MASTER).length + (trade === 'build' ? 0 : town.places.filter(p => PLANS[p.kind].makes === trade && standing(p) > 1).length);
    return those.length ? [{ trade, feats: Math.min(FEAT_MOST, FEAT_EACH * masters), share: those.length / folk.length, n: LOAD * hands * those.reduce((sum, person) => sum + strengthOf(town, person), 0) / those.length }] : [];
  });
}
/** Stock cards this shift comes with. */
export const pullsOf = (town: Town, no: number) => Math.min(PULLS, town.folk.length) + +town.found.includes('rope') + +town.relics.includes('hill') + (no % SHIFTS === SHIFTS - 1 ? stands(town, 'lanterns').length : 0) + +(no % SHIFTS < keptBy(town, 'clinic'));

/* ---------- Who does what ---------- */
/** How many mornings the food will last. */
const larder = (town: Town) => town.store.food / Math.max(1, town.folk.length * SUPPER);
/** Fills the houses, the building sites and the workplaces. People stay where they are if they are still needed there; at dawn, whoever is not yet doing what they love may move on. */
export function assign(town: Town, dawn = false) {
  if (young(town)) { camp(town); return; }
  const work = sites(town), houses = town.places.filter(p => p.done && isHouse(p.kind)), all = Math.max(2, home(town).length - houses.length);
  let builders = work.length ? Math.min(all, Math.max(2, Math.round(all * CREW))) : 0;
  const posts: { lot: number; builds: boolean }[] = [], kept = houses.slice(0, Math.max(0, home(town).length - 2)).map(p => ({ lot: p.lot, builds: false }));
  // Close sites first, as the bell is heard there soonest; the tower takes the largest crew.
  const order = [...work].sort((a, b) => ringOf(a.lot) - ringOf(b.lot));
  for (let round = 0; builders > 0 && round < 8; round++) for (const site of order) if (builders > 0 && round < (site.kind === 'tower' ? 8 : 4)) { posts.push({ lot: site.lot, builds: true }); builders--; }
  const need = (good: Good) => (good === 'food' ? (larder(town) < 2 ? 3 - larder(town) : 0.3) : 1 - town.store[good] / Math.max(120, work.reduce((n, s) => n + s.need[good] - s[good], 0) + 144));
  const shops = town.places.filter(p => PLANS[p.kind].makes && town.store[PLANS[p.kind].makes!] < holds(town)).flatMap(p => Array.from({ length: PLANS[p.kind].jobs * standing(p) }, (_, i) => ({ lot: p.lot, score: need(PLANS[p.kind].makes!) - i * 0.18 - ringOf(p.lot) * 0.12 })));
  // Until there is a place for a trade, one person goes out and gathers by hand.
  for (const good of GOODS) if (town.store[good] < holds(town) && !town.places.some(p => PLANS[p.kind].makes === good && standing(p) > 0)) shops.push({ lot: LAND[good], score: need(good) - 0.12 });
  for (const { lot } of shops.sort((a, b) => b.score - a.score)) posts.push({ lot, builds: false });
  // Whoever is still free lends a hand on the sites.
  for (let round = 0; order.length && posts.length < all && round < 12; round++) for (const site of order) if (round < (site.kind === 'tower' ? 12 : 3)) posts.push({ lot: site.lot, builds: true });
  const left = [...kept, ...posts.slice(0, all)], loose: Person[] = [];
  town.folk = town.folk.map(person => {
    if (person.away) return { ...person, at: -1, builds: false };
    const i = left.findIndex(post => post.lot === person.at && post.builds === person.builds);
    if (i < 0 || dawn && !(person.sure && jobOf(town, person) === person.love)) { const free = { ...person }; loose.push(free); return free; }
    left.splice(i, 1);
    return person;
  });
  // Each trade is split between the two lines, so no shift is all of one thing.
  const count = new Map<string, number>(), tally = (person: Person, by = 1) => { const key = `${person.id % 2}${tradeOf(town, person)}`; count.set(key, (count.get(key) ?? 0) + by); return count.get(key)!; };
  town.folk.forEach(person => { if (!person.away && !loose.includes(person) && !keeps(town, person)) tally(person); });
  for (const { lot, builds } of left) {
    if (!loose.length) break;
    // Whoever it suits best goes, as long as both lines get some of every trade.
    const job = jobOf(town, { at: lot, builds }), house = kept.some(post => post.lot === lot) && !builds;
    const fit = (p: Person) => suits(p, job) + (p.at === lot && p.builds === builds ? 0.3 : 0) - (house ? 0 : (count.get(`${p.id % 2}${job}`) ?? 0) * 0.9 - (count.get(`${1 - p.id % 2}${job}`) ?? 0) * 0.9);
    const best = loose.reduce((a, b) => (fit(b) > fit(a) ? b : a));
    loose.splice(loose.indexOf(best), 1); best.at = lot; best.builds = builds; best.step = 0; if (!house) tally(best);
  }
  for (const person of loose) { person.at = -1; person.builds = false; person.step = 0; }
}
const ringOf = (lot: number) => (lot === BELL ? 0 : LOTS[lot].ring);
/** In the opening everyone does what they know: they gather by hand, or see to the first roof, and fetch wood while there is none to build. */
function camp(town: Town) {
  const site = sites(town)[0];
  town.folk = town.folk.map(person => { const { love } = person, good = GOODS.find(g => g === love), builds = !good && !!site; return { ...person, at: good ? LAND[good] : site ? site.lot : LAND.wood, builds, step: 0 }; });
}

/* ---------- Plans ---------- */
/** The three plans on offer lean toward what the town is short of. */
function offer(town: Town, keep: Kind[]): Kind[] {
  // The first five want one thing: a roof.
  if (young(town)) return town.places.length ? [] : ['cottage'];
  const has = (kind: Kind) => levels(town, kind), all = town.folk.length, free = freeLots(town).length > 0, most = free ? 3 : 2;
  const open = wanted(town), busy = town.places.some(p => !p.done && isHouse(p.kind)), house = (kind: House) => (open.includes(kind) ? 2.1 - has(kind) * 9 - +busy * 0.8 - open.indexOf(kind) * 0.06 : -9);
  const gardens = has('garden'), room = has('cottage') * PLANS.cottage.beds! + 1 - all;
  const score: Record<Kind, number> = {
    cottage: 2.2 - room * 0.45, garden: 1.9 + all / 5 - gardens * 1.25 - Math.min(1, larder(town) * 0.2), woodlot: 2.3 - has('woodlot') * 1.1 + all / 14, yard: has('woodlot') ? 1.7 - has('yard') * 1.2 + all / 14 : -9,
    kitchen: gardens > 0 ? 1.8 - has('kitchen') * 1.2 - +!has('yard') : -9, chime: 1.6 - has('chime') * 0.8 + all / 30 - +!has('yard'), lanterns: 1.5 - has('lanterns') * 0.7 - +!has('yard'),
    smithy: 1.4 - has('smithy') * 9,
    ...Object.fromEntries((Object.keys(HOUSES) as House[]).map(kind => [kind, house(kind)])) as Record<House, number>,
    tower: town.bell < 3 && all >= TOWER_AT[town.bell] && !has('tower') ? 9 : -9,
  };
  // With the lots all taken there is less to choose, and the corner shows what comes next instead.
  for (const id of Object.keys(FINDS) as Find[]) if (FINDS[id].plan && !town.found.includes(id)) score[FINDS[id].plan!] = -9;
  const next = keep.filter(kind => lotsFor(town, kind).length && score[kind] > -9).slice(0, most);
  while (next.length < most) {
    const kinds = (Object.keys(score) as Kind[]).filter(kind => !next.includes(kind) && score[kind] > -5 && lotsFor(town, kind).length > 0);
    if (!kinds.length) break;
    next.push(kinds.map(kind => ({ kind, at: score[kind] + roll(town) * 0.7 })).sort((a, b) => b.at - a.at)[0].kind);
  }
  // A taller bell never waits for a gap in the hand.
  if (score.tower > 0 && !next.includes('tower')) { next.length = Math.min(next.length, most - 1); next.push('tower'); }
  return next;
}
/** A new kind of building goes straight onto the table, in place of the plan that has waited longest. */
export function offerAgain(town: Town, kind: Kind) { const keep = town.offer.filter(k => k !== kind && k !== 'tower').slice(-1), tower = town.offer.filter(k => k === 'tower'); if (lotsFor(town, kind).length) town.offer = offer(town, [kind, ...keep, ...tower]); }
export const canBegin = (town: Town, kind: Kind, lot: number) => sites(town).length < SITES && town.offer.includes(kind) && lotsFor(town, kind).includes(lot);
const HEARTHSIDE = 4;
/** Where the town itself would put it: work close to the bell, homes and lamps further out, help beside what it helps. */
export function bestLot(town: Town, kind: Kind): number {
  const lots = lotsFor(town, kind);
  // The first roof goes up close to the fire.
  if (!town.places.length && lots.includes(HEARTHSIDE)) return HEARTHSIDE;
  const free = lots.filter(lot => lot !== BELL && !placeAt(town, lot));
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
export const copy = (town: Town): Town => ({ ...town, store: { ...town.store }, folk: town.folk.map(p => ({ ...p })), places: town.places.map(p => ({ ...p })), offer: [...town.offer], found: [...town.found], road: [...town.road], paces: [...town.paces], today: { ...town.today, made: { ...town.today.made }, built: [...town.today.built] }, total: { ...town.total } });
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

/* ---------- A shift at work ---------- */
/** Everything a card can carry: work for the town, or a hand in a fight. */
export type Mark = Trade | Arm;
export const MARKS: Mark[] = [...TRADES, ...ARMS];
export type Tally = Record<Mark, number>;
export const none = (): Tally => ({ food: 0, wood: 0, stone: 0, build: 0, sword: 0, shield: 0, heart: 0, flame: 0 });
/** A shift the bell has rung for: who is on it, what the cards gave them to do, and how many steps are left to do it in. */
export interface Rung { no: number; crew: number[]; all: Tally; left: Tally; steps: number; /** How many steps it had to begin with. */ whole: number; cards: number; best: number }
const quiet = (kind: Ring['kind']): Ring => ({ kind, acts: [], opened: [], began: [], came: [], life: [] });
/** One step of a shift. Every token collected is accounted for by the last one: as goods in the store, or as building done. */
export function labour(old: Town, was: Rung): { town: Town; rung: Rung; ring: Ring } {
  const town = copy(old), rung = { ...was, left: { ...was.left }, steps: was.steps - 1 }, out = quiet(town.night ? 'dawn' : 'ring'), last = !rung.steps;
  if (town.night) { morning(town, out); out.forged = forge(town); out.came = town.folk.slice(old.folk.length).map(p => p.id); }
  if (was.steps === was.whole) { town.today.cards += rung.cards; town.total.cards += rung.cards; town.today.best = Math.max(town.today.best, rung.best); town.total.best = Math.max(town.total.best, rung.best); }
  const crew = rung.crew.map(id => town.folk[id]).filter(p => p && !p.away), busy = new Set<number>();
  /** How much of a trade is due by now, if it is to be spread over the whole shift. */
  const due = (trade: Trade) => rung.left[trade] - Math.floor(rung.all[trade] * rung.steps / rung.whole);
  for (const good of GOODS) {
    if (!rung.left[good]) continue;
    const those = crew.filter(p => tradeOf(town, p) === good), hands = those.length ? those : crew.slice(0, 2);
    // Whoever is at something else by now goes out and gathers it by hand, if that is still how it is done.
    const wild = !town.places.some(p => PLANS[p.kind].makes === good), at = (p: Person) => (wild ? LAND[good] : p.at);
    hands.forEach(p => busy.add(p.id));
    // They take turns to carry, and whoever is not carrying is at work.
    const carry = hands.filter((_, k) => last || (k + rung.steps) % 2 === 0);
    if (!carry.length || due(good) <= 0) { hands.forEach(p => out.acts.push({ who: p.id, deed: 'work', lot: at(p), good })); continue; }
    let much = due(good);
    rung.left[good] -= much;
    hands.forEach(p => {
      const k = carry.indexOf(p), n = k < 0 ? 0 : Math.floor(much / (carry.length - k));
      if (n <= 0) { out.acts.push({ who: p.id, deed: 'work', lot: at(p), good }); return; }
      much -= n;
      const fits = Math.min(n, Math.max(0, holds(town) - town.store[good]));
      town.store[good] += fits; town.today.made[good] += fits; town.total.made += fits; if (fits < n) out.full = true;
      out.acts.push({ who: p.id, deed: 'haul', lot: at(p), good, n });
    });
  }
  /* Building: this shift's share, and some of what was put by while there was nothing to build. */
  const own = Math.max(0, due('build'));
  rung.left.build -= own;
  if (sites(town).length) {
    const spare = Math.min(town.banked, Math.ceil(town.banked / Math.max(1, rung.steps))), some = crew.filter(p => p.builds || p.at < 0), hands = some.length ? some : crew.slice(0, 2);
    let much = own + spare;
    town.banked -= spare;
    hands.forEach(p => busy.add(p.id));
    for (let k = 0, idle = 0; much > 0 && hands.length && idle < hands.length; k++) {
      const person = hands[k % hands.length], act = one(town, person, out);
      if (act) { much--; idle = 0; if (k < hands.length * 2) out.acts.push(act); } else idle++;
    }
    town.banked += much;
  } else town.banked += own;
  for (const p of crew) if (!busy.has(p.id) && (p.id + rung.steps) % 4 === 0) out.acts.push({ who: p.id, deed: 'dance', lot: BELL });
  // A shift done is a shift learned from.
  if (last && rung.no >= 0) for (const p of crew) practise(town, p, tradeOf(town, p), out.life);
  if (ageOf(town) > ageOf(old)) out.grew = ageOf(town);
  if (out.opened.length || out.grew) town.offer = offer(town, town.offer);
  if (out.opened.length || out.full) assign(town);
  // Left to themselves, people pick a plan and get on with it.
  if (!sites(town).length && ++town.waited > PATIENCE * (young(town) ? 3 : 1) && town.offer.length) {
    const kind = town.offer[0], lot = bestLot(town, kind);
    if (lot >= 0) { start(town, kind, lot); out.began.push(lot); }
  }
  if (rung.no >= 0) town.minute = Math.round(DAWN + (DUSK - DAWN) * (rung.no % SHIFTS + 1 - rung.steps / rung.whole) / SHIFTS);
  if (last && rung.no >= 0 && rung.no % SHIFTS === SHIFTS - 1) supper(town, out);
  return { town, rung, ring: out };
}

/** One token of building: someone brings a load to a site, or puts in some work on it. */
function one(town: Town, person: Person, out: Ring): Act | null {
  const mine = placeAt(town, person.at), place = mine && !mine.done ? mine : sites(town)[0];
  if (!place) return null;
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
  founding(town);
  if (place.kind !== 'tower') return;
  // The tower becomes part of the bell, so the green is free for the next one.
  town.bell++; town.places = town.places.filter(p => p !== place);
  if (town.bell === 3) town.sung = town.day;
}
/** The last shift is done: everyone eats, and it is night until the next one is rung. */
function supper(town: Town, out: Ring) {
  town.night = true; out.kind = 'dusk';
  for (const person of town.folk) if (keeps(town, person)) practise(town, person, jobOf(town, person), out.life);
  befriend(town, out.life);
  const fed = Math.min(town.folk.length, Math.floor(town.store.food / SUPPER));
  town.store.food -= fed * SUPPER; town.today.ate = fed * SUPPER; town.today.short = town.folk.length - fed;
}
/** Travellers who heard the bell last night come up the road, if there are beds and enough to eat. */
export const comers = (town: Town) => (young(town) ? 0 : Math.max(0, Math.min(+(morale(town) >= GLAD) + COMERS[1 + (town.today.best >= 4 ? 1 : 0) + (town.today.best >= 9 ? 1 : 0) + (town.today.best >= 16 ? 1 : 0)], beds(town) - town.folk.length, town.today.short ? 0 : Math.max(1, Math.floor(town.store.food / SUPPER)))));
function morning(town: Town, out: Ring) {
  const come = comers(town), { short } = town.today;
  town.night = false; town.day++; town.minute = DAWN;
  town.folk.forEach((person, i) => { person.hungry = i >= town.folk.length - short; person.worn = false; });
  town.today = day(); town.today.came = come;
  for (let i = 0; i < come; i++) town.folk.push(someone(town, town.folk.length));
  dress(town, out.life);
  town.offer = offer(town, town.offer);
  assign(town, true);
}
/** The smithy dresses whoever goes out with the poorest gear, a step better each morning, as far as it can. */
function forge(town: Town): Prize | undefined {
  if (!stands(town, 'smithy').length) return;
  const cap = 1 + town.bell, who = home(town).filter(p => (p.level > 1 || p.xp > 0) && Math.min(p.gear.arm, p.gear.coat) < cap).sort((a, b) => a.gear.arm + a.gear.coat - b.gear.arm - b.gear.coat || b.level - a.level)[0];
  if (!who) return;
  const slot = who.gear.arm <= who.gear.coat ? 'arm' as const : 'coat' as const, tier = who.gear[slot] + 1, price = (6 + tier * 4) * 6;
  if (town.store.wood < price || town.store.stone < price) return;
  town.store.wood -= price; town.store.stone -= price; who.gear = { ...who.gear, [slot]: tier };
  return { who: who.id, slot, tier, charm: '' };
}
/** Someone new, whoever they are. Hero is a blade and Banks a shield; after that the callings take turns, more or less. */
export const someone = (town: Town, id: number): Person => ({ id, name: NAMES[id % NAMES.length], cat: id < 2 ? id === 1 : id < FEW ? noise(town.seed ^ 0x1a7, id) < 0.45 : roll(town) < 0.45, coat: id < 2 ? 0 : 1 + (id < FEW ? (id + Math.floor(noise(town.seed, 0x3f) * 6)) % (COATS - 1) : Math.floor(roll(town) * (COATS - 1))), at: -1, builds: false, step: 0, hungry: false, love: tasteOf(town.seed, id), sure: false, did: {}, wears: 0, pal: -1, calling: id < 4 ? CALLINGS[id] : CALLINGS[Math.floor(noise(town.seed ^ 0x2b5, id) * 4)], level: 1, xp: 0, gear: { arm: 0, coat: 0, charm: '' }, away: false, worn: false });

/** Whoever has a place in the corner beside the plans: the next few on the road. */
export const abroad = (town: Town): number[] => town.road.slice(0, Math.max(0, 3 - town.offer.length));
/** One of those on the road comes in to stay, with their supper under their arm. */
export function join(town: Town, who: number) {
  town.folk.push({ ...someone(town, who), id: town.folk.length });
  town.road = town.road.filter(n => n !== who); town.calls = Math.min(town.road.length, Math.max(0, town.calls - 1)); town.store.food += SUPPER;
  if (!young(town)) town.offer = offer(town, [...FIRST_PLANS]);
  founding(town);
  assign(town);
}
/** The opening is over once all five are here and have a roof. */
function founding(town: Town) { if (!town.begun && !young(town) && stands(town, 'cottage').length) town.begun = town.day; }

/** Where every game starts: Hero, a fire and a bell on a post. */
export function newTown(seed: number): Town {
  const town: Town = { seed, rolls: 0, day: 1, minute: DAWN, night: false, store: { food: SUPPER, wood: 0, stone: 0 }, folk: [], places: [], bell: 1, offer: [], waited: 0, found: [], banked: 0, today: day(), total: { cards: 0, best: 0, made: 0 }, sung: 0, road: [...ROAD_FOLK], calls: 0, paces: [], begun: 0, trips: 0, cleared: {}, relics: [] };
  town.folk.push(someone(town, 0));
  town.offer = offer(town, []);
  assign(town);
  return town;
}
/** The same town once its opening is over: five people and their first roof. */
export function founded(seed: number): Town {
  const town = newTown(seed), { wood, stone, work } = PLANS.cottage, need = { wood, stone, work };
  for (const who of ROAD_FOLK) join(town, who);
  town.places.push({ lot: HEARTHSIDE, kind: 'cottage', level: 1, ...need, need, done: true });
  founding(town); assign(town);
  return town;
}
export const goodsIn = (town: Town) => GOODS.reduce((n, good) => n + town.store[good], 0);
