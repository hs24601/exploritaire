// Every number and place in Belltown. Tune here, then run tools/belltown-sim.ts.
export type Tile = [x: number, z: number];

/* ---------- The bell ---------- */
/** How many circles of the town there are. The bell is heard one further out each time it is raised. */
export const CENTRE: Tile = [17, 6];
export const RINGS = 3;
/** How far from the bell each circle of the town lies, for drawing the sound. */
export const RING_FAR = [0, 6.4, 10, 14] as const;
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
/** What can be had by hand before there is a place to work it: berries in the meadow, a fallen tree, loose boulders. One person can work at each, until the first building of its trade stands. */
export const LAND: Record<'food' | 'wood' | 'stone', number> = { food: 90, wood: 91, stone: 92 };
export const LAND_AT: Record<number, Tile> = { 90: [23.3, 7.7], 91: [10.7, 7.7], 92: [20.2, -0.9] };
export const gap = (a: Tile, b: Tile) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const NEIGHBOURS: number[][] = LOTS.map(({ at }, i) => LOTS.flatMap((lot, j) => (i !== j && gap(at, lot.at) <= NEAR ? [j] : [])));

/* ---------- Goods and buildings ---------- */
export const GOODS = ['food', 'wood', 'stone'] as const;
export type Good = typeof GOODS[number];
/** Places where people look after one another, rather than make things. */
export type House = 'tavern' | 'tailor' | 'workshop' | 'school' | 'clinic' | 'guild' | 'drill';
export type Kind = 'cottage' | 'garden' | 'woodlot' | 'yard' | 'kitchen' | 'chime' | 'lanterns' | 'smithy' | 'tower' | House;
export interface Plan { name: string; wood: number; stone: number; work: number; /** People who can work here at once. */ jobs: number; makes?: Good; beds?: number; tells: string }
export const PLANS: Record<Kind, Plan> = {
  cottage: { name: 'Cottage', wood: 84, stone: 0, work: 72, jobs: 0, beds: 4, tells: 'Beds for 4' },
  garden: { name: 'Garden', wood: 60, stone: 0, work: 56, jobs: 2, makes: 'food', tells: '2 grow food' },
  woodlot: { name: 'Woodlot', wood: 48, stone: 0, work: 48, jobs: 2, makes: 'wood', tells: '2 cut wood' },
  yard: { name: 'Stone yard', wood: 84, stone: 0, work: 64, jobs: 2, makes: 'stone', tells: '2 cut stone' },
  kitchen: { name: 'Kitchen', wood: 96, stone: 84, work: 96, jobs: 0, tells: 'Gardens next door give double' },
  chime: { name: 'Chime', wood: 48, stone: 96, work: 72, jobs: 0, tells: 'Passes the bell on next door' },
  lanterns: { name: 'Lanterns', wood: 84, stone: 60, work: 72, jobs: 0, tells: 'One more stock card in the evening' },
  smithy: { name: 'Smithy', wood: 84, stone: 108, work: 88, jobs: 0, tells: 'Better gear for travellers each dawn' },
  tavern: { name: 'Tavern', wood: 144, stone: 60, work: 144, jobs: 0, tells: 'A new streak has a head start' },
  tailor: { name: 'Tailor', wood: 120, stone: 48, work: 128, jobs: 0, tells: 'Better clothes each dawn' },
  workshop: { name: 'Workshop', wood: 144, stone: 96, work: 152, jobs: 0, tells: 'Streak rewards come sooner' },
  school: { name: 'School', wood: 168, stone: 132, work: 192, jobs: 0, tells: 'Everyone learns faster' },
  clinic: { name: 'Clinic', wood: 144, stone: 168, work: 192, jobs: 0, tells: 'Rested people: one more stock card' },
  guild: { name: 'Guild hall', wood: 192, stone: 156, work: 216, jobs: 0, tells: 'A wild card at every dawn' },
  drill: { name: 'Drill yard', wood: 156, stone: 108, work: 168, jobs: 0, tells: 'Parties hit harder' },
  tower: { name: 'Bell tower', wood: 600, stone: 360, work: 900, jobs: 0, tells: 'The bell carries further' },
};
/** The second time the tower is raised it is built of stone. */
export const GREAT: Plan = { ...PLANS.tower, name: 'Great bell', wood: 1800, stone: 2400, work: 6000, tells: 'The whole valley hears the bell' };
/** How many people the town needs before it dreams of a taller bell. */
export const TOWER_AT = [0, 14, 27] as const;
export const MOST: Partial<Record<Kind, number>> = { garden: 3, woodlot: 2, yard: 2, kitchen: 1, chime: 1, lanterns: 1, smithy: 1, tavern: 1, tailor: 1, workshop: 1, school: 1, clinic: 1, guild: 1, drill: 1 };
/** These can be raised once: the same plan dropped on one that stands gives it as much again. */
export const RAISES: Kind[] = ['cottage', 'garden', 'woodlot', 'yard'];
export const TALLEST = 2;
/** Each further one of a kind costs this much more, and so does everything as the town fills up. */
export const DEARER = 0.36;
export const GROWN = 0.36;

/* ---------- Looking after one another ---------- */
/** What a town is called as it grows up: how many people that takes, how many houses, and which houses it dreams of from then on. */
export interface Age { name: string; folk: number; houses: number; opens: House[] }
export const AGES: Age[] = [{ name: 'Camp', folk: 0, houses: 0, opens: [] }, { name: 'Hamlet', folk: 8, houses: 0, opens: ['tavern', 'tailor', 'workshop'] }, { name: 'Village', folk: 13, houses: 2, opens: ['guild', 'school', 'clinic', 'drill'] }, { name: 'Town', folk: 22, houses: 5, opens: [] }];
/** Each house has one keeper, who lives for it: what it does for everyone, and what sort of person keeps it best. */
export const HOUSES: Record<House, { love: Love; gives: string }> = {
  tavern: { love: 'care', gives: 'Morale' }, tailor: { love: 'care', gives: 'Clothes' }, workshop: { love: 'build', gives: 'Work' }, school: { love: 'care', gives: 'Education' },
  clinic: { love: 'care', gives: 'Health' }, guild: { love: 'roam', gives: 'Exploration' }, drill: { love: 'roam', gives: 'Combat' },
};
export const isHouse = (kind: Kind): kind is House => kind in HOUSES;
/** How many cards sooner each reward of a streak comes, by how well the workshop is kept. */
export const SOONER: [number, number, number][] = [[0, 0, 0], [1, 1, 2], [1, 2, 3], [1, 2, 4]];

/* ---------- What people love ---------- */
/** A trade, looking after others, or the road out of town. */
export type Love = Trade | 'care' | 'roam';
export const LOVES: Love[] = ['food', 'wood', 'stone', 'build', 'care', 'roam'];
/** Of every hundred people, how many love each. */
export const TASTES: Record<Love, number> = { food: 18, wood: 17, stone: 17, build: 18, care: 16, roam: 14 };
/** Shifts at something before someone knows it is what they love. */
export const KNOWN_AFTER = 1;
/** What it adds to do what you love, for each step of skill, for each step of clothes that suit the work, and to have a friend in line. */
export const LOVED = 0.4;
export const DEFT = 0.15;
export const DRESSED = 0.15;
export const FRIEND = 0.15;
/** Shifts at one thing for each step of skill in it. */
export const SKILLS = [2, 5, 9] as const;
/** Clothes come in three steps. The tailor asks this much food and wood for each. */
export const FINEST = 3;
export const CLOTH = 30;
/** From this share of contented people, one more traveller stops here each night. */
export const GLAD = 0.6;

/* ---------- Shifts ---------- */
/** What a card can be loaded with: something for the store, or a day's building. */
export type Trade = Good | 'build';
export const TRADES: Trade[] = ['food', 'wood', 'stone', 'build'];
/** Shifts in a day, and the stock cards that go with each. */
export const SHIFTS = 3;
export const PULLS = 2;
/** What each villager adds to every card: with five people about, a card holds five. What they love, know and wear comes on top. */
export const LOAD = 1;
/** Up to this many, everyone lines up together. A bigger town takes turns: half of it lines up while the other half works. */
export const FEW = 5;
/** Someone whose place is out of earshot, and someone who went to bed hungry, brings this share of it. */
export const FAR = 0.5;
export const HUNGRY = 0.5;
/** A garden beside a kitchen gives this many times as much; a relic or a better tool adds a share. */
export const KITCHEN = 2;
export const BETTER = 0.25;
/** A shift is worked off in about as many steps as it had cards, within these limits, so the town is busy for as long as the next one takes to play. */
export const STEPS = 28;
export const stepsFor = (cards: number) => Math.max(STEPS, Math.min(84, Math.round(cards * 0.9)));

/* ---------- Master cards ---------- */
/** A trade in good hands puts cards in the deal that pay for playing well.
 *  crop: worth more with every card already played this shift. trunk: falls to the right and doubles the next card there. keystone: worth more the longer the streak. joint: double if the card before it was building too. */
export type Feat = 'crop' | 'trunk' | 'keystone' | 'joint';
export const FEATS: Record<Trade, { feat: Feat; name: string; tells: string }> = {
  food: { feat: 'crop', name: 'Prize crop', tells: 'Worth more with every card you play before it' }, wood: { feat: 'trunk', name: 'Great trunk', tells: 'Falls to the right and doubles the next card there' },
  stone: { feat: 'keystone', name: 'Keystone', tells: 'Worth more the longer your streak is' }, build: { feat: 'joint', name: 'Fine joint', tells: 'Pays double if the card before it was building too' },
};
/** The step of skill that makes a master, the share of a trade's cards each one turns, and the most it can come to. A workplace that has been raised counts as one more. */
export const MASTER = 2;
export const FEAT_EACH = 0.14;
export const FEAT_MOST = 0.42;
/** A crop gains this share for each card of the shift. A keystone pays its plain worth at this streak, twice that at twice the streak. Neither goes past FULLEST times. */
export const RIPENS = 0.12;
export const SPAN = 4;
export const FULLEST = 4;

/* ---------- What a streak brings ---------- */
export const STREAK_STEPS = [4, 9, 16] as const;
/** 1 plain, 2 silver, 3 gold, 4 prism. */
export const powerOf = (run: number, steps: readonly number[] = STREAK_STEPS) => 1 + steps.filter(step => run >= step).length;
/** Every token collected counts this many times. */
export const TIMES = [0, 1, 2, 3, 4] as const;
/** The second step of a streak also turns up a wild card, and the third finds something new. A streak that has used a wild card does not bring another, or they would feed themselves. */
export const HAND = 3;
export type Find = 'kitchen' | 'chime' | 'lanterns' | 'smithy' | 'hoes' | 'axes' | 'chisels' | 'pulleys' | 'rope';
export const FINDS: Record<Find, { name: string; tells: string; /** A building it adds to the plans. */ plan?: Kind; /** Whose cards hold more. */ helps?: Trade }> = {
  kitchen: { name: 'Kitchen', tells: 'Gardens next door give double', plan: 'kitchen' }, chime: { name: 'Chime', tells: 'Passes the bell on next door', plan: 'chime' },
  hoes: { name: 'Sharper hoes', tells: 'Food cards hold more', helps: 'food' }, axes: { name: 'Sharper axes', tells: 'Wood cards hold more', helps: 'wood' }, pulleys: { name: 'Pulleys', tells: 'Building cards hold more', helps: 'build' }, chisels: { name: 'Sharper chisels', tells: 'Stone cards hold more', helps: 'stone' },
  lanterns: { name: 'Lanterns', tells: 'One more stock card in the evening', plan: 'lanterns' }, rope: { name: 'A longer rope', tells: 'One more stock card every shift' }, smithy: { name: 'Smithy', tells: 'Better gear for travellers each dawn', plan: 'smithy' },
};

/* ---------- Work ---------- */
/** The store holds this much of each, and as much again for every step the bell has risen. */
export const STORE = 480;
/** What one person eats in the evening. */
export const SUPPER = 20;
/** What one builder carries at a time. */
export const CARRY = 3;
/** With nothing in the store, builders look for it themselves, this many times slower. */
export const FORAGE = 2;
export const SITES = 3;
/** Share of the town that builds while there is something to build. */
export const CREW = 0.4;
/** Steps the town waits for you to pick a plan before it starts one itself. */
export const PATIENCE = 10;

/* ---------- The opening ---------- */
/** Hero starts alone. These four are on the road, by their place in the list of names, in the order the corner shows them. Each has a trade, and each comes with their own supper. */
export const ROAD_FOLK = [3, 2, 4, 1];
/** Every bell of the opening brings one of them, and another if the shift had a streak of the second step. The player picks who. */
export const CALLS = [1, 2] as const;
/** What the town would like once all five are there. */
export const FIRST_PLANS: Kind[] = ['garden', 'woodlot', 'cottage'];
/** How many can sleep round the fire. */
export const FIRESIDE = 5;

/* ---------- The day ---------- */
export const DAWN = 6 * 60;
export const DUSK = 20 * 60;
/** Newcomers at dawn, by how good the day's best streak was. */
export const COMERS = [0, 2, 3, 4, 5] as const;
/** As many as the valley has room for. */
export const FULL = 40;

/* ---------- The table ---------- */
export const GRAIN = 0.36;

/* ---------- People ---------- */
export const NAMES = ['Hero', 'Banks', 'Fern', 'Tam', 'Juniper', 'Oslo', 'Wren', 'Biscuit', 'Moss', 'Pip', 'Clove', 'Rook', 'Tansy', 'Bram', 'Olive', 'Fig', 'Hazel', 'Dot', 'Sorrel', 'Finch', 'Maple', 'Otis', 'Ivy', 'Bean', 'Teasel', 'Clem', 'Nettle', 'Sage', 'Plum', 'Rye', 'Poppy', 'Ash'];
/** Painted coats: Hero and Banks keep their own, everyone else wears another. */
export const COATS = 7;
