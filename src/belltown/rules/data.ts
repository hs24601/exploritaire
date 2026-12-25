// Every number and place in Belltown. Tune here, then run tools/belltown-sim.ts.
export type Tile = [x: number, z: number];

/* ---------- The bell ---------- */
/** One card is one ring of the bell. How far it carries depends on the streak, and on how tall the bell stands. */
export const CENTRE: Tile = [17, 6];
export const RINGS = 3;
/** How far from the bell each circle of the town lies, for drawing the sound. */
export const RING_FAR = [0, 6.4, 10, 14] as const;
/** How many things each person who hears it does: plain, silver, gold, prism. */
export const DEEDS = [0, 1, 1, 2, 3] as const;
/** How far a chime passes the ring on, and how close two places must be to help each other. */
export const NEAR = 5.6;

/* ---------- The land ---------- */
export interface Lot { at: Tile; ring: number }
const around = (ring: number, far: number, angles: number[]): Lot[] => angles.map((deg, i) => {
  const a = deg * Math.PI / 180, r = far + (i % 2 ? 0.3 : -0.2);
  return { at: [CENTRE[0] + Math.sin(a) * r, CENTRE[1] - Math.cos(a) * r] as Tile, ring };
});
/** Three circles of lots round the green, clear of the south road and the pond. Degrees run clockwise from north. */
export const LOTS: Lot[] = [...around(1, 4.8, [28, 80, 132, 228, 280, 332]), ...around(2, 8.4, [4, 48, 90, 126, 157, 203, 234, 270, 312]), ...around(3, 12.2, [22, 108, 136, 224, 252, 280, 308, 336])];
export const POND = { x: 30.4, y: 0.6, rx: 4.4, ry: 2.9 };
/** Travellers come up from the south. */
export const GATE: Tile = [17.4, 21];
export const gap = (a: Tile, b: Tile) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const NEIGHBOURS: number[][] = LOTS.map(({ at }, i) => LOTS.flatMap((lot, j) => (i !== j && gap(at, lot.at) <= NEAR ? [j] : [])));

/* ---------- Goods and buildings ---------- */
export const GOODS = ['food', 'wood', 'stone'] as const;
export type Good = typeof GOODS[number];
export type Kind = 'cottage' | 'garden' | 'woodlot' | 'yard' | 'kitchen' | 'chime' | 'lanterns' | 'smithy' | 'tower';
export interface Plan { name: string; wood: number; stone: number; work: number; /** People who can work here at once. */ jobs: number; makes?: Good; beds?: number; tells: string }
export const PLANS: Record<Kind, Plan> = {
  cottage: { name: 'Cottage', wood: 14, stone: 0, work: 18, jobs: 0, beds: 4, tells: 'Beds for 4' },
  garden: { name: 'Garden', wood: 10, stone: 0, work: 14, jobs: 2, makes: 'food', tells: '2 grow food' },
  woodlot: { name: 'Woodlot', wood: 8, stone: 0, work: 12, jobs: 2, makes: 'wood', tells: '2 cut wood' },
  yard: { name: 'Stone yard', wood: 14, stone: 0, work: 16, jobs: 2, makes: 'stone', tells: '2 cut stone' },
  kitchen: { name: 'Kitchen', wood: 16, stone: 14, work: 24, jobs: 0, tells: 'Gardens next door give double' },
  chime: { name: 'Chime', wood: 8, stone: 16, work: 18, jobs: 0, tells: 'Passes the bell on next door' },
  lanterns: { name: 'Lanterns', wood: 14, stone: 10, work: 18, jobs: 0, tells: 'The day lasts an hour longer' },
  smithy: { name: 'Smithy', wood: 14, stone: 18, work: 22, jobs: 0, tells: 'Better gear for travellers each dawn' },
  tower: { name: 'Bell tower', wood: 80, stone: 50, work: 150, jobs: 0, tells: 'The bell carries further' },
};
/** The second time the tower is raised it is built of stone. */
export const GREAT: Plan = { ...PLANS.tower, name: 'Great bell', wood: 220, stone: 300, work: 1000, tells: 'The whole valley hears the bell' };
/** How many people the town needs before it dreams of a taller bell. */
export const TOWER_AT = [0, 11, 23] as const;
export const MOST: Partial<Record<Kind, number>> = { garden: 4, woodlot: 3, yard: 3, kitchen: 2, chime: 2, lanterns: 2, smithy: 1 };
/** These can be raised once: the same plan dropped on one that stands gives it as much again. */
export const RAISES: Kind[] = ['cottage', 'garden', 'woodlot', 'yard'];
export const TALLEST = 2;
/** Each further one of a kind costs this much more, and so does everything as the town fills up. */
export const DEARER = 0.3;
export const GROWN = 0.25;

/* ---------- Work ---------- */
/** Things done for one load, and how much is in it. */
export const CYCLE: Record<Good, number> = { food: 4, wood: 3, stone: 3 };
export const YIELD: Record<Good, number> = { food: 2, wood: 2, stone: 2 };
/** The store holds this much of each, and as much again for every step the bell has risen. */
export const STORE = 60;
/** What one person eats in the evening. */
export const SUPPER = 3;
/** What one builder carries at a time. */
export const CARRY = 2;
/** With nothing in the store, builders look for it themselves, this many times slower. */
export const FORAGE = 3;
export const SITES = 3;
/** Share of the town that builds while there is something to build. */
export const CREW = 0.4;
/** Cards the town waits for you to pick a plan before it starts one itself. */
export const PATIENCE = 10;

/* ---------- The day ---------- */
export const DAWN = 6 * 60;
export const DUSK = 20 * 60;
export const CARD_TIME = 12;
export const DRAW_TIME = 30;
/** Newcomers at dawn, by how good the day's best streak was. */
export const COMERS = [0, 2, 3, 4, 5] as const;
/** As many as the valley has room for. */
export const FULL = 40;

/* ---------- The table ---------- */
export const GRAIN = 0.36;
export const STREAK_STEPS = [4, 9, 16] as const;
export const powerOf = (run: number) => 1 + STREAK_STEPS.filter(step => run >= step).length;

/* ---------- People ---------- */
export const NAMES = ['Hero', 'Banks', 'Fern', 'Tam', 'Juniper', 'Oslo', 'Wren', 'Biscuit', 'Moss', 'Pip', 'Clove', 'Rook', 'Tansy', 'Bram', 'Olive', 'Fig', 'Hazel', 'Dot', 'Sorrel', 'Finch', 'Maple', 'Otis', 'Ivy', 'Bean', 'Teasel', 'Clem', 'Nettle', 'Sage', 'Plum', 'Rye', 'Poppy', 'Ash'];
/** Painted coats: Hero and Banks keep their own, everyone else wears another. */
export const COATS = 7;
