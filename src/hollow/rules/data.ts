// Everything tunable about Hollow and the Underroot, as data.
import type { Rank } from './table';

export type KinId = 'hero' | 'mochi' | 'banks' | 'riv' | 'dem' | 'cir';
export type CropId = 'turnip' | 'berry' | 'pumpkin' | 'starbloom';
export type Good = CropId | 'wood' | 'stone' | 'ember';
export type Goods = Record<Good, number>;
export type Cost = Partial<Goods>;
export type Tag = 'Warm' | 'Quiet' | 'Sweet' | 'Bright';
export type SiteId = 'field' | 'grove' | 'quarry';
export type Light = 1 | 2 | 3;

export const GOODS: readonly Good[] = ['turnip', 'berry', 'pumpkin', 'starbloom', 'wood', 'stone', 'ember'];
export const CROP_IDS: readonly CropId[] = ['turnip', 'berry', 'pumpkin', 'starbloom'];
export const GOOD_NAMES: Record<Good, string> = {
  turnip: 'Turnips', berry: 'Berries', pumpkin: 'Pumpkins', starbloom: 'Starblooms', wood: 'Wood', stone: 'Stone', ember: 'Embers',
};

// ---------- Kin ----------

export type KnackId = 'pounce' | 'flurry' | 'shoulder' | 'ebb' | 'standfast' | 'starlight';
export interface KnackDef { id: KnackId; name: string; cost: number; /** Dropped on a place, or played anywhere. */ target: 'place' | 'table'; text: string }

/** One knack per word of the table's grammar: a place, every place, neighbours, stamina, the run, the cards. */
export const KNACKS: Record<KnackId, KnackDef> = {
  pounce: { id: 'pounce', name: 'Pounce', cost: 4, target: 'place', text: '4 jobs at one place' },
  flurry: { id: 'flurry', name: 'Flurry', cost: 5, target: 'table', text: '1 job at every place' },
  shoulder: { id: 'shoulder', name: 'Shoulder', cost: 5, target: 'place', text: '2 jobs at a place and both beside it' },
  ebb: { id: 'ebb', name: 'Ebb', cost: 6, target: 'table', text: 'Everyone recovers 1 stamina' },
  standfast: { id: 'standfast', name: 'Stand Fast', cost: 4, target: 'table', text: 'Next draw keeps the run. +5 guard' },
  starlight: { id: 'starlight', name: 'Starlight', cost: 4, target: 'table', text: 'Seven fresh front cards' },
};

export interface KinDef {
  id: KinId; name: string; stamina: number; hp: number;
  loves: CropId; likes: Tag; hearts: number;
  /** Appeal that brings them to the gate; null for kin who must be found below. */
  appeal: number | null;
  light: Light; trait: string; knack: KnackId; home: SiteId | 'underroot' | null;
}
export const KIN: Record<KinId, KinDef> = {
  hero: { id: 'hero', name: 'Hero', stamina: 4, hp: 12, loves: 'berry', likes: 'Warm', hearts: 0, appeal: null, light: 1, home: null,
    trait: 'Pack leader: everyone at the table starts with 1 AP.', knack: 'pounce' },
  mochi: { id: 'mochi', name: 'Mochi', stamina: 4, hp: 9, loves: 'berry', likes: 'Sweet', hearts: 0, appeal: null, light: 1, home: 'field',
    trait: 'Field: a plot picked clean gives 1 more.', knack: 'flurry' },
  banks: { id: 'banks', name: 'Banks', stamina: 5, hp: 13, loves: 'turnip', likes: 'Warm', hearts: 4, appeal: 0, light: 1, home: 'grove',
    trait: 'Grove: a felled tree gives 2 more wood.', knack: 'shoulder' },
  riv: { id: 'riv', name: 'Riv', stamina: 4, hp: 10, loves: 'berry', likes: 'Quiet', hearts: 5, appeal: 4, light: 1, home: 'field',
    trait: 'Field: watering a plot waters the next one too.', knack: 'ebb' },
  dem: { id: 'dem', name: 'Dem', stamina: 5, hp: 16, loves: 'pumpkin', likes: 'Sweet', hearts: 3, appeal: null, light: 1, home: 'quarry',
    trait: 'Quarry: a cleared seam gives 2 more stone.', knack: 'standfast' },
  cir: { id: 'cir', name: 'Cir', stamina: 3, hp: 9, loves: 'starbloom', likes: 'Bright', hearts: 6, appeal: 9, light: 2, home: 'underroot',
    trait: 'Underroot: her glow gives the deal more grain.', knack: 'starlight' },
};
export const KIN_IDS = Object.keys(KIN) as KinId[];
export const MAX_AP = 6;
/** Receipts a kin needs for each level; every level is +1 stamina and +2 HP. */
export const LEVEL_XP = [0, 40, 100, 180, 280];
export const levelOf = (xp: number) => LEVEL_XP.filter(need => xp >= need).length;
export const maxStamina = (id: KinId, xp: number) => KIN[id].stamina + levelOf(xp) - 1;
export const maxHp = (id: KinId, xp: number) => KIN[id].hp + 2 * (levelOf(xp) - 1);

// ---------- Crops and sites ----------

export interface CropDef { id: CropId; name: string; nights: number; yield: number; food: number; light: Light; /** Needs a seed carried up from the Underroot. */ seeded?: boolean; trail: string }
export const CROPS: Record<CropId, CropDef> = {
  turnip: { id: 'turnip', name: 'Turnip', nights: 1, yield: 3, food: 1, light: 1, trail: 'Heals 5' },
  berry: { id: 'berry', name: 'Berry', nights: 2, yield: 7, food: 1, light: 1, trail: '+1 stamina' },
  pumpkin: { id: 'pumpkin', name: 'Pumpkin', nights: 3, yield: 6, food: 3, light: 2, trail: 'Heals 12' },
  starbloom: { id: 'starbloom', name: 'Starbloom', nights: 2, yield: 3, food: 0, light: 1, seeded: true, trail: 'Fills AP' },
};
export const MAX_RICH = 2;
export const FOOD_PER_KIN = 3;

export interface SiteDef { id: SiteId; name: string; light: Light; grain: number; place: string }
export const SITES: Record<SiteId, SiteDef> = {
  field: { id: 'field', name: 'The Field', light: 1, grain: 0.3, place: 'plot' },
  grove: { id: 'grove', name: 'The Grove', light: 1, grain: 0.3, place: 'tree' },
  quarry: { id: 'quarry', name: 'The Quarry', light: 2, grain: 0.24, place: 'seam' },
};
export const SITE_IDS: readonly SiteId[] = ['field', 'grove', 'quarry'];
export const TREE_HP = 4;
export const TREE_BONUS = 3;
export const TREE_REST = 2;
export const SEAM_DEPTH = 5;
export const SEAM_REST = 2;

// ---------- Town ----------

export type BuildingId = 'leanto' | 'burrow' | 'campfire' | 'bench' | 'stall' | 'lantern' | 'woodshed' | 'rack' | 'well';
export interface BuildingDef { id: BuildingId; name: string; cost: Cost; light: Light; beds?: number; appeal: number; tag?: Tag; loop: 'home' | 'town' | 'delve'; text: string }
export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  leanto: { id: 'leanto', name: 'Lean-to', cost: { wood: 14 }, light: 1, beds: 1, appeal: 0, loop: 'home', text: '1 bed' },
  campfire: { id: 'campfire', name: 'Campfire', cost: { wood: 12 }, light: 1, appeal: 2, tag: 'Warm', loop: 'delve', text: 'Fights open with 3 guard' },
  bench: { id: 'bench', name: 'Log Bench', cost: { wood: 10 }, light: 1, appeal: 2, tag: 'Quiet', loop: 'town', text: 'Guests warm up faster' },
  stall: { id: 'stall', name: 'Berry Stall', cost: { wood: 12, berry: 4 }, light: 1, appeal: 2, tag: 'Sweet', loop: 'town', text: 'Travellers leave more' },
  woodshed: { id: 'woodshed', name: 'Woodshed', cost: { wood: 16 }, light: 1, appeal: 0, loop: 'town', text: 'Felled trees: +2 wood' },
  rack: { id: 'rack', name: 'Drying Rack', cost: { wood: 14 }, light: 1, appeal: 1, loop: 'delve', text: 'Pack 2 more provisions' },
  burrow: { id: 'burrow', name: 'Burrow', cost: { wood: 18, stone: 12 }, light: 2, beds: 2, appeal: 1, loop: 'home', text: '2 beds' },
  well: { id: 'well', name: 'Stone Well', cost: { wood: 8, stone: 14 }, light: 2, appeal: 1, loop: 'town', text: 'Waters 3 plots at dawn' },
  lantern: { id: 'lantern', name: 'Lantern Post', cost: { wood: 8, stone: 10 }, light: 2, appeal: 2, tag: 'Bright', loop: 'delve', text: 'More grain in the Underroot' },
};
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];
export interface ComboDef { name: string; pair: [BuildingId, BuildingId]; appeal: number }
export const COMBOS: ComboDef[] = [
  { name: 'Hearth', pair: ['campfire', 'bench'], appeal: 2 },
  { name: 'Pantry', pair: ['stall', 'rack'], appeal: 2 },
  { name: 'Lamplit Path', pair: ['lantern', 'well'], appeal: 2 },
];

/** Building lots around the Haven tree, on a grid; lots that share an edge are neighbours. Light opens them in order. */
export interface Lot { x: number; y: number; light: Light }
export const LOTS: Lot[] = [
  { x: 1, y: 1, light: 1 }, { x: 2, y: 1, light: 1 }, { x: 1, y: 2, light: 1 }, { x: 2, y: 2, light: 1 }, { x: 3, y: 2, light: 1 },
  { x: 0, y: 1, light: 2 }, { x: 0, y: 2, light: 2 }, { x: 4, y: 2, light: 2 },
  { x: 4, y: 1, light: 3 }, { x: 5, y: 1, light: 3 }, { x: 5, y: 2, light: 3 },
];
export const neighbours = (a: number, b: number) => Math.abs(LOTS[a].x - LOTS[b].x) + Math.abs(LOTS[a].y - LOTS[b].y) === 1;

/** Embers the Haven tree needs to grow to the next light. The last light takes the Heartwood instead. */
export const LIGHT_COST: Record<1 | 2, number> = { 1: 8, 2: 20 };
/** Floors the roots let you reach at each light. */
export const REACH: Record<Light, number> = { 1: 3, 2: 5, 3: 7 };
export const CREW: Record<Light, number> = { 1: 2, 2: 2, 3: 3 };
export const PARTY: Record<Light, number> = { 1: 2, 2: 3, 3: 3 };
export const PROVISIONS = 2;
/** Guard a campfire back home is worth at the start of each fight. */
export const CAMP_GUARD = 3;
/** Drawing with nothing left costs the party this much HP instead. */
export const SPENT = 3;
export const SPRING_HEAL = 10;
export const SHIFT_CHEERS = 2;

// ---------- The Underroot ----------

/** A card is one beat, a draw is several. Foes act when their own count runs out. */
export const DRAW_BEATS = 3;
export const MAX_GUARD = 10;
/** A shared vocabulary: any creature can use any of these. `in` is how many beats it takes to come. */
export type Intent = { verb: 'strike' | 'slam' | 'bind' | 'drain'; n: number; in: number };
export type FoeId = 'slime' | 'gloom' | 'thirst' | 'khadling' | 'khadroot' | 'oldroot';
export interface FoeDef { id: FoeId; name: string; hp: number; poise: number; hpPerFloor: number; pattern: Intent[]; boss?: boolean }
const act = (verb: Intent['verb'], n: number, beats: number): Intent => ({ verb, n, in: beats });
export const FOES: Record<FoeId, FoeDef> = {
  slime: { id: 'slime', name: 'Dusk Slime', hp: 7, poise: 6, hpPerFloor: 1.5, pattern: [act('strike', 5, 6)] },
  gloom: { id: 'gloom', name: 'Gloom Slime', hp: 16, poise: 11, hpPerFloor: 2, pattern: [act('slam', 12, 10)] },
  thirst: { id: 'thirst', name: 'Thirst Slime', hp: 9, poise: 7, hpPerFloor: 1.5, pattern: [act('drain', 1, 6), act('strike', 6, 6)] },
  khadling: { id: 'khadling', name: 'Khadling', hp: 9, poise: 7, hpPerFloor: 1.5, pattern: [act('bind', 1, 4), act('strike', 6, 6)] },
  khadroot: { id: 'khadroot', name: 'Khadroot', hp: 24, poise: 13, hpPerFloor: 2, pattern: [act('bind', 2, 4), act('strike', 8, 6), act('slam', 14, 10)] },
  oldroot: { id: 'oldroot', name: 'The Old Root', hp: 110, poise: 22, hpPerFloor: 0, boss: true,
    pattern: [act('bind', 3, 4), act('strike', 11, 6), act('bind', 3, 4), act('slam', 20, 10)] },
};
/** Everything hits harder the deeper it lives. */
export const HURT_PER_FLOOR = 1.1;
/** The boss is the tableau: tearing one of its roots loose hurts it this much. */
export const ROOT_TEAR = 4;

export type BoonId = 'keen' | 'fang' | 'bark' | 'lungs' | 'shears' | 'ember';
export interface BoonDef { id: BoonId; name: string; text: string }
export const BOONS: Record<BoonId, BoonDef> = {
  keen: { id: 'keen', name: 'Keen Ears', text: 'Flourish on every 4th card' },
  fang: { id: 'fang', name: 'Ember Fang', text: 'First card after a draw: +2 jobs' },
  bark: { id: 'bark', name: 'Bark Coat', text: '2 guard after every draw' },
  lungs: { id: 'lungs', name: 'Deep Lungs', text: '+1 stamina each, now' },
  shears: { id: 'shears', name: 'Root Shears', text: 'Freeing a column: +2 jobs there' },
  ember: { id: 'ember', name: 'Banked Coals', text: 'Broken foes take triple' },
};
export const BOON_IDS = Object.keys(BOONS) as BoonId[];

/** Names for a route map's small signs. */
export const ROOM_SIGNS: Record<RoomKind, string> = { fight: 'Fight', brute: 'Brute', cache: 'Cache', spring: 'Spring', lost: 'A voice', boss: 'Old Root' };
export type RoomKind = 'fight' | 'brute' | 'cache' | 'spring' | 'lost' | 'boss';
export const ROOM_NAMES: Record<RoomKind, string> = {
  fight: 'Something stirs', brute: 'Deep breathing', cache: 'Buried cache', spring: 'Warm spring', lost: 'A voice in the roots', boss: 'The Old Root',
};

export const rankLabel = (rank: Rank): string => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' } as Record<number, string>)[rank] ?? String(rank);
