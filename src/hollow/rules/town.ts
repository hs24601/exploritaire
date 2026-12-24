// The sun loop: land, crops, buildings, guests and dawn. Pure functions.
import { noise, stockRank, type Rank } from './table';
import {
  BUILDINGS, COMBOS, CROPS, CROP_IDS, FOOD_PER_KIN, GOODS, KIN, KIN_IDS, LIGHT_COST, LOTS, MAX_RICH, SEAM_DEPTH, SEAM_REST,
  SITES, SITE_IDS, TREE_BONUS, TREE_HP, TREE_REST, maxStamina, neighbours,
  type BuildingId, type Cost, type CropId, type Good, type Goods, type KinId, type Light, type SiteId, type Tag,
} from './data';

export interface Plot { crop: CropId | null; grown: number; wet: boolean; /** Extra units from tending. */ rich: number; /** Ripe units still on the plant. */ left: number }
export interface Tree { hp: number; rest: number }
export interface Seam { left: number; rest: number }
export interface KinState { id: KinId; stamina: number; rank: Rank; xp: number; worked: boolean; hungry: boolean; sore: boolean }
export interface Guest { id: KinId; hearts: number; gifted: boolean }

export interface Town {
  day: number;
  rain: boolean;
  light: Light;
  goods: Goods;
  seeds: number;
  plots: Plot[];
  trees: Tree[];
  seams: Seam[];
  land: Record<SiteId, Rank>;
  lots: (BuildingId | null)[];
  kin: KinState[];
  guests: Guest[];
  /** Kin freed from the Underroot, on their way to the gate. */
  freed: KinId[];
  heartwood: boolean;
  won: boolean;
}

export interface DawnReport {
  day: number; rain: boolean; ate: number; hungry: KinId[]; ripe: number; thirsty: number;
  tips: Cost; arrived: KinId[]; warmed: KinId[]; sore: KinId[];
}

export const emptyGoods = (): Goods => Object.fromEntries(GOODS.map(good => [good, 0])) as Goods;
export const bare = (rich = 0): Plot => ({ crop: null, grown: 0, wet: false, rich, left: 0 });
const growing = (crop: CropId, grown = 0): Plot => ripen({ crop, grown, wet: false, rich: 0, left: 0 });

function ripen(plot: Plot): Plot {
  if (!plot.crop || plot.left || plot.grown < CROPS[plot.crop].nights) return plot;
  return { ...plot, wet: false, left: CROPS[plot.crop].yield + plot.rich };
}
export const isRipe = (plot: Plot) => plot.left > 0;

const newKin = (id: KinId, seed: number): KinState =>
  ({ id, stamina: KIN[id].stamina, rank: stockRank(seed, 400 + KIN_IDS.indexOf(id)), xp: 0, worked: false, hungry: false, sore: false });

export function newTown(seed: number): Town {
  return {
    day: 1, rain: false, light: 1,
    goods: { ...emptyGoods(), turnip: 3, wood: 6 }, seeds: 0,
    plots: [growing('turnip', 1), growing('turnip', 1), growing('berry', 1), growing('berry', 1), growing('turnip', 1), bare(), bare()],
    trees: Array.from({ length: 7 }, () => ({ hp: TREE_HP, rest: 0 })),
    seams: Array.from({ length: 7 }, () => ({ left: SEAM_DEPTH, rest: 0 })),
    land: Object.fromEntries(SITE_IDS.map((id, i) => [id, stockRank(seed, 500 + i)])) as Record<SiteId, Rank>,
    lots: LOTS.map(() => null),
    kin: [newKin('hero', seed), newKin('mochi', seed)],
    guests: [], freed: [], heartwood: false, won: false,
  };
}

// ---------- Goods and buildings ----------

export const afford = (goods: Goods, cost: Cost) => (Object.keys(cost) as Good[]).every(good => goods[good] >= (cost[good] ?? 0));
export function addGoods(goods: Goods, change: Cost, sign: 1 | -1 = 1): Goods {
  const next = { ...goods };
  for (const good of Object.keys(change) as Good[]) next[good] = Math.max(0, next[good] + sign * (change[good] ?? 0));
  return next;
}
export const built = (town: Town, id: BuildingId) => town.lots.includes(id);
export const beds = (town: Town) => 2 + town.lots.reduce((n, id) => n + (id ? BUILDINGS[id].beds ?? 0 : 0), 0);
export const freeBeds = (town: Town) => beds(town) - town.kin.length;
export const tags = (town: Town): Tag[] => town.lots.flatMap(id => (id && BUILDINGS[id].tag ? [BUILDINGS[id].tag!] : []));

export function combos(lots: (BuildingId | null)[]): { name: string; at: [number, number]; appeal: number }[] {
  return COMBOS.flatMap(({ name, pair, appeal }) => {
    for (let a = 0; a < lots.length; a++) for (let b = 0; b < lots.length; b++)
      if (lots[a] === pair[0] && lots[b] === pair[1] && neighbours(a, b)) return [{ name, at: [a, b] as [number, number], appeal }];
    return [];
  });
}
export const appeal = (town: Town) => town.lots.reduce((n, id) => n + (id ? BUILDINGS[id].appeal : 0), 0)
  + combos(town.lots).reduce((n, combo) => n + combo.appeal, 0);

/** Why this can't be built here, or null when it can. One of each facility; homes can repeat. */
export function buildBlocker(town: Town, id: BuildingId, lot?: number): string | null {
  const def = BUILDINGS[id];
  if (def.light > town.light) return `Needs light ${def.light}`;
  if (!def.beds && built(town, id)) return 'Already built';
  if (!afford(town.goods, def.cost)) return 'Not enough yet';
  if (lot === undefined) return null;
  if (!LOTS[lot] || LOTS[lot].light > town.light) return 'Still in the dark';
  return town.lots[lot] ? 'Taken' : null;
}
export function build(town: Town, id: BuildingId, lot: number): Town {
  if (buildBlocker(town, id, lot)) return town;
  return { ...town, goods: addGoods(town.goods, BUILDINGS[id].cost, -1), lots: town.lots.map((b, i) => (i === lot ? id : b)) };
}
/** Half back, as in the village. A home someone sleeps in stays up. */
export function clear(town: Town, lot: number): Town {
  const id = town.lots[lot];
  if (!id || (BUILDINGS[id].beds ?? 0) > freeBeds(town)) return town;
  const refund = Object.fromEntries(Object.entries(BUILDINGS[id].cost).map(([good, n]) => [good, Math.floor(n / 2)])) as Cost;
  return { ...town, goods: addGoods(town.goods, refund), lots: town.lots.map((b, i) => (i === lot ? null : b)) };
}

// ---------- The Haven tree ----------

export const nextLight = (town: Town): number | null => (town.light === 3 ? null : LIGHT_COST[town.light]);
/** Feeding the tree pushes the dark back: more land, more kin at a table, deeper floors. */
export function feedTree(town: Town): Town {
  if (town.light === 3) return town.heartwood && !town.won ? { ...town, won: true } : town;
  const cost = LIGHT_COST[town.light];
  return town.goods.ember >= cost ? { ...town, goods: addGoods(town.goods, { ember: cost }, -1), light: (town.light + 1) as Light } : town;
}

// ---------- Jobs: what a receipt does to the place behind its column ----------

export interface Job { town: Town; gain: Cost; note: string }
export const siteOpen = (town: Town, site: SiteId) => SITES[site].light <= town.light;

function setAt<T>(list: T[], at: number, value: T): T[] { return list.map((item, i) => (i === at ? value : item)); }

/** One job at one place. Work that has nothing left to do returns no gain, but the run goes on. */
export function workPlace(town: Town, site: SiteId, at: number, crew: KinId[]): Job {
  if (site === 'field') return workPlot(town, at, crew);
  if (site === 'grove') {
    const tree = town.trees[at];
    if (tree.hp <= 0) return { town, gain: {}, note: '' };
    const felled = tree.hp === 1;
    const wood = 1 + (felled ? TREE_BONUS + (crew.includes('banks') ? 2 : 0) + (built(town, 'woodshed') ? 2 : 0) : 0);
    return { town: { ...town, trees: setAt(town.trees, at, { hp: tree.hp - 1, rest: felled ? TREE_REST : 0 }) }, gain: { wood }, note: felled ? 'Timber!' : '' };
  }
  const seam = town.seams[at];
  if (seam.left <= 0) return { town, gain: {}, note: '' };
  const cleared = seam.left === 1;
  // Two seams a deal glint: the last stone hides an ember.
  const glint = cleared && noise(at * 31 + 7, town.day) < 0.3;
  return {
    town: { ...town, seams: setAt(town.seams, at, { left: seam.left - 1, rest: cleared ? SEAM_REST : 0 }) },
    gain: { stone: 1 + (cleared && crew.includes('dem') ? 2 : 0), ...(glint ? { ember: 1 } : {}) },
    note: glint ? 'A glint!' : cleared ? 'Cleared' : '',
  };
}

function workPlot(town: Town, at: number, crew: KinId[]): Job {
  const plot = town.plots[at];
  const put = (next: Plot): Town => ({ ...town, plots: setAt(town.plots, at, next) });
  if (plot.crop && isRipe(plot)) {
    const last = plot.left === 1;
    return { town: put(last ? bare() : { ...plot, left: plot.left - 1 }), gain: { [plot.crop]: 1 + (last && crew.includes('mochi') ? 1 : 0) }, note: last ? 'Picked clean' : '' };
  }
  if (plot.crop && !plot.wet) {
    let next = put({ ...plot, wet: true });
    const beside = next.plots[at + 1];
    if (crew.includes('riv') && beside?.crop && !beside.wet && !isRipe(beside)) next = { ...next, plots: setAt(next.plots, at + 1, { ...beside, wet: true }) };
    return { town: next, gain: {}, note: 'Watered' };
  }
  return plot.rich < MAX_RICH ? { town: put({ ...plot, rich: plot.rich + 1 }), gain: {}, note: plot.crop ? 'Tended' : 'Dug over' } : { town, gain: {}, note: '' };
}

/** How much a job here is worth right now; used by the auto player, never shown. */
export function placeValue(town: Town, site: SiteId, at: number): number {
  if (site === 'grove') return town.trees[at].hp > 0 ? 2 + (TREE_HP - town.trees[at].hp) : 0;
  if (site === 'quarry') return town.seams[at].left > 0 ? 2 + (SEAM_DEPTH - town.seams[at].left) * 0.5 : 0;
  const plot = town.plots[at];
  if (isRipe(plot)) return 3;
  if (plot.crop && !plot.wet) return 4;
  return plot.rich < MAX_RICH ? 1 : 0;
}

export function sowBlocker(town: Town, crop: CropId, at?: number): string | null {
  const def = CROPS[crop];
  if (def.light > town.light) return `Needs light ${def.light}`;
  if (def.seeded && town.seeds < 1) return 'No seeds';
  return at !== undefined && town.plots[at]?.crop ? 'Planted' : null;
}
export function sow(town: Town, crop: CropId, at: number): Town {
  if (!town.plots[at] || sowBlocker(town, crop, at)) return town;
  return { ...town, seeds: town.seeds - (CROPS[crop].seeded ? 1 : 0), plots: setAt(town.plots, at, { crop, grown: 0, wet: town.rain, rich: town.plots[at].rich, left: 0 }) };
}

// ---------- Guests ----------

export const heartsNeeded = (id: KinId) => KIN[id].hearts;
export const isReady = (guest: Guest) => guest.hearts >= heartsNeeded(guest.id);
export function warm(town: Town, id: KinId, by: number): Town {
  return { ...town, guests: town.guests.map(g => (g.id === id ? { ...g, hearts: Math.min(heartsNeeded(id), g.hearts + by) } : g)) };
}
export const giftHearts = (id: KinId, crop: CropId) => (KIN[id].loves === crop ? 2 : 1);
export function gift(town: Town, id: KinId, crop: CropId): Town {
  const guest = town.guests.find(g => g.id === id);
  if (!guest || guest.gifted || isReady(guest) || town.goods[crop] < 1) return town;
  const given = { ...town, goods: addGoods(town.goods, { [crop]: 1 }, -1), guests: town.guests.map(g => (g.id === id ? { ...g, gifted: true } : g)) };
  return warm(given, id, giftHearts(id, crop));
}
export function welcome(town: Town, id: KinId, seed: number): Town {
  const guest = town.guests.find(g => g.id === id);
  if (!guest || !isReady(guest) || freeBeds(town) < 1) return town;
  return { ...town, guests: town.guests.filter(g => g.id !== id), kin: [...town.kin, newKin(id, seed)] };
}

// ---------- Night and dawn ----------

/** Everyone eats from the fullest basket; what they eat is their next day's stamina. */
function supper(goods: Goods, mouths: number): { goods: Goods; fed: number; ate: number } {
  let next = goods, fed = 0, ate = 0;
  for (; fed < mouths; fed++) {
    let need = FOOD_PER_KIN;
    const plate = { ...next };
    while (need > 0) {
      const crop = CROP_IDS.filter(id => CROPS[id].food && plate[id] > 0).sort((a, b) => plate[b] - plate[a])[0];
      if (!crop) return { goods: next, fed, ate };
      plate[crop]--; ate++;
      need -= CROPS[crop].food;
    }
    next = plate;
  }
  return { goods: next, fed, ate };
}

export function dawn(town: Town, seed: number, fallen: KinId[] = []): { town: Town; report: DawnReport } {
  const day = town.day + 1;
  const rain = day > 2 && noise(seed + 17, day) < 0.28;
  const meal = supper(town.goods, town.kin.length);
  const kin = town.kin.map((k, i): KinState => {
    const hungry = i >= meal.fed, sore = fallen.includes(k.id);
    const full = maxStamina(k.id, k.xp);
    return { ...k, worked: false, hungry, sore, stamina: hungry || sore ? Math.ceil(full / 2) : full };
  });
  let plots = town.plots.map(plot => (plot.crop && !isRipe(plot) ? ripen({ ...plot, grown: plot.grown + (plot.wet ? 1 : 0), wet: false }) : plot));
  const drink = rain ? 7 : built(town, 'well') ? 3 : 0;
  let poured = 0;
  plots = plots.map(plot => (plot.crop && !isRipe(plot) && poured < drink ? (poured++, { ...plot, wet: true }) : plot));
  const score = appeal(town);
  const tips: Cost = { wood: Math.floor(score / 2) + (built(town, 'stall') ? 2 : 0), ...(town.light > 1 ? { stone: Math.floor(score / 3) } : {}) };
  const liked = tags(town);
  const warmed: KinId[] = [];
  const guests = town.guests.map(g => {
    const by = (liked.includes(KIN[g.id].likes) ? 1 : 0) + (built(town, 'bench') ? 1 : 0);
    if (by && !isReady(g)) warmed.push(g.id);
    return { ...g, gifted: false, hearts: Math.min(heartsNeeded(g.id), g.hearts + by) };
  });
  const known = new Set<KinId>([...town.kin.map(k => k.id), ...guests.map(g => g.id)]);
  const arrived: KinId[] = town.freed.filter(id => !known.has(id));
  const wanderer = KIN_IDS.find(id => !known.has(id) && !arrived.includes(id) && KIN[id].appeal !== null && KIN[id].light <= town.light && score >= KIN[id].appeal!);
  if (wanderer && guests.length + arrived.length < 2) arrived.push(wanderer);
  const next: Town = {
    ...town, day, rain, kin, plots, freed: [],
    goods: addGoods(meal.goods, tips),
    trees: town.trees.map(t => (t.hp > 0 ? t : t.rest > 1 ? { hp: 0, rest: t.rest - 1 } : { hp: TREE_HP, rest: 0 })),
    seams: town.seams.map(s => (s.left > 0 ? s : s.rest > 1 ? { left: 0, rest: s.rest - 1 } : { left: SEAM_DEPTH, rest: 0 })),
    guests: [...guests, ...arrived.map(id => ({ id, hearts: town.freed.includes(id) ? 2 : 0, gifted: false }))],
  };
  return { town: next, report: { day, rain, ate: meal.ate, hungry: kin.filter(k => k.hungry).map(k => k.id), ripe: plots.filter(isRipe).length,
    thirsty: plots.filter(p => p.crop && !isRipe(p) && !p.wet).length, tips, arrived, warmed, sore: fallen } };
}
