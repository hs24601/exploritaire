import { foundationTop, legalPlays, play, rng, shuffledDeck, type Card, type Pile, type Rank, type Run } from './golf';
import { findReceiptDeal, hasReceiptSequences } from '../../components/receiptDeal';

export type SurfaceId = 'forest' | 'berries' | 'quarry';
export type ResourceId = 'lumber' | 'food' | 'stone';

export interface SurfaceDef {
  id: SurfaceId;
  name: string;
  skill: string;
  resource: ResourceId;
  /** One-line rule twist, shown on the surface panel. */
  twist: string;
  layout: 'columns' | 'grid' | 'shafts';
  locations: [LocationDef, LocationDef];
  deal: (seed: number, location?: 0 | 1) => Run;
}

export interface LocationDef { name: string; note: string; masteryNeeded: number; /** Overrides the surface twist here. */ twist?: string }

const WRAP = true;

function baseRun(piles: Pile[], stock: Card[], fellBonus = 0): Run {
  const first = stock.pop()!;
  return {
    piles, stock, wrap: WRAP, foundation: [{ ...first, unripe: false, hidden: false }],
    receipts: 0, earned: 0, bonus: 0, draws: 0, chain: 0, bestChain: 0, felled: 0, fellBonus,
  };
}

const qualifies = (run: Run) => hasReceiptSequences(run, state => legalPlays(state).map(pile => play(state, pile)));

function qualifyingDeal(deal: SurfaceDef['deal']): SurfaceDef['deal'] {
  return (seed, location) => {
    const next = rng(seed ^ 0x527ac821);
    let candidateSeed = seed;
    return findReceiptDeal(() => {
      const run = deal(candidateSeed, location);
      candidateSeed = Math.floor(next() * 0x7fffffff);
      return run;
    }, qualifies, run => {
      const start = foundationTop(run)!.rank;
      // Two playable copies of each successive rank give four distinct four-card paths.
      const piles = run.piles.map((pile, index) => {
        if (index >= 4) return pile;
        const cards = pile.cards.slice();
        cards[cards.length - 1] = { ...cards[cards.length - 1], rank: ((start + index % 2) % 13 + 1) as Rank,
          hidden: false, leafCovered: false, unripe: false };
        return { ...pile, cards };
      });
      return { ...run, piles };
    });
  };
}

/** Forest, Birch Stand: 7 birches, a trunk of BIRCH_DEPTH logs under a face-up crown of BIRCH_CROWN cards.
 *  Each log pays as it's cut. Clearing a trunk fells the birch (+FELL_BONUS) left or right, and its crown
 *  lands on the neighbour's column on that side: more cards to chain, but it buries that tree's progress. */
export const BIRCH_COLUMNS = 7;
export const BIRCH_DEPTH = 3;
export const BIRCH_CROWN = 2;
export const FELL_BONUS = 2;
/** Forest, Old Oaks: 8 columns of 4 logs; each two adjacent columns are one tree (4 trees).
 *  A column pays its lumber only when it's finished; finishing both columns fells the tree for a bundle. */
export const OAK_COLUMNS = 8;
export const OAK_DEPTH = 4;
export const OLD_OAK_FELL_BONUS = 5;
/** Deepest forest deal, for layout. */
export const FOREST_DEPTH = Math.max(BIRCH_DEPTH, OAK_DEPTH);
function dealForest(seed: number, location: 0 | 1 = 0): Run {
  const ranks = shuffledDeck(rng(seed));
  let id = 0;
  const card = (rank: Rank): Card => ({ id: id++, rank, yield: 1 });
  const oaks = location === 1;
  const piles: Pile[] = Array.from({ length: oaks ? OAK_COLUMNS : BIRCH_COLUMNS },
    (_, i) => (oaks ? { cards: [] as Card[], tree: i >> 1, held: 0 } : { cards: [] as Card[], crown: [] as Card[] }));
  for (let row = 0; row < (oaks ? OAK_DEPTH : BIRCH_DEPTH); row++) for (const p of piles) p.cards.push(card(ranks.pop()!));
  if (!oaks) for (let k = 0; k < BIRCH_CROWN; k++) for (const p of piles) p.crown!.push({ ...card(ranks.pop()!), branch: true });
  return baseRun(piles, ranks.map(card), oaks ? OLD_OAK_FELL_BONUS : FELL_BONUS);
}

/** Berry patch: 3x3 bushes of 4. Picking a neighbour reveals a blocked berry. */
export const BERRY_DEPTH = 4;
export const LEAF_COVER_CHANCE = 0.3;
export const THICKET_UNRIPE_CHANCE = 0.5;
const GRID_NEIGHBOURS = [[1, 3], [0, 2, 4], [1, 5], [0, 4, 6], [1, 3, 5, 7], [2, 4, 8], [3, 7], [4, 6, 8], [5, 7]];
function dealBerries(seed: number, location: 0 | 1 = 0): Run {
  const rand = rng(seed);
  const ranks = shuffledDeck(rand);
  let id = 0;
  const piles: Pile[] = GRID_NEIGHBOURS.map(n => ({ cards: [] as Card[], neighbours: n }));
  for (let row = 0; row < BERRY_DEPTH; row++) for (const p of piles) p.cards.push({ id: id++, rank: ranks.pop()!, yield: location ? 2 : 1,
    ...(location ? { unripe: rand() < THICKET_UNRIPE_CHANCE } : { leafCovered: rand() < LEAF_COVER_CHANCE }) });
  // The centre bush always starts with a pickable berry.
  const centre = piles[4].cards;
  centre[centre.length - 1] = { ...centre[centre.length - 1], ...(location ? { unripe: false } : { leafCovered: false }) };
  return baseRun(piles, ranks.map(rank => ({ id: id++, rank, yield: 1 })));
}

/** Quarry: 6 shafts of 5, face-down below the surface; deeper rock pays more. */
export const QUARRY_SHAFTS = 6;
export const QUARRY_DEPTH = 5;
/** Yield by depth, surface first. */
export const DEPTH_YIELD = [1, 1, 2, 2, 3];
export const DEEP_SEAM_YIELD = [1, 2, 2, 3, 4];
function dealQuarry(seed: number, location: 0 | 1 = 0): Run {
  const ranks = shuffledDeck(rng(seed));
  let id = 0;
  const piles: Pile[] = Array.from({ length: QUARRY_SHAFTS }, () => ({ cards: [] as Card[] }));
  // Deal deepest first so the surface card ends on top.
  for (let depth = QUARRY_DEPTH - 1; depth >= 0; depth--) {
    for (const p of piles) p.cards.push({ id: id++, rank: ranks.pop()!, yield: (location ? DEEP_SEAM_YIELD : DEPTH_YIELD)[depth], hidden: depth > 0 });
  }
  return baseRun(piles, ranks.map(rank => ({ id: id++, rank, yield: 1 })));
}

export const SURFACES: Record<SurfaceId, SurfaceDef> = {
  forest: { id: 'forest', name: 'Forest', skill: 'Forestry', resource: 'lumber', layout: 'columns', deal: qualifyingDeal(dealForest),
    locations: [{ name: 'Birch Stand', note: 'Light timber', masteryNeeded: 1 },
      { name: 'Old Oaks', note: 'Two-column trees', masteryNeeded: 3,
        twist: `Two columns make a tree. A column pays only once it's finished; finish both to fell the tree for +${OLD_OAK_FELL_BONUS}.` }],
    twist: `Clear a trunk to fell the birch for +${FELL_BONUS}. Choose which way it falls: its crown lands on the tree beside it.` },
  berries: { id: 'berries', name: 'Berry Patch', skill: 'Foraging', resource: 'food', layout: 'grid', deal: qualifyingDeal(dealBerries),
    locations: [{ name: 'Sunny Hedge', note: 'Berries hide under leaves', masteryNeeded: 1 },
      { name: 'Bramble Thicket', note: 'Greener, 2 food a berry', masteryNeeded: 3, twist: 'Green berries ripen when a bush beside them is picked.' }],
    twist: 'Pick a berry to brush aside leaves on neighbouring bushes and reveal the berries underneath.' },
  quarry: { id: 'quarry', name: 'Quarry', skill: 'Mining', resource: 'stone', layout: 'shafts', deal: qualifyingDeal(dealQuarry),
    locations: [{ name: 'Rubble Pit', note: 'Shallow stone', masteryNeeded: 1 }, { name: 'Deep Seam', note: 'Richer at depth', masteryNeeded: 3 }],
    twist: 'Rock is hidden until you dig to it. Deeper rock pays more.' },
};

export const SURFACE_ORDER = ['forest', 'berries'] as const;
