// The root loop: a route down, rooms played at the same table, and a pack to carry home. Pure functions.
import { COLUMNS, noise, trample, type Table } from './table';
import {
  BOON_IDS, FOES, HURT_PER_FLOOR, MAX_GUARD, REACH, ROOT_TEAR, type BoonId, type CropId, type FoeId, type Good, type Goods, type Intent, type KinId, type Light, type RoomKind,
} from './data';
import { addGoods, emptyGoods } from './town';

export interface Room { lane: number; kind: RoomKind; /** Lanes on the next floor this room leads to. */ to: number[] }
export interface Foe { id: FoeId; hp: number; max: number; poise: number; maxPoise: number; lanes: number[]; /** Where it is in its pattern. */ beat: number; /** Beats until it acts. */ fuse: number; broken: boolean; /** Extra harm for the depth it lives at. */ fury: number }
export interface Pot { good: Good | 'seed'; n: number; hp: number }
export type Spoil = { kind: 'goods'; good: Good | 'seed'; n: number } | { kind: 'boon'; boon: BoonId };

export interface Pack { goods: Goods; seeds: number; freed: KinId[]; heartwood: boolean }
export type DelveStage = 'route' | 'fight' | 'cache' | 'spring' | 'spoils' | 'fallen' | 'home';
export interface Delve {
  seed: number;
  party: KinId[];
  hp: number;
  maxHp: number;
  guard: number;
  floors: Room[][];
  /** Floor the party stands on; 0 is the mouth of the cave. */
  floor: number;
  lane: number;
  start: number;
  stage: DelveStage;
  /** How many times foes have acted in this room. */
  turn: number;
  foes: Foe[];
  pots: Pot[];
  spoils: Spoil[];
  provisions: CropId[];
  boons: BoonId[];
  pack: Pack;
  /** The first card since the last draw is still to come (Ember Fang). */
  fresh: boolean;
  /** How it ended, once it has. */
  fell: boolean;
}

export const emptyPack = (): Pack => ({ goods: emptyGoods(), seeds: 0, freed: [], heartwood: false });
export const room = (delve: Delve): Room | undefined => delve.floors[delve.floor - 1]?.find(r => r.lane === delve.lane);

// ---------- Route ----------

/** Rooms by floor. The first floor always fights, springs come halfway, and what waits at the bottom is fixed. */
export function drawRoute(seed: number, light: Light, demFree: boolean): Room[][] {
  const last = REACH[light];
  const lanesFor = (floor: number) => {
    if (floor === last && (light === 3 || light === 1 && !demFree)) return [1];
    return noise(seed, floor * 11) < 0.45 ? [0, 1, 2] : noise(seed, floor * 13) < 0.5 ? [0, 1] : [1, 2];
  };
  const floors: Room[][] = Array.from({ length: last }, (_, i) => {
    const floor = i + 1;
    const lanes = lanesFor(floor);
    return lanes.map((lane, k): Room => ({ lane, kind: kindFor(seed, floor, last, k, lanes.length, light, demFree), to: [] }));
  });
  floors.forEach((rooms, i) => rooms.forEach(r => {
    const below = floors[i + 1]?.map(b => b.lane) ?? [];
    const near = below.filter(lane => Math.abs(lane - r.lane) <= 1);
    r.to = near.length ? near : below;
  }));
  return floors;
}
function kindFor(seed: number, floor: number, last: number, k: number, count: number, light: Light, demFree: boolean): RoomKind {
  if (floor === last) {
    if (light === 3) return 'boss';
    if (!demFree) return k === 0 || light === 1 ? 'lost' : 'brute';
    return k === 0 ? 'brute' : 'cache';
  }
  if (floor === 1) return 'fight';
  if (floor === last - 1 && last > 3) return k === 0 ? 'spring' : 'brute';
  // Each floor offers at least one fight and one alternative.
  if (k === 0) return floor % 2 ? 'brute' : 'fight';
  const roll = noise(seed, floor * 17 + k);
  if (count === 3 && k === 2) return roll < 0.5 ? 'spring' : 'cache';
  return roll < 0.6 ? 'cache' : 'spring';
}
/** Rooms the party can walk into next. */
export const nextRooms = (delve: Delve): Room[] => {
  const below = delve.floors[delve.floor] ?? [];
  const here = room(delve);
  return here && delve.floor > delve.start - 1 ? below.filter(r => here.to.includes(r.lane)) : below;
};

// ---------- Foes ----------

function foe(id: FoeId, floor: number, lanes: number[]): Foe {
  const def = FOES[id];
  const hp = Math.round(def.hp + def.hpPerFloor * (floor - 1));
  return { id, hp, max: hp, poise: def.poise, maxPoise: def.poise, lanes, beat: 0, fuse: def.pattern[0].in, broken: false, fury: def.boss ? 0 : Math.floor(HURT_PER_FLOOR * (floor - 1)) };
}
export function meet(kind: RoomKind, floor: number, seed: number): Foe[] {
  const roll = noise(seed, floor * 29 + 3);
  if (kind === 'boss') return [foe('oldroot', floor, [0, 1, 2, 3, 4, 5, 6])];
  if (kind === 'lost') return [foe('khadroot', Math.max(1, floor - 2), [1, 2, 3, 4, 5])];
  if (kind === 'brute') return floor < 5 ? [foe('gloom', floor, [1, 2, 3, 4, 5])] : [foe('khadroot', floor - 2, [0, 1, 2, 3]), foe('slime', floor, [5, 6])];
  // The first room is a warm-up: one slime, and open ground on both sides to learn guard on.
  if (floor === 1) return [foe('slime', 2, [2, 3, 4])];
  const small: FoeId[] = roll < 0.4 ? ['khadling', 'thirst'] : roll < 0.75 ? ['slime', 'thirst'] : ['khadling', 'slime'];
  if (floor >= 4) return [foe(small[0], floor, [0, 1]), foe('slime', floor, [3]), foe(small[1], floor, [5, 6])];
  return [foe(small[0], floor, [0, 1, 2]), foe(small[1], floor, [4, 5, 6])];
}
export const intentOf = (f: Foe): Intent => {
  const intent = FOES[f.id].pattern[f.beat % FOES[f.id].pattern.length];
  return intent.verb === 'strike' || intent.verb === 'slam' ? { ...intent, n: intent.n + f.fury } : intent;
};
export const foeIn = (delve: Delve, column: number): number => delve.foes.findIndex(f => f.hp > 0 && f.lanes.includes(column));
export const fightWon = (delve: Delve) => delve.foes.every(f => f.hp <= 0);
/** What this foe is about to do to the party's HP; 0 when it is down, broken or up to something else. */
export const threat = (f: Foe): number => {
  const intent = intentOf(f);
  return f.hp > 0 && !f.broken && (intent.verb === 'strike' || intent.verb === 'slam') ? intent.n : 0;
};

export interface Blow { delve: Delve; note: string; tone: 'hit' | 'guard' | 'break' | 'down' | 'gain'; amount: number }
/** One job in the Underroot: a hit on whoever holds the lane, or a point of guard on open ground. */
export function strikeLane(delve: Delve, column: number): Blow {
  const at = foeIn(delve, column);
  if (at < 0) return { delve: { ...delve, guard: Math.min(MAX_GUARD, delve.guard + 1) }, note: '+1 guard', tone: 'guard', amount: 1 };
  const f = delve.foes[at];
  const amount = f.broken ? (delve.boons.includes('ember') ? 3 : 2) : 1;
  const hp = Math.max(0, f.hp - amount);
  const poise = f.broken ? 0 : f.poise - 1;
  const broke = !f.broken && poise <= 0;
  const foes = delve.foes.map((x, i) => (i === at ? { ...f, hp, poise: Math.max(0, poise), broken: f.broken || broke } : x));
  return { delve: { ...delve, foes }, note: hp === 0 ? 'Down' : broke ? 'Broken!' : `-${amount}`, tone: hp === 0 ? 'down' : broke ? 'break' : 'hit', amount };
}

export interface FoeBeat { foe: number; note: string; hurt: number }
export interface Tick { delve: Delve; table: Table; drain: number; acts: FoeBeat[] }
/** Time passes. Each foe counts down on its own and acts at zero; a broken one spends that moment getting up. */
export function tick(delve: Delve, table: Table, beats: number): Tick {
  const now: Tick = { delve: { ...delve, foes: delve.foes.map(f => ({ ...f })) }, table, drain: 0, acts: [] };
  for (let n = 0; n < beats && now.delve.hp > 0; n++)
    now.delve.foes.forEach((f, at) => {
      if (f.hp <= 0 || now.delve.hp <= 0 || --f.fuse > 0) return;
      act(now, f, at);
      f.fuse = intentOf(f).in;
    });
  return now;
}
function act(now: Tick, f: Foe, at: number) {
  const { delve } = now;
  const say = (note: string, hurt = 0) => now.acts.push({ foe: at, note, hurt });
  const intent = intentOf(f);
  delve.turn++;
  if (f.broken) { f.broken = false; f.poise = f.maxPoise; return say('Recovers'); }
  f.beat++;
  if (intent.verb === 'drain') { now.drain += intent.n; return say(`-${intent.n} stamina`); }
  if (intent.verb === 'bind') {
    const bound = now.table.bound.slice();
    const free = Array.from({ length: COLUMNS }, (_, c) => c).filter(c => !bound[c]);
    // Three columns always stay open.
    for (let k = Math.min(intent.n, free.length - 3); k > 0; k--) bound[free.splice(Math.floor(noise(delve.seed + at * 7, delve.turn * 19 + k) * free.length), 1)[0]] = true;
    now.table = { ...now.table, bound };
    return say('Roots spread');
  }
  const soaked = Math.min(delve.guard, intent.n), hurt = Math.min(delve.hp, intent.n - soaked);
  delve.guard -= soaked;
  delve.hp -= hurt;
  if (intent.verb === 'slam') now.table = trample(now.table, f.lanes.filter(c => !now.table.bound[c]));
  say(hurt ? `-${hurt}` : 'Guarded', hurt);
}
export const tornRoots = (delve: Delve): number => delve.foes.findIndex(f => f.id === 'oldroot' && f.hp > 0);
export const tearRoot = (delve: Delve): Delve => ({ ...delve, foes: delve.foes.map(f => (f.id === 'oldroot' && f.hp > 0
  ? { ...f, hp: Math.max(0, f.hp - ROOT_TEAR), poise: f.broken ? 0 : Math.max(0, f.poise - 2), broken: f.broken || f.poise <= 2 } : f)) });

// ---------- Caches, spoils and the way home ----------

export function buryPots(seed: number, floor: number): Pot[] {
  const kinds: Pot[] = [
    { good: 'ember', n: 1, hp: 3 }, { good: 'wood', n: 5, hp: 2 }, { good: 'stone', n: 4, hp: 2 }, { good: 'seed', n: 1, hp: 3 },
    { good: 'ember', n: floor > 3 ? 2 : 1, hp: 4 }, { good: 'berry', n: 4, hp: 2 }, { good: floor > 3 ? 'stone' : 'wood', n: 6, hp: 3 },
  ];
  return kinds.map((pot, i) => ({ pot, at: noise(seed, floor * 41 + i) })).sort((a, b) => a.at - b.at).map(({ pot }) => ({ ...pot }));
}
export const stow = (pack: Pack, good: Good | 'seed', n: number): Pack =>
  (good === 'seed' ? { ...pack, seeds: pack.seeds + n } : { ...pack, goods: addGoods(pack.goods, { [good]: n }) });

/** Pocket it for the town, or use it now: two things to carry home against one boon for the rest of this delve. */
export function drawSpoils(delve: Delve, light: Light, stone: boolean): Spoil[] {
  const kind = room(delve)?.kind;
  const big = kind === 'brute' || kind === 'lost';
  const roll = noise(delve.seed, delve.floor * 53 + delve.lane);
  const goods: Spoil[] = [{ kind: 'goods', good: 'ember', n: big ? 3 : 2 },
    roll < 0.35 ? { kind: 'goods', good: 'seed', n: 2 } : roll < 0.7 && stone ? { kind: 'goods', good: 'stone', n: 6 + light } : { kind: 'goods', good: 'wood', n: 8 }];
  const boons = BOON_IDS.filter(id => id === 'lungs' || !delve.boons.includes(id));
  return [...goods, { kind: 'boon', boon: boons[Math.floor(noise(delve.seed, delve.floor * 59) * boons.length)] }];
}

/** Falling costs half of what the party carries. Whoever was freed still finds the way out. */
export function halve(pack: Pack): Pack {
  const goods = Object.fromEntries(Object.entries(pack.goods).map(([good, n]) => [good, Math.floor(n / 2)])) as Goods;
  return { ...pack, goods, seeds: Math.floor(pack.seeds / 2) };
}
export const packCount = (pack: Pack) => Object.values(pack.goods).reduce((a, b) => a + b, 0) + pack.seeds;
