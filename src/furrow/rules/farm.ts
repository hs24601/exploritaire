// The farm itself: what is where, what is growing, what time it is. No cards in here and no choices.
import { noise } from '../../hollow/rules/table';
import {
  BANKS, BITES, COOP_AT, CROP, CROPS, DAWN, ENERGY, FIRE_ENERGY, FOLK_IDS, GOODS, HENS, HOME, PLOTS, PRICE, PROJECTS, REST_MAX, REST_PER, ROCKS, ROCK_BACK, ROCK_HP, STAR_WORTH, TALL, TREES, TREE_BACK, TREE_HP, WAKE, WELL_PLOTS, WIDE, isBlocked,
  type Crop, type FolkId, type Good, type Power, type Project, type ProjectId, type Tile,
} from './data';

export interface Plot { tilled: boolean; crop: Crop | null; age: number; wet: boolean }
export interface Stand { hp: number; back: number }
export interface Line { fish: number; fight: number; slack: number }
export type Job = 'pick' | 'water' | 'sow' | 'hoe' | 'eggs' | 'find' | 'sell' | 'buy' | 'build' | 'chop' | 'mine' | 'fish' | 'chat' | 'show' | 'sleep';
/** ref: which tree, rock, fishing spot or neighbour. */
export interface Task { job: Job; ref: number; done?: boolean }
/** How many of a good were brought in at each quality. */
export type Stars = [number, number, number, number];
export type Bag = Partial<Record<Good, Stars>>;
export interface Tally { cards: number; draws: number; best: number; coins: number; goods: Bag }
type NightJob = ['plot' | 'tree' | 'rock' | 'eggs' | 'find', number];

export interface Farm {
  seed: number; rolls: number;
  day: number; minute: number; rain: boolean;
  /** Where the farmer stands, and where Banks stands once he has moved in. */
  at: Tile; mate: Tile | null;
  /** Hours of sleep still to come; 0 while awake. */
  asleep: number; rest: number; night: NightJob[]; fainted: boolean;
  energy: number; full: number;
  coins: number; wood: number; stone: number;
  seeds: Record<Crop, number>; bag: Bag;
  plots: Plot[]; trees: Stand[]; rocks: Stand[]; finds: Tile[];
  built: ProjectId[];
  /** Work left on the project being built, or null before its materials are spent. */
  site: number | null;
  eggs: number; bites: number; line: Line | null;
  folk: Record<FolkId, { hearts: number; met: boolean }>;
  task: Task;
  fair: { left: number; points: number } | null; ribbon: number; fairDay: number;
  today: Tally; total: Tally;
}

export const newTally = (): Tally => ({ cards: 0, draws: 0, best: 0, coins: 0, goods: {} });

export function newFarm(seed: number): Farm {
  return {
    seed, rolls: 0, day: 1, minute: WAKE, rain: false, at: HOME, mate: null, asleep: 0, rest: 0, night: [], fainted: false, energy: ENERGY, full: ENERGY,
    coins: 10, wood: 0, stone: 0, seeds: { turnip: 8, berry: 0, pumpkin: 0, starbloom: 0 }, bag: {},
    plots: PLOTS.map(() => ({ tilled: false, crop: null, age: 0, wet: false })),
    trees: TREES.map(() => ({ hp: TREE_HP, back: 0 })), rocks: ROCKS.map(() => ({ hp: ROCK_HP, back: 0 })),
    finds: [[14, 10], [19, 5]], built: [], site: null, eggs: 0, bites: BITES, line: null,
    folk: { mochi: { hearts: 0, met: false }, dem: { hearts: 0, met: false }, riv: { hearts: 0, met: false } },
    task: { job: 'hoe', ref: 0 }, fair: null, ribbon: 0, fairDay: 0, today: newTally(), total: newTally(),
  };
}

export const has = (farm: Farm, id: ProjectId) => farm.built.includes(id);
export const roll = (farm: Farm) => noise(farm.seed ^ 0x3f0a, farm.rolls++);
export const isRipe = (plot: Plot) => !!plot.crop && plot.age >= CROP[plot.crop].nights;
export const project = (farm: Farm): Project | undefined => PROJECTS.find(p => !has(farm, p.id));
export const affords = (farm: Farm, p: Project) => farm.wood >= p.wood && farm.stone >= p.stone && farm.coins >= p.coins;
export const stackWorth = (good: Good, stars: Stars) => stars.reduce((n, count, i) => n + count * PRICE[good] * STAR_WORTH[i + 1], 0);
export const bagWorth = (bag: Bag) => GOODS.reduce((n, good) => n + (bag[good] ? stackWorth(good, bag[good]) : 0), 0);
export const bagKinds = (bag: Bag) => GOODS.filter(good => bag[good]?.some(Boolean));

export function gain(farm: Farm, good: Good, power: Power, n = 1) {
  for (const bag of [farm.bag, farm.today.goods, farm.total.goods]) {
    const stars = bag[good] ??= [0, 0, 0, 0];
    stars[power - 1] += n;
  }
}

/* ---------- Getting about ---------- */
const NEAR: Tile[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
/** Steps from a tile to every other one it can walk to; -1 where it can't. */
const maps: (Int16Array | undefined)[] = [];
export function steps(from: Tile): Int16Array {
  // The ground never changes, so each tile's map is worked out once.
  const known = maps[from[1] * WIDE + from[0]];
  if (known) return known;
  const far = maps[from[1] * WIDE + from[0]] = new Int16Array(WIDE * TALL).fill(-1);
  const queue: Tile[] = [from];
  far[from[1] * WIDE + from[0]] = 0;
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i], d = far[y * WIDE + x];
    for (const [dx, dy] of NEAR) {
      const nx = x + dx, ny = y + dy;
      if (isBlocked(nx, ny) || far[ny * WIDE + nx] >= 0) continue;
      // No squeezing diagonally between two blocked tiles.
      if (dx && dy && (isBlocked(x + dx, y) || isBlocked(x, y + dy))) continue;
      far[ny * WIDE + nx] = d + 1;
      queue.push([nx, ny]);
    }
  }
  return far;
}
export const far = (map: Int16Array, [x, y]: Tile) => map[y * WIDE + x];

/** The tiles to walk through, ending on the target. Straight stretches come before corners. */
export function route(from: Tile, to: Tile): Tile[] {
  const back = steps(to), path: Tile[] = [];
  let [x, y] = from;
  if (far(back, from) < 0) return [];
  while (x !== to[0] || y !== to[1]) {
    const d = back[y * WIDE + x];
    const open = NEAR.filter(([dx, dy]) => !isBlocked(x + dx, y + dy) && back[(y + dy) * WIDE + x + dx] === d - 1 && !(dx && dy && (isBlocked(x + dx, y) || isBlocked(x, y + dy))));
    const last = path.length > 1 ? [path[path.length - 1][0] - path[path.length - 2][0], path[path.length - 1][1] - path[path.length - 2][1]] : null;
    const [dx, dy] = open.find(([a, b]) => last && a === last[0] && b === last[1]) ?? open[0];
    x += dx; y += dy;
    path.push([x, y]);
  }
  return path;
}
/** The nearest open tile beside something you can't stand on. */
export function beside([x, y]: Tile, map: Int16Array): Tile | null {
  let best: Tile | null = null;
  for (const [dx, dy] of NEAR) {
    const tile: Tile = [x + dx, y + dy];
    if (isBlocked(...tile) || far(map, tile) < 0) continue;
    if (!best || far(map, tile) < far(map, best)) best = tile;
  }
  return best;
}
export const gap = (a: Tile, b: Tile) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

/* ---------- Night and morning ---------- */
export function fallAsleep(farm: Farm) {
  farm.asleep = Math.max(4, Math.min(8, Math.round((DAWN - farm.minute) / 60)));
  farm.rest = 0;
  farm.at = HOME;
  farm.mate &&= [HOME[0] + 1, HOME[1]];
  farm.line = null;
  farm.task = { job: 'sleep', ref: 0 };
  farm.night = [
    ...farm.plots.flatMap((plot, i): NightJob[] => (plot.crop && plot.wet && !isRipe(plot) ? [['plot', i]] : [])),
    ...farm.trees.flatMap((tree, i): NightJob[] => (tree.hp <= 0 ? [['tree', i]] : [])),
    ...farm.rocks.flatMap((rock, i): NightJob[] => (rock.hp <= 0 ? [['rock', i]] : [])),
    ...(has(farm, 'coop') ? [['eggs', HENS]] satisfies NightJob[] : []),
    ...(farm.finds.length < 4 ? [['find', 0], ['find', 1]] satisfies NightJob[] : []),
  ];
}

function overnight(farm: Farm, [what, i]: NightJob) {
  if (what === 'plot') farm.plots[i].age++;
  else if (what === 'eggs') farm.eggs = Math.min(6, farm.eggs + i);
  else if (what === 'find') {
    for (let tries = 0; tries < 12; tries++) {
      const tile: Tile = [Math.floor(roll(farm) * WIDE), 4 + Math.floor(roll(farm) * (TALL - 4))];
      const taken = isBlocked(...tile) || [...PLOTS, ...farm.finds, COOP_AT, HOME, ...BANKS.map(b => b.at), ...PROJECTS.map(p => p.at)].some(t => gap(t, tile) < 1);
      if (!taken) { farm.finds.push(tile); return; }
    }
  } else {
    const [list, hp, wait] = what === 'tree' ? [farm.trees, TREE_HP, TREE_BACK] as const : [farm.rocks, ROCK_HP, ROCK_BACK] as const;
    if (++list[i].back >= wait) list[i] = { hp, back: 0 };
  }
}

/** An hour in the dark. The farm grows a little with each one. */
export function sleepHour(farm: Farm, power: Power | 0) {
  farm.rest += power;
  farm.minute = DAWN - (farm.asleep - 1) * 60;
  const share = Math.ceil(farm.night.length / farm.asleep);
  for (const job of farm.night.splice(0, share)) overnight(farm, job);
  if (--farm.asleep <= 0) wake(farm);
}

function wake(farm: Farm) {
  farm.day++;
  farm.minute = WAKE;
  farm.rain = farm.day > 2 && roll(farm) < 0.2;
  farm.bites = BITES + (farm.rain ? 2 : 0);
  farm.plots.forEach(plot => { plot.wet = farm.rain && plot.tilled; });
  if (has(farm, 'well')) farm.plots.filter(plot => plot.crop && !plot.wet && !isRipe(plot)).slice(0, WELL_PLOTS).forEach(plot => { plot.wet = true; });
  farm.full = ENERGY + Math.min(REST_MAX, Math.floor(farm.rest / REST_PER)) + (has(farm, 'campfire') ? FIRE_ENERGY : 0);
  farm.energy = farm.full;
  farm.fainted = false;
  FOLK_IDS.forEach(id => { farm.folk[id].met = false; });
  farm.today = newTally();
  farm.task = { job: 'sleep', ref: 0, done: true };
}

export const planted = (farm: Farm) => farm.plots.filter(plot => plot.crop).length;
export const seedCount = (farm: Farm) => CROPS.reduce((n, crop) => n + farm.seeds[crop], 0);
