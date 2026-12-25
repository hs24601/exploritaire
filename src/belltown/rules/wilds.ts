// Everything beyond the town: who goes, what lives there, and every number of a trip. Tune here, then run tools/belltown-trips-sim.ts.
import type { Good } from './data';

/** One card is one beat. Turning up the stock gives whatever is out there this many. */
export const DRAW_BEATS = 3;
export const PARTY = 3;

/* ---------- Callings and their arts ---------- */
export type Calling = 'blade' | 'guard' | 'herb' | 'lamp';
export const CALLINGS: Calling[] = ['blade', 'guard', 'herb', 'lamp'];
/** An art fills one receipt a card, and grows if it is held: 3 receipts, then 5, then 8, the ladder Fire, Fira and Firaga climb. */
export const FILLS = [3, 5, 8] as const;
/** The level at which each step of the ladder is learned. */
export const LEARNS = [1, 3, 6] as const;
/** hurt: to the one it is aimed at, or to all. shake: off a foe's footing. All of it grows with whoever does it. */
export interface Art { name: string; tells: string; hurt?: number; all?: boolean; shake?: number; mend?: number; block?: number; wake?: boolean }
export interface CallingDef { name: string; tells: string; hp: number; hit: number; shake: number; mend: number; block: number; arts: [Art, Art, Art] }
export const ROLES: Record<Calling, CallingDef> = {
  blade: { name: 'Blade', tells: 'Hits hardest', hp: 24, hit: 3, shake: 1, mend: 0, block: 1,
    arts: [{ name: 'Bite', tells: 'Hits one hard', hurt: 8 }, { name: 'Takedown', tells: 'Knocks one off its feet', hurt: 15, shake: 5 }, { name: 'Vice Grip', tells: 'Hits one very hard', hurt: 30, shake: 6 }] },
  guard: { name: 'Shield', tells: 'Takes the blows and breaks footing', hp: 32, hit: 2, shake: 2, mend: 0, block: 2,
    arts: [{ name: 'Brace', tells: 'Guards everyone', block: 4 }, { name: 'Shoulder', tells: 'Guards everyone, shakes one', block: 6, hurt: 6, shake: 7 }, { name: 'Stand Fast', tells: 'Guards everyone, shakes all', block: 11, all: true, hurt: 4, shake: 8 }] },
  herb: { name: 'Herbalist', tells: 'Mends the others', hp: 20, hit: 1, shake: 1, mend: 2, block: 0,
    arts: [{ name: 'Mend', tells: 'Heals whoever is worst off', mend: 9 }, { name: 'Balm', tells: 'Heals everyone', mend: 8, all: true }, { name: 'Wake', tells: 'Heals everyone and lifts the fallen', mend: 14, all: true, wake: true }] },
  lamp: { name: 'Lamplighter', tells: 'Burns them from the back', hp: 18, hit: 1, shake: 1, mend: 0, block: 0,
    arts: [{ name: 'Fire', tells: 'Burns one', hurt: 9 }, { name: 'Fira', tells: 'Burns all', hurt: 10, all: true }, { name: 'Firaga', tells: 'Burns all to embers', hurt: 21, all: true, shake: 3 }] },
};
/** On the heart, whoever neither mends nor shields uses the time to fill their art twice as fast. */
export const HEART_FILL = 2;

/* ---------- Levels and gear ---------- */
/** Cards of a villager's life this level takes: 12 for each level already gained. */
export const xpFor = (level: number) => 12 * level;
export const PER_LEVEL = 0.15;
export const PER_ARM = 0.17;
export const PER_COAT = 0.15;
export const METALS = ['Bare', 'Oak', 'Copper', 'Iron', 'Silver', 'Gold', 'Star'] as const;
export const ARMS: Record<Calling, string> = { blade: 'blade', guard: 'shield', herb: 'staff', lamp: 'lantern' };
export type Charm = 'acorn' | 'glowcap' | 'pearl' | 'heartstone' | 'ember';
export const CHARMS: Record<Charm, { name: string; tells: string }> = {
  acorn: { name: 'Acorn charm', tells: 'Opens each fight guarded' }, glowcap: { name: 'Glowcap charm', tells: 'Opens each fight with 2 receipts' },
  pearl: { name: 'Pearl charm', tells: 'Heals 1 with every card' }, heartstone: { name: 'Heartstone charm', tells: 'A quarter more health' }, ember: { name: 'Ember charm', tells: 'Arts hit a third harder' },
};

/* ---------- What lives out there ---------- */
/** One vocabulary for every foe. in: how many beats before it lands. */
export type Verb = 'strike' | 'slam' | 'sap' | 'bind';
export interface Move { verb: Verb; n: number; in: number }
export type FoeKind = 'slime' | 'cap' | 'wisp' | 'golem' | 'thorn' | 'kingslime' | 'oldcap' | 'moonwisp' | 'warden' | 'oldroot';
export interface FoeDef { name: string; hp: number; footing: number; moves: Move[]; boss?: boolean }
const m = (verb: Verb, n: number, beats: number): Move => ({ verb, n, in: beats });
export const FOES: Record<FoeKind, FoeDef> = {
  slime: { name: 'Dusk slime', hp: 26, footing: 9, moves: [m('strike', 6, 5)] },
  cap: { name: 'Mushling', hp: 22, footing: 8, moves: [m('slam', 3, 6), m('strike', 6, 5)] },
  wisp: { name: 'Wisp', hp: 18, footing: 7, moves: [m('sap', 2, 5), m('strike', 7, 5)] },
  golem: { name: 'Golem', hp: 40, footing: 15, moves: [m('slam', 7, 8)] },
  thorn: { name: 'Khadling', hp: 28, footing: 9, moves: [m('bind', 1, 4), m('strike', 8, 5)] },
  kingslime: { name: 'King Slime', hp: 92, footing: 18, boss: true, moves: [m('strike', 8, 5), m('slam', 5, 6)] },
  oldcap: { name: 'Old Cap', hp: 110, footing: 20, boss: true, moves: [m('slam', 5, 6), m('sap', 2, 4), m('strike', 10, 5)] },
  moonwisp: { name: 'The Moon Wisp', hp: 104, footing: 17, boss: true, moves: [m('strike', 10, 5), m('sap', 3, 5), m('slam', 6, 6)] },
  warden: { name: 'Stone Warden', hp: 150, footing: 26, boss: true, moves: [m('slam', 8, 7), m('strike', 12, 6)] },
  oldroot: { name: 'The Old Root', hp: 160, footing: 24, boss: true, moves: [m('bind', 3, 4), m('strike', 12, 5), m('slam', 8, 6)] },
};
export const FOE_HP = 0.19;
export const FOE_HURT = 0.125;
export const FOE_XP = 5;
/** A foe knocked off its feet loses its move, and takes this much more until it is up again. */
export const REELING = 2;
export const REEL_BEATS = 5;

/* ---------- Where ---------- */
export type RoomKind = 'fight' | 'brute' | 'chest' | 'spring' | 'lost' | 'boss';
export type PlaceId = 'whisper' | 'hill' | 'moon' | 'works' | 'root';
export type Relic = PlaceId;
export interface Wild { name: string; delve: boolean; level: number; rooms: RoomKind[]; foes: FoeKind[]; boss: FoeKind; finds: Good; charm: Charm; relic: string; gives: string }
export const WILDS: Record<PlaceId, Wild> = {
  whisper: { name: 'Whisperwood', delve: false, level: 1, rooms: ['fight', 'chest', 'fight', 'boss'], foes: ['slime', 'cap'], boss: 'kingslime', finds: 'wood', charm: 'acorn', relic: 'Acorn crown', gives: 'Every load of wood holds 1 more' },
  hill: { name: 'Hollow Hill', delve: true, level: 3, rooms: ['fight', 'lost', 'spring', 'chest', 'boss'], foes: ['cap', 'slime', 'wisp'], boss: 'oldcap', finds: 'food', charm: 'glowcap', relic: 'Glowcap lamp', gives: 'The day lasts an hour longer' },
  moon: { name: 'Moonwater', delve: false, level: 6, rooms: ['fight', 'chest', 'fight', 'spring', 'boss'], foes: ['wisp', 'slime', 'cap'], boss: 'moonwisp', finds: 'food', charm: 'pearl', relic: 'Moon pearl', gives: 'Every load of food holds 1 more' },
  works: { name: 'The Stoneworks', delve: true, level: 9, rooms: ['fight', 'brute', 'lost', 'spring', 'chest', 'boss'], foes: ['golem', 'wisp', 'cap'], boss: 'warden', finds: 'stone', charm: 'heartstone', relic: "Warden's heart", gives: 'Every load of stone holds 1 more' },
  root: { name: 'The Underroot', delve: true, level: 12, rooms: ['brute', 'chest', 'fight', 'lost', 'spring', 'boss'], foes: ['thorn', 'wisp', 'golem'], boss: 'oldroot', finds: 'stone', charm: 'ember', relic: 'Echo seed', gives: 'The bell carries one street further' },
};
export const PLACES = Object.keys(WILDS) as PlaceId[];
/** Each time a place is cleared it comes back this much harder. */
export const STAR_LEVELS = 7;
/** Cards it takes to walk on to the next room, and to open a chest or rest at a spring. */
export const LEG = 2;
export const TASK = 3;
/** Share of a villager's health a card at a spring gives back, and what a card on the way gives. */
export const SPRING = 0.24;
export const STROLL = 0.05;
/** How a fallen villager gets up once the room is quiet. */
export const GETS_UP = 0.3;
/** What of the haul is kept when the party has to run for it. */
export const KEPT = 0.5;
