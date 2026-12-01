// Idle village golf (idle.html): one endless game of golf solitaire that powers an
// unattended village. Pure rules: no React, no storage.
//
// The village shapes each deal (day or night, its buildings, who is awake) and every
// action moves the clock: a receipt is a short bout of work, a stock draw is a long
// wait. Awake kin each own a foundation, and receipts on it are their work output.
// Kin finish shifts and hand the player cards; an idea card played as a foundation
// becomes a building that the kin put up on their own.
import { MAP_COLS, MAP_ROWS, FEATURES, GATE, SAPLING, tileIndex, tileAt } from '../../village/rules/map';

export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;
export type Element = 'wood' | 'food' | 'stone';
export const ELEMENTS: Element[] = ['wood', 'food', 'stone'];
export type Phase = 'day' | 'night';
export type KinId = 'mochi' | 'banks' | 'cir';
export type Owner = KinId | 'hearth';
export type BuildingId = 'leanto' | 'campfire' | 'woodshed' | 'rack' | 'lantern';

export interface ICard {
  id: number;
  rank: Rank;
  el: Element;
  /** Face down until uncovered (night deals). */
  hidden?: boolean;
  /** A slime: when it turns up as a column's front card, it attacks the village. */
  slime?: boolean;
}

export type HandCard =
  | { id: number; kind: 'number'; rank: Rank; el: Element }
  | { id: number; kind: 'wild' }
  | { id: number; kind: 'dig' }
  | { id: number; kind: 'peek' }
  | { id: number; kind: 'sundial' }
  | { id: number; kind: 'idea'; building: BuildingId };
export type HandKind = HandCard['kind'];
export type NewHand = HandCard extends infer T ? (T extends HandCard ? Omit<T, 'id'> : never) : never;

export interface Foundation {
  owner: Owner;
  /** Null is wild: any card can land on it. */
  top: ICard | null;
  /** Receipts toward the current shift. */
  shift: number;
  /** Ranks received most recently (oldest first), for the charter's runs. */
  recent: Rank[];
}

export interface IdeaSlot { building: BuildingId; top: ICard | null; got: Partial<Record<Element, number>> }
export interface Construction { building: BuildingId; tile: number; left: number; paid: boolean }
export interface Combat { hp: number; max: number }

export type GoalKind = 'run' | 'set' | 'chain';
export interface Goal { kind: GoalKind; n: number; done: boolean }

export interface LogLine { id: number; text: string; tone: 'good' | 'bad' | 'info' }
export type Target = { kind: 'foundation'; index: number } | { kind: 'idea' };

export interface IdleState {
  version: 1;
  seed: number;
  /** Minutes since dawn on day 1. */
  minutes: number;
  phase: Phase;
  nextId: number;
  piles: ICard[][];
  stock: ICard[];
  foundations: Foundation[];
  idea: IdeaSlot | null;
  hand: HandCard[];
  res: Record<Element, number>;
  kin: KinId[];
  buildings: { building: BuildingId; tile: number }[];
  construction: Construction | null;
  /** Ideas not yet dealt to the hand, in order. */
  ideas: BuildingId[];
  combat: Combat | null;
  chain: number;
  bestChain: number;
  freeDraws: number;
  goals: Goal[];
  /** Receipts per rank today, for the charter's sets. */
  rankCount: number[];
  deals: number;
  receipts: number;
  draws: number;
  log: LogLine[];
  /** The latest payout, for the pop over a foundation. */
  pop: { id: number; at: 'idea' | number; text: string } | null;
}

// ---------- Tuning ----------

export const DAY_MINUTES = 14 * 60;
export const CYCLE = 24 * 60;
export const DAWN_HOUR = 6;
/** Every action costs time. A receipt is a bout of work; a draw is a long wait. */
export const TIME = { receipt: 10, draw: 60, nightDrawCampfire: 40, redeal: 90 };
export const SHIFT = 6;
export const HAND_MAX = 5;
export const WILD_CHAIN = 7;
export const BUILD_MINUTES = 180;
export const DEAL = {
  day: { cols: 7, depth: 4, stock: 14 },
  night: { cols: 4, depth: 3, stock: 12 },
};
/** Chance of a slime in a deal (the second deal of a save always has one). */
export const SLIME_CHANCE = 0.35;

export interface KinDef { id: KinId; name: string; portrait: string; night: boolean; likes: Element; fights: number; gift: HandKind; giftText: string }
const ART = '/assets/runtime';
export const KIN: Record<KinId, KinDef> = {
  mochi: { id: 'mochi', name: 'Mochi', portrait: `${ART}/kin/mochi/expressions/watercolor-emojis/mochi_emoji_happy.png`,
    night: false, likes: 'food', fights: 1, gift: 'number', giftText: 'a spare card' },
  banks: { id: 'banks', name: 'Banks', portrait: `${ART}/kin/banks/expressions/charcoal-tabby/banks_emoji_happy.png`,
    night: false, likes: 'wood', fights: 2, gift: 'dig', giftText: 'a Dig' },
  cir: { id: 'cir', name: 'Cir', portrait: `${ART}/keru/cir/cir-watercolor-v1.png`,
    night: true, likes: 'stone', fights: 1, gift: 'peek', giftText: 'a Peek' },
};
export const KIN_ORDER: KinId[] = ['mochi', 'banks', 'cir'];
export const HEARTH = { name: 'Hearth', fights: 1 };

export interface BuildingDef {
  id: BuildingId;
  name: string;
  /** Receipts of each element the idea foundation needs. */
  needs: Partial<Record<Element, number>>;
  /** Stores the kin spend to build it. */
  cost: Partial<Record<Element, number>>;
  effect: string;
  /** The kin build near this tile. */
  near: { x: number; y: number };
}
export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  leanto: { id: 'leanto', name: 'Lean-to', needs: { wood: 3, food: 1 }, cost: { wood: 8 }, near: SAPLING,
    effect: 'A bed for a night owl. Cir moves in and works the night shift.' },
  campfire: { id: 'campfire', name: 'Campfire', needs: { wood: 2, food: 2 }, cost: { wood: 6 }, near: SAPLING,
    effect: 'Night draws take 40m instead of 1h, and the Hearth pays +1.' },
  woodshed: { id: 'woodshed', name: 'Woodshed', needs: { wood: 4 }, cost: { wood: 10 }, near: FEATURES.forest.node,
    effect: 'Deals hold more wood, and wood receipts pay +1.' },
  rack: { id: 'rack', name: 'Drying Rack', needs: { food: 4 }, cost: { wood: 6, food: 6 }, near: FEATURES.berries.node,
    effect: 'Deals hold more food, and food receipts pay +1.' },
  lantern: { id: 'lantern', name: 'Lantern Post', needs: { wood: 2, stone: 2 }, cost: { wood: 6, stone: 6 }, near: SAPLING,
    effect: 'Night deals get one more column, and their second row starts face up.' },
};
export const IDEA_ORDER: BuildingId[] = ['leanto', 'campfire', 'woodshed', 'lantern', 'rack'];

export const ELEMENT_NAME: Record<Element, string> = { wood: 'wood', food: 'food', stone: 'stone' };

// ---------- Helpers ----------

export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const adjacent = (a: Rank, b: Rank) => { const d = Math.abs(a - b); return d === 1 || d === 12; };
export const has = (s: IdleState, b: BuildingId) => s.buildings.some(x => x.building === b);
export const phaseAt = (minutes: number): Phase => (((minutes % CYCLE) + CYCLE) % CYCLE) < DAY_MINUTES ? 'day' : 'night';
export const dayOf = (minutes: number) => Math.floor(minutes / CYCLE) + 1;
export const awake = (s: IdleState, phase = s.phase) => s.kin.filter(k => KIN[k].night === (phase === 'night'));
export const ownerName = (o: Owner) => (o === 'hearth' ? HEARTH.name : KIN[o].name);
export const ownerFights = (o: Owner) => (o === 'hearth' ? HEARTH.fights : KIN[o].fights);
export const pileTop = (p: ICard[]) => p[p.length - 1];
export const tableauLeft = (s: IdleState) => s.piles.reduce((n, p) => n + p.length, 0);

export function clockLabel(minutes: number): string {
  const t = (DAWN_HOUR * 60 + Math.round(minutes)) % CYCLE;
  const h = Math.floor(t / 60), m = t % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function drawMinutes(s: IdleState): number {
  if (s.freeDraws > 0) return 0;
  return s.phase === 'night' && has(s, 'campfire') ? TIME.nightDrawCampfire : TIME.draw;
}

/** Resource payout for a receipt of `card` on a foundation owned by `owner`. */
export function payout(s: IdleState, owner: Owner, card: ICard): number {
  let n = 1;
  if (card.el === 'wood' && has(s, 'woodshed')) n += 1;
  if (card.el === 'food' && has(s, 'rack')) n += 1;
  if (owner !== 'hearth' && KIN[owner].likes === card.el) n *= 2;
  if (owner === 'hearth' && has(s, 'campfire')) n += 1;
  return n;
}

export const canLand = (top: ICard | null, card: { rank: Rank }) => !top || adjacent(card.rank, top.rank);

export function targetTop(s: IdleState, t: Target): ICard | null | undefined {
  if (t.kind === 'idea') return s.idea ? s.idea.top : undefined;
  const f = s.foundations[t.index];
  return f ? f.top : undefined;
}

export function canPlayPile(s: IdleState, pile: number, t: Target): boolean {
  const card = s.piles[pile] && pileTop(s.piles[pile]);
  const top = targetTop(s, t);
  return !!card && !card.hidden && !card.slime && top !== undefined && canLand(top, card);
}

/** The first foundation that takes this card (a tap plays there). Kin first, then the idea. */
export function firstTarget(s: IdleState, card: { rank: Rank }): Target | null {
  for (let i = 0; i < s.foundations.length; i++) if (canLand(s.foundations[i].top, card)) return { kind: 'foundation', index: i };
  if (s.idea && canLand(s.idea.top, card)) return { kind: 'idea' };
  return null;
}

// ---------- Mutable working copy ----------

type W = IdleState & { rand: () => number };

function work(s: IdleState): W {
  return {
    ...s, rand: rng(s.seed), piles: s.piles.map(p => p.slice()), stock: s.stock.slice(),
    foundations: s.foundations.map(f => ({ ...f, recent: f.recent.slice() })), hand: s.hand.slice(), res: { ...s.res },
    kin: s.kin.slice(), buildings: s.buildings.slice(), ideas: s.ideas.slice(), goals: s.goals.map(g => ({ ...g })),
    rankCount: s.rankCount.slice(), log: s.log.slice(), idea: s.idea ? { ...s.idea, got: { ...s.idea.got } } : null,
    construction: s.construction ? { ...s.construction } : null, combat: s.combat ? { ...s.combat } : null,
  };
}

function done(w: W): IdleState {
  const { rand, ...s } = w;
  return { ...s, seed: Math.floor(rand() * 4294967295) + 1, log: s.log.slice(-30) };
}

function say(w: W, text: string, tone: LogLine['tone'] = 'info') {
  w.log.push({ id: w.nextId++, text, tone });
}

function give(w: W, card: NewHand, why: string) {
  // Ideas never fall off a full hand: they are the village's progress.
  if (w.hand.length >= HAND_MAX && card.kind !== 'idea') { say(w, `${why}, but the hand is full.`, 'bad'); return; }
  w.hand.push({ ...card, id: w.nextId++ } as HandCard);
  say(w, `${why}: ${handName(card as HandCard)} to your hand.`, 'good');
}

export function handName(c: HandCard | NewHand): string {
  switch (c.kind) {
    case 'number': return `${rankLabel(c.rank)} of ${ELEMENT_NAME[c.el]}`;
    case 'wild': return 'Wild';
    case 'dig': return 'Dig';
    case 'peek': return 'Peek';
    case 'sundial': return 'Sundial';
    case 'idea': return `${BUILDINGS[c.building].name} idea`;
  }
}

const RANK_LABEL = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const rankLabel = (r: number) => RANK_LABEL[r] ?? String(r);

function randomRank(w: W): Rank { return (1 + Math.floor(w.rand() * 13)) as Rank; }

function elementWeights(w: W): Record<Element, number> {
  return { wood: 3 + (has(w, 'woodshed') ? 2 : 0), food: 3 + (has(w, 'rack') ? 2 : 0), stone: w.phase === 'night' ? 2 : 1 };
}

function randomElement(w: W): Element {
  const weights = elementWeights(w);
  const total = ELEMENTS.reduce((n, e) => n + weights[e], 0);
  let r = w.rand() * total;
  for (const e of ELEMENTS) { r -= weights[e]; if (r < 0) return e; }
  return 'wood';
}

function newCard(w: W, rank: Rank): ICard {
  return { id: w.nextId++, rank, el: randomElement(w) };
}

// ---------- Deals ----------

export function dealShape(s: IdleState, phase = s.phase) {
  if (phase === 'day') return { ...DEAL.day, faceUpRows: DEAL.day.depth };
  const nocturnal = awake(s, 'night').length;
  return { ...DEAL.night, cols: DEAL.night.cols + nocturnal + (has(s, 'lantern') ? 1 : 0), faceUpRows: has(s, 'lantern') ? 2 : 1 };
}

/** Who holds a foundation right now: awake kin, plus the Hearth while fewer than two are awake. */
export function owners(s: IdleState, phase = s.phase): Owner[] {
  const kin: Owner[] = awake(s, phase);
  return kin.length < 2 ? [...kin, 'hearth'] : kin;
}

function deal(w: W) {
  const shape = dealShape(w);
  const need = shape.cols * shape.depth + shape.stock + 3;
  // Shuffled ranks from as many decks as the deal needs, so the rank spread stays even.
  const ranks: Rank[] = [];
  while (ranks.length < need) for (let r = 1; r <= 13; r++) for (let k = 0; k < 4; k++) ranks.push(r as Rank);
  for (let i = ranks.length - 1; i > 0; i--) { const j = Math.floor(w.rand() * (i + 1)); [ranks[i], ranks[j]] = [ranks[j], ranks[i]]; }
  let next = 0;
  const take = () => newCard(w, ranks[next++]);
  w.piles = Array.from({ length: shape.cols }, () => Array.from({ length: shape.depth }, (_, k) => {
    const c = take();
    return k < shape.depth - shape.faceUpRows ? { ...c, hidden: true } : c;
  }));
  w.stock = Array.from({ length: shape.stock }, take);
  const previous = new Map(w.foundations.map(f => [f.owner, f]));
  w.foundations = owners(w).map(owner => ({ owner, top: take(), shift: previous.get(owner)?.shift ?? 0, recent: [] }));
  if (!w.combat && (w.deals === 1 || (w.deals > 1 && w.rand() < SLIME_CHANCE))) {
    // The slime hides one card under a column's front card.
    const col = Math.floor(w.rand() * shape.cols);
    const pile = w.piles[col];
    const at = pile.length - 2;
    pile[at] = { ...pile[at], slime: true };
  }
  w.deals += 1;
  w.chain = 0;
}

// ---------- Clock ----------

function advance(w: W, minutes: number) {
  if (minutes <= 0) return;
  const before = w.phase;
  w.minutes += minutes;
  build(w, minutes);
  const now = phaseAt(w.minutes);
  if (now === before) return;
  w.phase = now;
  if (now === 'night') {
    const sleepers = w.kin.filter(k => !KIN[k].night).map(k => KIN[k].name);
    const owls = awake(w).map(k => KIN[k].name);
    say(w, `Dusk. ${sleepers.length ? `${list(sleepers)} turn in` : 'The village quiets'}${owls.length ? `, and ${list(owls)} take${owls.length > 1 ? '' : 's'} the night shift` : ''}. The night deal is thin and dark.`);
  } else {
    say(w, `Dawn of day ${dayOf(w.minutes)}. A fresh day deal and a new charter.`, 'good');
    w.goals = rollGoals(w);
    w.rankCount = Array(14).fill(0);
    if (!w.hand.some(c => c.kind === 'idea') && !w.idea && w.ideas.length) {
      give(w, { kind: 'idea', building: w.ideas.shift()! }, 'Overnight the kin dreamt up an idea');
    }
  }
  deal(w);
}

const list = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

function afford(res: Record<Element, number>, cost: Partial<Record<Element, number>>) {
  return ELEMENTS.every(e => res[e] >= (cost[e] ?? 0));
}

/** The kin put up the planned building on their own as time passes. */
function build(w: W, minutes: number) {
  const c = w.construction;
  if (!c) return;
  const def = BUILDINGS[c.building];
  if (!c.paid) {
    if (!afford(w.res, def.cost)) return;
    for (const e of ELEMENTS) w.res[e] -= def.cost[e] ?? 0;
    c.paid = true;
    say(w, `The kin gather ${costText(def.cost)} and start the ${def.name}.`);
    return;
  }
  c.left -= minutes;
  if (c.left > 0) return;
  w.buildings.push({ building: c.building, tile: c.tile });
  w.construction = null;
  say(w, `The ${def.name} is finished. ${def.effect}`, 'good');
  if (c.building === 'leanto' && !w.kin.includes('cir')) {
    w.kin.push('cir');
    say(w, 'Cir, a night owl, moves into the Lean-to.', 'good');
  }
}

export const costText = (cost: Partial<Record<Element, number>>) =>
  ELEMENTS.filter(e => cost[e]).map(e => `${cost[e]} ${ELEMENT_NAME[e]}`).join(' and ');

/** Where the kin choose to build: the free tile closest to the building's preferred spot. */
export function siteFor(s: IdleState, building: BuildingId): number {
  const near = BUILDINGS[building].near;
  const taken = new Set([...s.buildings.map(b => b.tile), ...(s.construction ? [s.construction.tile] : [])]);
  const blocked = (x: number, y: number) => (x === SAPLING.x && y === SAPLING.y) || (x === GATE.x && y === GATE.y)
    || Object.values(FEATURES).some(f => f.node.x === x && f.node.y === y);
  let best = -1, bestScore = Infinity;
  for (let y = 0; y < MAP_ROWS; y++) for (let x = 0; x < MAP_COLS; x++) {
    const i = tileIndex(x, y);
    if (taken.has(i) || blocked(x, y)) continue;
    const score = Math.abs(x - near.x) + Math.abs(y - near.y) + (y === 0 || y === MAP_ROWS - 1 ? 0.5 : 0) + x * 0.01;
    if (score < bestScore) { best = i; bestScore = score; }
  }
  return best;
}
export { tileAt };

// ---------- Charter ----------

function rollGoals(w: W): Goal[] {
  const day = dayOf(w.minutes);
  const pool: Goal[] = [
    { kind: 'run', n: Math.min(6, 3 + Math.floor(day / 2)), done: false },
    { kind: 'set', n: Math.min(5, 3 + Math.floor(day / 3)), done: false },
    { kind: 'chain', n: Math.min(14, 7 + day), done: false },
  ];
  const skip = Math.floor(w.rand() * 3);
  return pool.filter((_, i) => i !== skip);
}

export function goalText(g: Goal): string {
  if (g.kind === 'run') return `Run of ${g.n} on one foundation`;
  if (g.kind === 'set') return `Set of ${g.n}: same rank received`;
  return `Chain of ${g.n} without a draw`;
}

/** A run: the last n ranks on one foundation step the same way each time (up or down, K-A wraps). */
export function isRun(recent: Rank[], n: number): boolean {
  if (recent.length < n) return false;
  const tail = recent.slice(-n);
  const step = (a: Rank, b: Rank) => ((b - a + 13) % 13);
  const first = step(tail[0], tail[1]);
  if (first !== 1 && first !== 12) return false;
  for (let i = 1; i < tail.length - 1; i++) if (step(tail[i], tail[i + 1]) !== first) return false;
  return true;
}

function checkGoals(w: W, f: { recent: Rank[] } | null) {
  const before = w.goals.every(g => g.done);
  for (const g of w.goals) {
    if (g.done) continue;
    const met = g.kind === 'run' ? !!f && isRun(f.recent, g.n)
      : g.kind === 'set' ? w.rankCount.some(n => n >= g.n)
        : w.chain >= g.n;
    if (met) {
      g.done = true;
      give(w, { kind: 'number', rank: randomRank(w), el: randomElement(w) }, `Charter: ${goalText(g)}`);
    }
  }
  if (!before && w.goals.every(g => g.done)) {
    for (const e of ELEMENTS) w.res[e] += 3;
    say(w, 'Charter complete! +3 of every store.', 'good');
    if (w.ideas.length) give(w, { kind: 'idea', building: w.ideas.shift()! }, 'The charter sparks an idea');
  }
}

// ---------- Actions ----------

export function newGame(seed = Date.now() % 2147483647): IdleState {
  const base: IdleState = {
    version: 1, seed, minutes: 0, phase: 'day', nextId: 1, piles: [], stock: [], foundations: [], idea: null, hand: [],
    res: { wood: 0, food: 0, stone: 0 }, kin: ['mochi', 'banks'], buildings: [], construction: null,
    ideas: IDEA_ORDER.slice(1), combat: null, chain: 0, bestChain: 0, freeDraws: 0, goals: [], rankCount: Array(14).fill(0),
    deals: 0, receipts: 0, draws: 0, log: [], pop: null,
  };
  const w = work(base);
  w.goals = rollGoals(w);
  w.hand = [
    { id: w.nextId++, kind: 'idea', building: 'leanto' },
    { id: w.nextId++, kind: 'dig' },
    { id: w.nextId++, kind: 'wild' },
  ];
  deal(w);
  say(w, 'Day 1 in Hollow. Mochi and Banks each hold a foundation: every receipt is their work.', 'info');
  return done(w);
}

/** A column's new front card turns face up; a slime that surfaces attacks. */
function uncover(w: W, pile: number) {
  const p = w.piles[pile];
  for (;;) {
    const t = pileTop(p);
    if (!t) return;
    if (t.hidden) p[p.length - 1] = { ...t, hidden: false };
    if (!t.slime) return;
    p.pop();
    startCombat(w);
  }
}

function startCombat(w: W) {
  const max = 3 + dayOf(w.minutes);
  if (w.combat) { w.combat.hp += max; w.combat.max += max; say(w, 'Another slime joins the fight!', 'bad'); return; }
  w.combat = { hp: max, max };
  say(w, `A slime oozes out of the deal and attacks the village! Receipts now strike it instead of paying (${max} HP).`, 'bad');
}

function strike(w: W, owner: Owner) {
  const c = w.combat!;
  c.hp -= ownerFights(owner);
  if (c.hp > 0) return;
  w.combat = null;
  w.res.stone += 3;
  say(w, `${ownerName(owner)} bursts the slime! +3 stone from the jelly.`, 'good');
  give(w, { kind: 'wild' }, 'The slime drops a Wild');
}

/** A card lands on a target as a receipt: pays out (or strikes the slime) and moves the clock. */
function receive(w: W, card: ICard, t: Target) {
  w.receipts += 1;
  w.chain += 1;
  w.bestChain = Math.max(w.bestChain, w.chain);
  w.rankCount[card.rank] += 1;
  let recentHolder: { recent: Rank[] } | null = null;
  if (t.kind === 'idea') {
    const slot = w.idea!;
    slot.top = card;
    const def = BUILDINGS[slot.building];
    const need = def.needs[card.el] ?? 0;
    const got = slot.got[card.el] ?? 0;
    if (got < need) slot.got[card.el] = got + 1;
    w.pop = { id: w.nextId++, at: 'idea', text: got < need ? `+1 ${ELEMENT_NAME[card.el]}` : '·' };
    if (ELEMENTS.every(e => (slot.got[e] ?? 0) >= (def.needs[e] ?? 0))) {
      w.idea = null;
      w.construction = { building: slot.building, tile: siteFor(w, slot.building), left: BUILD_MINUTES, paid: false };
      say(w, `The ${def.name} idea is complete. The kin will build it once they have ${costText(def.cost)}.`, 'good');
    }
  } else {
    const f = w.foundations[t.index];
    f.top = card;
    f.recent = [...f.recent, card.rank].slice(-8);
    recentHolder = f;
    if (w.combat) {
      w.pop = { id: w.nextId++, at: t.index, text: `−${ownerFights(f.owner)} HP` };
      strike(w, f.owner);
    } else {
      const n = payout(w, f.owner, card);
      w.res[card.el] += n;
      w.pop = { id: w.nextId++, at: t.index, text: `+${n} ${ELEMENT_NAME[card.el]}` };
    }
    f.shift += 1;
    if (f.shift >= SHIFT) {
      f.shift = 0;
      shiftDone(w, f.owner);
    }
  }
  if (w.chain % WILD_CHAIN === 0) give(w, { kind: 'wild' }, `A chain of ${w.chain}`);
  checkGoals(w, recentHolder);
}

function shiftDone(w: W, owner: Owner) {
  if (owner === 'hearth') { give(w, { kind: 'sundial' }, 'The Hearth keeps watch'); return; }
  const def = KIN[owner];
  w.res[def.likes] += 2;
  const why = `${def.name} finishes a shift (+2 ${ELEMENT_NAME[def.likes]})`;
  if (def.gift === 'number') give(w, { kind: 'number', rank: randomRank(w), el: def.likes }, why);
  else give(w, { kind: def.gift } as NewHand, why);
}

function afterReceipt(w: W) {
  if (tableauLeft(w) === 0) {
    say(w, 'Tableau cleared! The kin cheer: +2 of every store and a fresh deal.', 'good');
    for (const e of ELEMENTS) w.res[e] += 2;
    give(w, { kind: 'wild' }, 'A clean sweep');
    deal(w);
  }
  advance(w, TIME.receipt);
}

/** Play the front card of a column onto a foundation or the idea. */
export function playPile(s: IdleState, pile: number, t: Target): IdleState {
  if (!canPlayPile(s, pile, t)) return s;
  const w = work(s);
  const card = w.piles[pile].pop()!;
  uncover(w, pile);
  receive(w, card, t);
  afterReceipt(w);
  return done(w);
}

/** Turn the next stock card onto a foundation (or the idea). Costs a long wait and breaks the chain. */
export function drawTo(s: IdleState, t: Target): IdleState {
  if (targetTop(s, t) === undefined) return s;
  const w = work(s);
  if (w.stock.length === 0) {
    say(w, 'The stock is spent. The kin reshuffle for a new deal.');
    deal(w);
    advance(w, TIME.redeal);
    return done(w);
  }
  const card = w.stock.pop()!;
  if (t.kind === 'idea') w.idea!.top = card; else w.foundations[t.index].top = card;
  const minutes = drawMinutes(w);
  if (w.freeDraws > 0) w.freeDraws -= 1;
  w.draws += 1;
  w.chain = 0;
  if (w.combat) {
    const richest = ELEMENTS.reduce((a, b) => (w.res[b] > w.res[a] ? b : a));
    const eaten = Math.min(2, w.res[richest]);
    if (eaten > 0) { w.res[richest] -= eaten; say(w, `While you wait, the slime gobbles ${eaten} ${ELEMENT_NAME[richest]}.`, 'bad'); }
  }
  advance(w, minutes);
  return done(w);
}

/** Stock is empty: the stock pile becomes a redeal button. */
export function redeal(s: IdleState): IdleState {
  const w = work(s);
  say(w, 'The kin reshuffle for a new deal.');
  deal(w);
  advance(w, TIME.redeal);
  return done(w);
}

export type HandDrop = Target | { kind: 'pile'; index: number } | { kind: 'idea-slot' } | { kind: 'use' };

/** Whether a hand card can go to this drop. */
export function canUseHand(s: IdleState, cardId: number, drop: HandDrop): boolean {
  const c = s.hand.find(h => h.id === cardId);
  if (!c) return false;
  switch (c.kind) {
    case 'number': return (drop.kind === 'foundation' || drop.kind === 'idea') && (() => { const t = targetTop(s, drop); return t !== undefined && canLand(t, c); })();
    case 'wild': return (drop.kind === 'foundation' && !!s.foundations[drop.index]) || (drop.kind === 'idea' && !!s.idea);
    case 'dig': return drop.kind === 'pile' && (s.piles[drop.index]?.length ?? 0) >= 2;
    case 'peek': return drop.kind !== 'idea-slot' && s.piles.some(p => p.some(x => x.hidden));
    case 'sundial': return drop.kind !== 'idea-slot';
    case 'idea': return (drop.kind === 'idea-slot' || drop.kind === 'idea') && !s.idea;
  }
}

export function playHand(s: IdleState, cardId: number, drop: HandDrop): IdleState {
  if (!canUseHand(s, cardId, drop)) return s;
  const w = work(s);
  const c = w.hand.find(h => h.id === cardId)!;
  w.hand = w.hand.filter(h => h.id !== cardId);
  switch (c.kind) {
    case 'number': {
      receive(w, { id: w.nextId++, rank: c.rank, el: c.el }, drop as Target);
      advance(w, TIME.receipt);
      break;
    }
    case 'wild': {
      if (drop.kind === 'idea') w.idea!.top = null; else w.foundations[(drop as { index: number }).index].top = null;
      say(w, 'Wild: that foundation takes any card next.');
      break;
    }
    case 'dig': {
      const p = w.piles[(drop as { index: number }).index];
      const front = p[p.length - 1], back = p[0];
      p[0] = { ...front, hidden: false };
      p[p.length - 1] = { ...back, hidden: false };
      say(w, 'Dig: the front card and the back card of that column trade places.');
      uncover(w, (drop as { index: number }).index);
      break;
    }
    case 'peek': {
      w.piles = w.piles.map(p => p.map(x => (x.hidden ? { ...x, hidden: false } : x)));
      say(w, 'Peek: every face-down card turns up.');
      break;
    }
    case 'sundial': {
      w.freeDraws += 1;
      say(w, 'Sundial: your next draw takes no time.');
      break;
    }
    case 'idea': {
      w.idea = { building: c.building, top: null, got: {} };
      say(w, `The ${BUILDINGS[c.building].name} idea is on the table. Receipts of the right kinds build it up.`);
      break;
    }
  }
  return done(w);
}

/** Return the idea on the table to the hand (its progress is lost). */
export function shelveIdea(s: IdleState): IdleState {
  if (!s.idea || s.hand.length >= HAND_MAX) return s;
  const w = work(s);
  w.hand.push({ id: w.nextId++, kind: 'idea', building: w.idea!.building });
  w.idea = null;
  return done(w);
}

// ---------- Saves ----------

export function validSave(x: unknown): x is IdleState {
  const s = x as IdleState;
  return !!s && s.version === 1 && Array.isArray(s.piles) && Array.isArray(s.foundations) && Array.isArray(s.hand)
    && typeof s.minutes === 'number' && !!s.res && Array.isArray(s.goals);
}

// ---------- Ctrl auto-solve ----------

export interface Receipt { pile: number; target: Target }

const targetsOf = (s: IdleState): Target[] => [
  ...s.foundations.map((_, index) => ({ kind: 'foundation' as const, index })),
  ...(s.idea ? [{ kind: 'idea' as const }] : []),
];

/** The receipts a planning node can make: known (face-up) front cards onto any target, one per distinct target rank. */
function receiptOptions(s: IdleState): Receipt[] {
  const out: Receipt[] = [];
  const targets = targetsOf(s);
  for (let pile = 0; pile < s.piles.length; pile++) {
    const seen = new Set<string>();
    for (const target of targets) {
      if (!canPlayPile(s, pile, target)) continue;
      const top = targetTop(s, target);
      // Kin foundations with the same top are interchangeable for the search, except for payout (scored below).
      const key = `${target.kind}:${top ? top.rank : '*'}:${target.kind === 'foundation' ? payout(s, s.foundations[target.index].owner, pileTop(s.piles[pile])) : 0}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ pile, target });
    }
  }
  return out;
}

/** Pure planning step: the card moves, nothing else (no clock, no redeals, no slime). */
function planApply(s: IdleState, m: Receipt): IdleState {
  const piles = s.piles.slice();
  const pile = piles[m.pile].slice();
  // A face-down card uncovered here stays unknown to the planner, so the line stops at it.
  const card = pile.pop()!;
  piles[m.pile] = pile;
  if (m.target.kind === 'idea') return { ...s, piles, idea: { ...s.idea!, top: card } };
  const foundations = s.foundations.slice();
  foundations[m.target.index] = { ...foundations[m.target.index], top: card };
  return { ...s, piles, foundations };
}

const planKey = (s: IdleState) => s.piles.map(p => { const t = pileTop(p); return t ? `${t.id}${t.hidden || t.slime ? 'x' : ''}` : '-'; }).join(',')
  + '/' + s.foundations.map(f => f.top?.rank ?? '*').join(',') + '/' + (s.idea ? s.idea.top?.rank ?? '*' : '');

/**
 * The best known legal sequence of tableau receipts: the longest chain of face-up front
 * cards (never stock draws or hand cards), preferring receipts that pay more. Bounded so it
 * stays instant on a 7-column deal with three foundations.
 */
export function planReceipts(s: IdleState, limit = 12, budget = 6000): Receipt[] {
  type Line = { moves: Receipt[]; pay: number };
  const memo = new Map<string, Line>();
  let nodes = 0;
  const value = (node: IdleState, m: Receipt) => {
    const card = pileTop(node.piles[m.pile]);
    if (m.target.kind === 'idea') {
      const need = BUILDINGS[node.idea!.building].needs[card.el] ?? 0;
      return (node.idea!.got[card.el] ?? 0) < need ? 3 : 0.5;
    }
    return payout(node, node.foundations[m.target.index].owner, card);
  };
  // Longest line first; among equally long lines, the one that pays more.
  const better = (a: Line, b: Line) => a.moves.length > b.moves.length || (a.moves.length === b.moves.length && a.pay > b.pay);
  const search = (node: IdleState, remaining: number): Line => {
    if (remaining === 0 || nodes > budget) return { moves: [], pay: 0 };
    const key = `${remaining}|${planKey(node)}`;
    const known = memo.get(key);
    if (known) return known;
    nodes += 1;
    let best: Line = { moves: [], pay: 0 };
    for (const m of receiptOptions(node)) {
      const rest = search(planApply(node, m), remaining - 1);
      const line = { moves: [m, ...rest.moves], pay: rest.pay + value(node, m) };
      if (better(line, best)) best = line;
    }
    memo.set(key, best);
    return best;
  };
  return search(s, limit).moves;
}
