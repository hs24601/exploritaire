// Everything beyond the town: who goes, what lives there, and every number of a trip. Tune here, then run tools/belltown-trips-sim.ts.
import type { Feat, Good } from './data';
import type { Trick } from './tricks';

/* ---------- The party's shift ---------- */
/** What a card can be loaded with when the party is in line: hurt, guard, mend, or fuel for their arts. */
export type Arm = 'sword' | 'shield' | 'heart' | 'flame';
export const ARMS: Arm[] = ['sword', 'shield', 'heart', 'flame'];
export const ARM_NAMES: Record<Arm, string> = { sword: 'swords', shield: 'shields', heart: 'hearts', flame: 'flames' };
/** How many go, and how many once there is a guild hall. The town keeps at least this many hands at home. */
export const PARTY = 3;
/** Nobody goes alone. */
export const PAIR = 2;
export const STAY = 4;
/** Stock cards in the party's shift, and what one card of it holds before anyone's level counts. */
export const PARTY_PULLS = 2;
/** Out there nobody waits for ever: this many cards, and then the horn. Which ones is the whole question. */
export const CARDS = 28;
export const HOLD = 1.3;
/** Everyone in the party has a foundation of their own. In the right hands a card counts for this much more, and flames only ever fuel the art of whoever they are played on. */
export const RIGHT = 1.5;
/** Beats a round is fought in, once the horn has blown. */
export const ROUND = 16;
/** Every so many cards of level a master card comes up in the party's deal: the share for each villager past the second step of their ladder. */
export const PROWESS = 0.12;
export const ARM_FEATS: Record<Arm, { feat: Feat; name: string; tells: string }> = {
  sword: { feat: 'keystone', name: 'Finisher', tells: 'Hits harder the longer your streak is' }, shield: { feat: 'joint', name: 'Shield wall', tells: 'Guards double if the card before it was a shield too' },
  heart: { feat: 'crop', name: 'Long prayer', tells: 'Mends more with every card you play before it' }, flame: { feat: 'trunk', name: 'Wildfire', tells: 'Spreads to the right and doubles the next card there' },
};

/* ---------- Callings and their arts ---------- */
export type Calling = 'blade' | 'guard' | 'herb' | 'lamp';
export const CALLINGS: Calling[] = ['blade', 'guard', 'herb', 'lamp'];
/** Flames an art burns, step by step up the ladder: Fire, Fira, Firaga. */
export const FILLS = [6, 10, 16] as const;
/** The level at which each step of the ladder is learned. */
export const LEARNS = [1, 3, 6] as const;
/** hurt: to the one in front, or to all. brk: takes a foe's move away. All of it grows with whoever does it. */
export interface Art { name: string; tells: string; hurt?: number; all?: boolean; brk?: boolean; mend?: number; block?: number; wake?: boolean }
/** load: what this calling puts on the cards. */
export interface CallingDef { name: string; /** For a small space. */ brief?: string; tells: string; hp: number; /** What counts for more in their hands. */ arm: Arm; load: Partial<Record<Arm, number>>; arts: [Art, Art, Art] }
export const ROLES: Record<Calling, CallingDef> = {
  blade: { name: 'Blade', tells: 'Hits hardest', hp: 26, arm: 'sword', load: { sword: 1.1, shield: 0.2, flame: 0.2 },
    arts: [{ name: 'Bite', tells: 'Hits one hard', hurt: 9 }, { name: 'Takedown', tells: 'Hits one and takes its move', hurt: 14, brk: true }, { name: 'Vice Grip', tells: 'Hits one very hard', hurt: 32, brk: true }] },
  guard: { name: 'Shield', tells: 'Takes the blows', hp: 34, arm: 'shield', load: { shield: 0.95, sword: 0.45, flame: 0.1 },
    arts: [{ name: 'Brace', tells: 'Guards everyone', block: 10 }, { name: 'Shoulder', tells: 'Guards everyone, takes a move', block: 12, hurt: 5, brk: true }, { name: 'Stand Fast', tells: 'Guards everyone for long', block: 32, hurt: 8, all: true }] },
  herb: { name: 'Herbalist', brief: 'Healer', tells: 'Mends the others', hp: 22, arm: 'heart', load: { heart: 0.95, flame: 0.35, sword: 0.2 },
    arts: [{ name: 'Mend', tells: 'Heals whoever is worst off', mend: 10 }, { name: 'Balm', tells: 'Heals everyone', mend: 8, all: true }, { name: 'Wake', tells: 'Heals everyone and lifts the fallen', mend: 14, all: true, wake: true }] },
  lamp: { name: 'Lamplighter', brief: 'Lamp', tells: 'Burns them from the back', hp: 20, arm: 'flame', load: { flame: 1.0, sword: 0.45, heart: 0.05 },
    arts: [{ name: 'Fire', tells: 'Burns one', hurt: 10 }, { name: 'Fira', tells: 'Burns all', hurt: 10, all: true }, { name: 'Firaga', tells: 'Burns all to embers', hurt: 22, all: true }] },
};

/* ---------- Levels and gear ---------- */
/** Cards of a villager's life this level takes: 16 for each level already gained. */
export const xpFor = (level: number) => 16 * level;
export const PER_LEVEL = 0.15;
export const PER_ARM = 0.17;
export const PER_COAT = 0.15;
export const METALS = ['Bare', 'Oak', 'Copper', 'Iron', 'Silver', 'Gold', 'Star'] as const;
export const WEAPONS: Record<Calling, string> = { blade: 'blade', guard: 'shield', herb: 'staff', lamp: 'lantern' };
export type Charm = 'acorn' | 'glowcap' | 'pearl' | 'heartstone' | 'ember';
export const CHARMS: Record<Charm, { name: string; tells: string }> = {
  acorn: { name: 'Acorn charm', tells: 'Opens each round with 6 shields' }, glowcap: { name: 'Glowcap charm', tells: 'Opens each round with 4 flames' },
  pearl: { name: 'Pearl charm', tells: 'Opens each round with 6 hearts' }, heartstone: { name: 'Heartstone charm', tells: 'A quarter more health' }, ember: { name: 'Ember charm', tells: 'Arts hit a third harder' },
};

/* ---------- What lives out there ---------- */
/** One vocabulary for every foe. strike: one of the party. slam: everyone. sap: puts out flames. bind: roots hold columns of the next deal. in: how many beats before it lands. */
export type Verb = 'strike' | 'slam' | 'sap' | 'bind';
export interface Move { verb: Verb; n: number; in: number }
export type FoeKind = 'slime' | 'cap' | 'wisp' | 'golem' | 'thorn' | 'kingslime' | 'oldcap' | 'moonwisp' | 'warden' | 'oldroot';
/** trick: what it does to the party's deal for as long as it stands. One more of it once it is down to half. */
export interface FoeDef { name: string; hp: number; moves: Move[]; boss?: boolean; trick?: Trick }
const m = (verb: Verb, n: number, beats: number): Move => ({ verb, n, in: beats });
export const FOES: Record<FoeKind, FoeDef> = {
  slime: { name: 'Dusk slime', hp: 40, moves: [m('strike', 10, 4)] },
  cap: { name: 'Mushling', hp: 34, moves: [m('slam', 5, 6), m('strike', 9, 5)] },
  wisp: { name: 'Wisp', hp: 34, moves: [m('strike', 12, 4), m('sap', 8, 3)] },
  golem: { name: 'Golem', hp: 74, moves: [m('slam', 10, 5)] },
  thorn: { name: 'Khadling', hp: 52, moves: [m('strike', 13, 4), m('bind', 1, 3)], trick: { kind: 'root', n: 0 } },
  kingslime: { name: 'King Slime', hp: 210, boss: true, trick: { kind: 'split', n: 2 }, moves: [m('strike', 15, 4), m('slam', 7, 4)] },
  oldcap: { name: 'Old Cap', hp: 260, boss: true, trick: { kind: 'spore', n: 2 }, moves: [m('slam', 9, 3), m('sap', 10, 3), m('strike', 20, 3)] },
  moonwisp: { name: 'The Moon Wisp', hp: 280, boss: true, trick: { kind: 'dark', n: 2 }, moves: [m('strike', 21, 3), m('sap', 14, 2), m('slam', 10, 3)] },
  warden: { name: 'Stone Warden', hp: 375, boss: true, trick: { kind: 'stone', n: 2 }, moves: [m('slam', 13, 4), m('strike', 26, 3)] },
  oldroot: { name: 'The Old Root', hp: 405, boss: true, trick: { kind: 'root', n: 1 }, moves: [m('bind', 2, 2), m('strike', 24, 3), m('slam', 13, 3)] },
};
/** How much more each level gives a foe: health, and weight behind its blows. People grow in level and in gear, so foes grow faster than in a straight line. */
export const FOE_HP = 0.24;
export const STEEP = 1.85;
export const FOE_HURT = 0.2;
export const STERN = 2.3;
/** How much of a blow that was met in full goes back to whoever dealt it. */
export const RIPOSTE = 1;
export const FOE_XP = 5;
/** A streak of the party's that reaches its second step breaks a foe: it loses the move it was about to make, and takes this much more until it is up again. The move after that cannot be broken, so guards still count. */
export const REELING = 1.5;
export const REEL_BEATS = 4;

/* ---------- Where ---------- */
export type RoomKind = 'fight' | 'brute' | 'chest' | 'spring' | 'shrine' | 'lost' | 'boss';
export type PlaceId = 'whisper' | 'hill' | 'moon' | 'works' | 'root';
export type Relic = PlaceId;
/** ways: what may lie ahead at each step of the road. With more than one, the road forks and two of them are on offer. */
export interface Wild { name: string; delve: boolean; level: number; ways: RoomKind[][]; foes: FoeKind[]; boss: FoeKind; finds: Good; charm: Charm; relic: string; gives: string }
export const WILDS: Record<PlaceId, Wild> = {
  whisper: { name: 'Whisperwood', delve: false, level: 1, ways: [['fight'], ['chest', 'spring'], ['fight', 'brute'], ['boss']], foes: ['slime', 'cap'], boss: 'kingslime', finds: 'wood', charm: 'acorn', relic: 'Acorn crown', gives: 'Wood cards hold more' },
  hill: { name: 'Hollow Hill', delve: true, level: 4, ways: [['fight'], ['lost', 'shrine'], ['fight', 'brute'], ['spring', 'chest'], ['boss']], foes: ['cap', 'slime', 'wisp'], boss: 'oldcap', finds: 'food', charm: 'glowcap', relic: 'Glowcap lamp', gives: 'One more stock card every shift' },
  moon: { name: 'Moonwater', delve: false, level: 9, ways: [['fight'], ['chest', 'shrine', 'lost'], ['fight', 'brute'], ['spring', 'chest', 'shrine'], ['boss']], foes: ['wisp', 'slime', 'cap'], boss: 'moonwisp', finds: 'food', charm: 'pearl', relic: 'Moon pearl', gives: 'Food cards hold more' },
  works: { name: 'The Stoneworks', delve: true, level: 14, ways: [['fight'], ['lost', 'chest'], ['fight', 'brute'], ['spring', 'shrine'], ['chest', 'brute'], ['boss']], foes: ['golem', 'wisp', 'cap'], boss: 'warden', finds: 'stone', charm: 'heartstone', relic: "Warden's heart", gives: 'Stone cards hold more' },
  root: { name: 'The Underroot', delve: true, level: 20, ways: [['brute'], ['chest', 'lost'], ['fight', 'brute'], ['shrine', 'spring'], ['chest', 'spring', 'brute'], ['boss']], foes: ['thorn', 'wisp', 'golem'], boss: 'oldroot', finds: 'stone', charm: 'ember', relic: 'Echo seed', gives: 'The bell carries one circle further' },
};
export const PLACES = Object.keys(WILDS) as PlaceId[];
/** What a room holds, for the fork in the road. */
export const ROOMS: Record<RoomKind, { name: string; tells: string }> = {
  fight: { name: 'A fight', tells: 'They learn from it' }, brute: { name: 'A hard fight', tells: 'New gear for whoever needs it' }, chest: { name: 'A chest', tells: 'New gear, and something for the town' },
  spring: { name: 'A spring', tells: 'Heals everyone by half' }, shrine: { name: 'A shrine', tells: 'A wild card, and the next blow is broken' }, lost: { name: 'Someone lost', tells: 'They will come home with the party' }, boss: { name: 'The boss', tells: '' },
};
/** Without a guild hall the town only knows the way to the first of them. */
export const KNOWN = 2;
/** Each time a place is cleared it comes back this much harder. */
export const STAR_LEVELS = 6;
/** Share of a villager's health a spring gives back, a quiet walk to the next room, and how a fallen one gets up. */
export const SPRING = 0.45;
export const STROLL = 0.12;
export const GETS_UP = 0.3;
/** A sack of what they find holds this much. */
export const SACK = 6;
/** What of the haul is kept when the party has to run for it. */
export const KEPT = 0.5;
