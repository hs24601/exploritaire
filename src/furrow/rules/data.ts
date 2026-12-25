// Every number and place on the farm. Tune here, then run tools/furrow-sim.ts.
import type { Rank } from '../../hollow/rules/table';

export type Tile = [x: number, y: number];
/** What the streak is worth: plain, silver, gold, prism. Every job reads it. */
export type Power = 1 | 2 | 3 | 4;

export const STREAK_STEPS = [4, 9, 16] as const;
export const powerOf = (run: number): Power => (1 + STREAK_STEPS.filter(step => run >= step).length) as Power;
export const POWER_NAMES = ['', 'Plain', 'Silver', 'Gold', 'Prism'] as const;

/* ---------- The table ---------- */
/** How often a dealt card follows the one in front of it, alone and once a second foundation joins. */
export const GRAIN = [0.46, 0.36] as const;

/* ---------- The day ---------- */
export const WAKE = 6 * 60;
export const BEDTIME = 22 * 60;
export const PASS_OUT = 26 * 60;
export const DAWN = 30 * 60;
/** Minutes a card, a new foundation card, and a new card with no energy left take. */
export const CARD_TIME = 10;
export const DRAW_TIME = 30;
export const WEARY_TIME = 60;
export const ENERGY = 8;
export const REST_PER = 5;
export const REST_MAX = 4;
export const FIRE_ENERGY = 2;
export const FAINT_FEE = 0.1;

/* ---------- What a card does at each power ---------- */
export const STRIDE = [0, 3, 4, 5, 7] as const;
export const REACH = 2;
/** Plots hoed, sown or watered by one card. */
export const SPREAD = [0, 1, 2, 3, 5] as const;
export const PACKETS = [0, 2, 3, 5, 8] as const;
export const STAR_WORTH = [0, 1, 1.4, 2, 3] as const;
/** A good streak at the stall talks the price up. */
export const HAGGLE = [0, 1, 1.1, 1.2, 1.35] as const;

/* ---------- Goods and crops ---------- */
export const GOODS = ['turnip', 'berry', 'pumpkin', 'starbloom', 'egg', 'flower', 'gem', 'minnow', 'perch', 'moonfish'] as const;
export type Good = typeof GOODS[number];
export const PRICE: Record<Good, number> = { turnip: 15, berry: 11, pumpkin: 55, starbloom: 105, egg: 16, flower: 8, gem: 40, minnow: 8, perch: 18, moonfish: 50 };
export const GOOD_NAMES: Record<Good, string> = { turnip: 'Turnip', berry: 'Berries', pumpkin: 'Pumpkin', starbloom: 'Starbloom', egg: 'Egg', flower: 'Wildflower', gem: 'Geode', minnow: 'Minnow', perch: 'Perch', moonfish: 'Moonfish' };

export const CROPS = ['turnip', 'berry', 'pumpkin', 'starbloom'] as const;
export type Crop = typeof CROPS[number];
/** nights: watered nights until ripe. again: nights until the next picking, for crops that keep giving. */
export const CROP: Record<Crop, { nights: number; again?: number; seed: number; from: number }> = {
  turnip: { nights: 3, seed: 7, from: 1 },
  berry: { nights: 4, again: 2, seed: 24, from: 3 },
  pumpkin: { nights: 6, seed: 34, from: 4 },
  starbloom: { nights: 5, seed: 70, from: 7 },
};

export const FISH = [
  { good: 'minnow', fight: 2, past: 0 },
  { good: 'perch', fight: 4, past: 0.5 },
  { good: 'moonfish', fight: 6, past: 0.92 },
] as const satisfies readonly { good: Good; fight: number; past: number }[];
/** How much a better cast, and rain, tilt the pond toward bigger fish. */
export const CAST_LUCK = 0.13;
export const RAIN_LUCK = 0.12;
/** Bites in the pond each day; rain brings two more. */
export const BITES = 4;

/* ---------- The map: 34 x 13 tiles ---------- */
export const WIDE = 34;
export const TALL = 13;
export const HOME: Tile = [11, 4];
export const STALL: Tile = [21, 4];
export const PLOTS: Tile[] = [6, 7, 8].flatMap(y => Array.from({ length: 8 }, (_, i): Tile => [8 + i, y]));
export const TREES: Tile[] = [[4, 5], [2, 6], [5, 7], [3, 8], [1, 9], [5, 9], [2, 10], [4, 11], [6, 11], [1, 12]];
export const TREE_HP = 4;
export const TREE_BACK = 3;
export const ROCKS: Tile[] = [[25, 2], [27, 1], [29, 2], [31, 1], [26, 3], [30, 3], [32, 3], [28, 3]];
export const ROCK_HP = 3;
export const ROCK_BACK = 3;
export const POND = { x: 27.5, y: 9.2, rx: 4.6, ry: 2.5 };
export const inPond = (x: number, y: number, grow = 0) => ((x - POND.x) / (POND.rx + grow)) ** 2 + ((y - POND.y) / (POND.ry + grow)) ** 2 < 1;
/** Where to stand to fish, and which way the line goes. */
export const BANKS: { at: Tile; float: Tile }[] = [{ at: [22, 9], float: [24.6, 9.2] }, { at: [25, 6], float: [26.2, 8] }, { at: [30, 6], float: [29, 8] }];

export type ProjectId = 'burrow' | 'well' | 'campfire' | 'coop' | 'lanterns' | 'arch';
export interface Project { id: ProjectId; name: string; wood: number; stone: number; coins: number; work: number; spot: Tile; at: Tile; done: string }
/** In the order the farmer wants them. */
export const PROJECTS: Project[] = [
  { id: 'burrow', name: 'Burrow', wood: 42, stone: 0, coins: 0, work: 12, spot: [16, 2.6], at: [16, 4], done: 'Banks moves in' },
  { id: 'well', name: 'Well', wood: 24, stone: 40, coins: 60, work: 12, spot: [17, 7], at: [17, 8], done: 'The well waters eight plots each morning' },
  { id: 'campfire', name: 'Campfire', wood: 40, stone: 30, coins: 300, work: 12, spot: [7, 3], at: [7, 4], done: 'Supper gives more energy each day' },
  { id: 'coop', name: 'Coop', wood: 70, stone: 20, coins: 800, work: 18, spot: [19.5, 7.5], at: [19, 9], done: 'Three hens move in' },
  { id: 'lanterns', name: 'Lanterns', wood: 40, stone: 60, coins: 1500, work: 18, spot: [24, 4.8], at: [23, 4], done: 'Lit paths make every step longer' },
  { id: 'arch', name: 'Fair arch', wood: 80, stone: 60, coins: 2500, work: 24, spot: [12, 11.2], at: [12, 12], done: 'The spring fair is tonight' },
];
export const WELL_PLOTS = 8;
export const HENS = 3;
export const COOP_AT: Tile = [19, 10];
export const FAIR_CARDS = 5;
export const RIBBONS = ['', 'Green', 'Silver', 'Gold', 'Prism'] as const;
/** Fair points needed for each ribbon. Each of the five cards is worth its own power plus the usual quality of the good shown. */
export const RIBBON_AT = [0, 0, 18, 23, 29] as const;

export type FolkId = 'mochi' | 'dem' | 'riv';
export const FOLK: Record<FolkId, { name: string; spot: Tile; at: Tile }> = {
  mochi: { name: 'Mochi', spot: [22.6, 3.3], at: [22, 4] },
  dem: { name: 'Dem', spot: [6.4, 5.6], at: [7, 5] },
  riv: { name: 'Riv', spot: [23.4, 7.2], at: [23, 6] },
};
export const FOLK_IDS = Object.keys(FOLK) as FolkId[];
export const HEARTS = 10;

const blockedTiles = new Uint8Array(WIDE * TALL);
const block = (x: number, y: number) => { blockedTiles[y * WIDE + x] = 1; };
for (let y = 0; y < 4; y++) for (let x = 8; x <= 14; x++) block(x, y);
for (let x = 0; x < WIDE; x++) block(x, 0);
for (let y = 0; y < TALL; y++) for (let x = 0; x < WIDE; x++) if (inPond(x, y)) block(x, y);
[[20, 2], [21, 2], [22, 2], [20, 3], [21, 3], [16, 2], [15, 2], [16, 3], [15, 3], [17, 7], [7, 3], [19, 7], [20, 7], [19, 8], [20, 8], [24, 5]].forEach(([x, y]) => block(x, y));
FOLK_IDS.forEach(id => block(Math.round(FOLK[id].spot[0]), Math.round(FOLK[id].spot[1])));
[...TREES, ...ROCKS].forEach(([x, y]) => block(x, y));
export const isBlocked = (x: number, y: number) => x < 0 || y < 0 || x >= WIDE || y >= TALL || blockedTiles[y * WIDE + x] === 1;

const RANKS = ['★', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const rankLabel = (rank: Rank) => RANKS[rank];
