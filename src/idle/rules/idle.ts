import { arrangeReceiptTops, findReceiptDeal, hasColumnReceiptSequences } from '../../components/receiptDeal';

// Idle village golf (idle.html): golf solitaire that powers an unattended village. Pure rules.
//
// Worksites are siloed (Eric, 2026-12-01): each deal holds one site's cards only, and the
// kin crewing that site are its foundations. The kin choose their own work at dawn, from
// stores, likes, skills, friends, weather and what the village wants to build. A shift runs
// on a stock budget (kin stamina and skill, site, buildings, weather, crew combos); when no
// card can move, the crew's daylight is used up and the table moves on
// to the next site by itself. Time passes in these chunks, not per receipt. Long runs pay
// more; dead deals end early. Kin level up a trait at each site from the receipts they make.
import { FEATURES, MAP_COLS, MAP_ROWS, SAPLING, GATE, tileIndex, tileAt, isGate, isSapling, fogged } from '../../village/rules/map';
import type { GridCard, GridState } from '../../book/gridTableau.js';

export const OPENING_RECEIPTS = 22;
export const CIR_CONSTELLATION_ART = `${import.meta.env.BASE_URL}assets/runtime/keru/cir/cir-phoenix-gather-still-v5.png`;
export interface StellarOpening { state: GridState; cards: Record<string, GridCard>; receipts: number }

export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;
export type SiteId = 'berries' | 'forest' | 'pond' | 'quarry';
export type Resource = 'wood' | 'food' | 'stone';
export const RESOURCES: Resource[] = ['wood', 'food', 'stone'];
export type Phase = 'day' | 'night';
export type KinId = 'mochi' | 'banks' | 'cir';
export type BuildingId = 'leanto' | 'campfire' | 'woodshed' | 'rack' | 'lantern';
export type Weather = 'sun' | 'rain' | 'wind';

export interface ICard { id: number; rank: Rank; site: SiteId; hidden?: boolean; slime?: boolean }

export type HandCard =
  | { id: number; kind: 'hero' }
  | { id: number; kind: 'cir' }
  | { id: number; kind: 'number'; rank: Rank }
  | { id: number; kind: 'wild' }
  | { id: number; kind: 'dig' }
  | { id: number; kind: 'peek' }
  | { id: number; kind: 'stock' }
  | { id: number; kind: 'idea'; building: BuildingId };
export type HandKind = HandCard['kind'];
export type NewHand = HandCard extends infer T ? (T extends HandCard ? Omit<T, 'id'> : never) : never;

export interface Foundation { kin: KinId; top: ICard | null; shift: number; recent: Rank[] }
export interface IdeaSlot { building: BuildingId; top: ICard | null; got: number }
export interface Construction { building: BuildingId; tile: number; work: number; paid: boolean }
export interface Combat { hp: number; max: number }
export type Task = { kind: 'site'; site: SiteId; why: string } | { kind: 'build'; why: string } | { kind: 'rest'; why: string };
export interface Shift { site: SiteId; crew: KinId[]; budget: number; combos: string[]; done: boolean; earned: number; receipts: number }

export interface Table {
  site: SiteId;
  piles: ICard[][];
  stock: ICard[];
  foundations: Foundation[];
  budget: number;
  /** Stock cards turned so far this shift (the clock runs on these). */
  used: number;
}

export type GoalKind = 'run' | 'set' | 'chain';
export interface Goal { kind: GoalKind; n: number; done: boolean }
export interface LogLine { id: number; text: string; tone: 'good' | 'bad' | 'info' }
export type Target = { kind: 'foundation'; index: number } | { kind: 'idea' };
/** The latest receipt, for the map: the kin who did the work plays it out at the site. */
export interface Pulse { id: number; kin: KinId | null; site: SiteId; text: string; strike: boolean }
export type Skills = Partial<Record<KinId, Partial<Record<SiteId, number>>>>;

export interface IdleState {
  version: 2;
  awakening?: { tile: number | null; cleared: boolean; steps?: number; stellar?: StellarOpening; cirPlayed?: boolean; destination?: number; journeyStage?: number };
  seed: number;
  day: number;
  phase: Phase;
  weather: Weather;
  nextId: number;
  kin: KinId[];
  hungry: KinId[];
  /** Receipts each kin has made at each site: their trait experience. */
  skills: Skills;
  tasks: Partial<Record<KinId, Task>>;
  agenda: Shift[];
  shiftIndex: number;
  table: Table | null;
  idea: IdeaSlot | null;
  hand: HandCard[];
  res: Record<Resource, number>;
  buildings: { building: BuildingId; tile: number }[];
  construction: Construction | null;
  ideas: BuildingId[];
  combat: Combat | null;
  chain: number;
  bestChain: number;
  goals: Goal[];
  rankCount: number[];
  deals: number;
  receipts: number;
  draws: number;
  log: LogLine[];
  pop: { id: number; at: 'idea' | number; text: string } | null;
  pulse: Pulse | null;
}

// ---------- Tuning ----------

export const DAY_MINUTES = 14 * 60;
export const NIGHT_MINUTES = 10 * 60;
export const DAWN_HOUR = 6;
export const SHIFT_GIFT = 6;
export const HAND_MAX = 5;
export const WILD_CHAIN = 7;
/** Chains this long pay +1 on every receipt: run-ons beat dead deals. */
export const RUN_ON = 5;
export const BUILD_WORK = 3;
export const EAT = 2;
export const SLIME_CHANCE = 0.3;
/** Receipts at one site for each trait level (each level is +1 stock there). */
export const TRAIT_LEVELS = [15, 45, 100];
export const DEAL = { day: { cols: 7, depth: 4 }, night: { cols: 5, depth: 3 } };

export interface SiteDef { id: SiteId; name: string; resource: Resource; tile: { x: number; y: number }; stock: number; night: boolean; verb: string; trait: string }
export const SITES: Record<SiteId, SiteDef> = {
  berries: { id: 'berries', name: 'Berry Patch', resource: 'food', tile: FEATURES.berries.node, stock: 2, night: false, verb: 'picks', trait: 'Picker' },
  forest: { id: 'forest', name: 'Forest', resource: 'wood', tile: FEATURES.forest.node, stock: 2, night: false, verb: 'chops', trait: 'Woodcutter' },
  pond: { id: 'pond', name: 'Pond', resource: 'food', tile: { x: 1, y: 5 }, stock: 3, night: true, verb: 'reels in', trait: 'Angler' },
  quarry: { id: 'quarry', name: 'Quarry', resource: 'stone', tile: { x: 7, y: 5 }, stock: 1, night: true, verb: 'mines', trait: 'Stonecutter' },
};
export const SITE_ORDER: SiteId[] = ['berries', 'forest', 'pond', 'quarry'];

export interface KinDef { id: KinId; name: string; portrait: string; night: boolean; likes: SiteId[]; stamina: number; fights: number; gift: HandKind; giftText: string }
const ART = '/assets/runtime';
export const KIN: Record<KinId, KinDef> = {
  mochi: { id: 'mochi', name: 'Mochi', portrait: `${ART}/kin/mochi/expressions/watercolor-emojis/mochi_emoji_happy.png`,
    night: false, likes: ['berries', 'pond'], stamina: 5, fights: 1, gift: 'number', giftText: 'a spare card' },
  banks: { id: 'banks', name: 'Banks', portrait: `${ART}/kin/banks/expressions/charcoal-tabby/banks_emoji_happy.png`,
    night: false, likes: ['forest', 'quarry'], stamina: 6, fights: 2, gift: 'dig', giftText: 'a Dig' },
  cir: { id: 'cir', name: 'Cir', portrait: `${ART}/keru/cir/cir-watercolor-v1.png`,
    night: true, likes: ['quarry', 'pond'], stamina: 5, fights: 1, gift: 'peek', giftText: 'a Peek' },
};

/** Crew combos: kin who work well together bring extra stock (optionally only at one site). */
export interface ComboDef { id: string; name: string; pair: [KinId, KinId]; site?: SiteId; stock: number }
export const COMBOS: ComboDef[] = [
  { id: 'old-friends', name: 'Old friends', pair: ['mochi', 'banks'], stock: 1 },
  { id: 'branch-and-basket', name: 'Branch and basket', pair: ['mochi', 'banks'], site: 'berries', stock: 2 },
  { id: 'night-quarry', name: 'Lamplit dig', pair: ['banks', 'cir'], site: 'quarry', stock: 2 },
];

export interface BuildingDef { id: BuildingId; name: string; site: SiteId; needs: number; cost: Partial<Record<Resource, number>>; effect: string; near: { x: number; y: number } }
export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  leanto: { id: 'leanto', name: 'Lean-to', site: 'forest', needs: 4, cost: { wood: 8 }, near: SAPLING,
    effect: 'A bed for a night owl: Cir moves in and works the night.' },
  campfire: { id: 'campfire', name: 'Campfire', site: 'forest', needs: 3, cost: { wood: 6 }, near: SAPLING,
    effect: 'Night crews get +2 stock.' },
  woodshed: { id: 'woodshed', name: 'Woodshed', site: 'forest', needs: 5, cost: { wood: 10 }, near: FEATURES.forest.node,
    effect: 'Forest crews get +3 stock.' },
  rack: { id: 'rack', name: 'Drying Rack', site: 'berries', needs: 4, cost: { wood: 6, food: 4 }, near: FEATURES.berries.node,
    effect: 'Berry Patch crews get +2 stock.' },
  lantern: { id: 'lantern', name: 'Lantern Post', site: 'quarry', needs: 3, cost: { wood: 6, stone: 6 }, near: { x: 6, y: 4 },
    effect: 'Night deals get one more column, and their second row starts face up.' },
};
export const IDEA_ORDER: BuildingId[] = ['leanto', 'campfire', 'woodshed', 'rack', 'lantern'];
export const WEATHER: Record<Weather, { name: string; note: string }> = {
  sun: { name: 'Sunny', note: 'Berry Patch +1 stock' },
  rain: { name: 'Rain', note: 'Pond +2 stock, Berry Patch -1' },
  wind: { name: 'Windy', note: 'Forest -1 stock' },
};

// ---------- Helpers ----------

export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const adjacent = (a: Rank, b: Rank) => { const d = Math.abs(a - b); return d === 1 || d === 12; };
export const has = (s: Pick<IdleState, 'buildings'>, b: BuildingId) => s.buildings.some(x => x.building === b);
export const pileTop = (p: ICard[]) => p[p.length - 1];
export const canLand = (top: ICard | null, card: { rank: Rank }) => !top || adjacent(card.rank, top.rank);
const RANK_LABEL = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const rankLabel = (r: number) => RANK_LABEL[r] ?? String(r);
export const kinAwake = (s: Pick<IdleState, 'kin'>, phase: Phase) => s.kin.filter(k => KIN[k].night === (phase === 'night'));
export const currentShift = (s: IdleState): Shift | undefined => s.agenda[s.shiftIndex];
export const tableauLeft = (t: Table) => t.piles.reduce((n, p) => n + p.length, 0);
const list = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/** Trait level (0-3) a kin has earned at a site. */
export function traitLevel(skills: Skills, kin: KinId, site: SiteId): number {
  const xp = skills[kin]?.[site] ?? 0;
  return TRAIT_LEVELS.filter(n => xp >= n).length;
}
export const traitName = (site: SiteId, level: number) => level ? `${SITES[site].trait} ${['', 'I', 'II', 'III'][level]}` : '';

/** Minutes since dawn on the current day. Time moves with each shift's spent stock, in chunks. */
export function clockMinutes(s: IdleState): number {
  const n = Math.max(1, s.agenda.length);
  const t = s.table;
  const progress = t && t.budget > 0 ? Math.min(1, t.used / t.budget) : 0;
  const into = Math.min(1, (s.shiftIndex + progress) / n);
  return s.phase === 'day' ? Math.round(DAY_MINUTES * into) : DAY_MINUTES + Math.round(NIGHT_MINUTES * into);
}

export function clockLabel(minutes: number): string {
  const t = (DAWN_HOUR * 60 + Math.round(minutes)) % (24 * 60);
  const h = Math.floor(t / 60), m = t % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** The idea on the table only takes receipts at the site that makes what it needs. */
export const ideaHere = (s: IdleState) => !!s.idea && !!s.table?.foundations.length && BUILDINGS[s.idea.building].site === s.table.site;

export function targetTop(s: IdleState, t: Target): ICard | null | undefined {
  if (!s.table) return undefined;
  if (t.kind === 'idea') return ideaHere(s) ? s.idea!.top : undefined;
  const f = s.table.foundations[t.index];
  return f ? f.top : undefined;
}

export function canPlayPile(s: IdleState, pile: number, t: Target): boolean {
  const card = s.table?.piles[pile] && pileTop(s.table.piles[pile]);
  const top = targetTop(s, t);
  return !!card && !card.hidden && !card.slime && top !== undefined && canLand(top, card);
}

export function legalTargets(s: IdleState): Target[] {
  if (!s.table) return [];
  return [...s.table.foundations.map((_, index) => ({ kind: 'foundation' as const, index })), ...(ideaHere(s) ? [{ kind: 'idea' as const }] : [])];
}

export function firstTarget(s: IdleState, card: { rank: Rank }): Target | null {
  for (const t of legalTargets(s)) { const top = targetTop(s, t); if (top !== undefined && canLand(top, card)) return t; }
  return null;
}

/** The shift is over: no tableau card can move. Hand cards may still rescue it. */
export function shiftOver(s: IdleState): boolean {
  const t = s.table;
  if (!t) return false;
  for (let i = 0; i < t.piles.length; i++) for (const target of legalTargets(s)) if (canPlayPile(s, i, target)) return false;
  return true;
}

export function handName(c: HandCard | NewHand): string {
  switch (c.kind) {
    case 'number': return `Spare ${rankLabel(c.rank)}`;
    case 'hero': return 'Hero';
    case 'cir': return 'Cir';
    case 'wild': return 'Wild';
    case 'dig': return 'Dig';
    case 'peek': return 'Peek';
    case 'stock': return 'Second Wind';
    case 'idea': return `${BUILDINGS[c.building].name} idea`;
  }
}

export const costText = (cost: Partial<Record<Resource, number>>) =>
  RESOURCES.filter(e => cost[e]).map(e => `${cost[e]} ${e}`).join(' and ');

export function payout(kin: KinId, site: SiteId, chain: number): number {
  return 1 + (KIN[kin].likes.includes(site) ? 1 : 0) + (chain >= RUN_ON ? 1 : 0);
}

export function combosFor(site: SiteId, crew: KinId[]): ComboDef[] {
  return COMBOS.filter(c => crew.includes(c.pair[0]) && crew.includes(c.pair[1]) && (!c.site || c.site === site));
}

/** Stock budget for a crew at a site: stamina and traits, plus the site, buildings, weather and crew combos. */
export function budgetFor(s: Pick<IdleState, 'hungry' | 'buildings' | 'weather' | 'skills'>, site: SiteId, crew: KinId[], phase: Phase): number {
  let n = SITES[site].stock;
  for (const k of crew) n += KIN[k].stamina - (s.hungry.includes(k) ? 2 : 0) + traitLevel(s.skills, k, site);
  if (site === 'forest' && has(s, 'woodshed')) n += 3;
  if (site === 'berries' && has(s, 'rack')) n += 2;
  if (phase === 'night' && has(s, 'campfire')) n += 2;
  if (s.weather === 'sun' && site === 'berries') n += 1;
  if (s.weather === 'rain') n += site === 'pond' ? 2 : site === 'berries' ? -1 : 0;
  if (s.weather === 'wind' && site === 'forest') n -= 1;
  for (const c of combosFor(site, crew)) n += c.stock;
  return Math.max(3, n);
}

// ---------- Working copy ----------

type W = IdleState & { rand: () => number };

function work(s: IdleState): W {
  return {
    ...s, rand: rng(s.seed), kin: s.kin.slice(), hungry: s.hungry.slice(), tasks: { ...s.tasks },
    skills: Object.fromEntries(Object.entries(s.skills).map(([k, v]) => [k, { ...v }])) as Skills,
    agenda: s.agenda.map(a => ({ ...a, crew: a.crew.slice(), combos: a.combos.slice() })), hand: s.hand.slice(), res: { ...s.res },
    buildings: s.buildings.slice(), ideas: s.ideas.slice(), goals: s.goals.map(g => ({ ...g })), rankCount: s.rankCount.slice(),
    log: s.log.slice(), idea: s.idea ? { ...s.idea } : null, construction: s.construction ? { ...s.construction } : null,
    combat: s.combat ? { ...s.combat } : null,
    table: s.table ? {
      ...s.table, piles: s.table.piles.map(p => p.slice()), stock: s.table.stock.slice(),
      foundations: s.table.foundations.map(f => ({ ...f, recent: f.recent.slice() })),
    } : null,
  };
}

function done(w: W): IdleState {
  const { rand, ...s } = w;
  return { ...s, seed: Math.floor(rand() * 4294967295) + 1, log: s.log.slice(-30) };
}

function say(w: W, text: string, tone: LogLine['tone'] = 'info') { w.log.push({ id: w.nextId++, text, tone }); }

function give(w: W, card: NewHand, why: string) {
  if (w.hand.filter(c => c.kind !== 'hero' && c.kind !== 'cir').length >= HAND_MAX && card.kind !== 'idea') { say(w, `${why}, but the hand is full.`, 'bad'); return; }
  w.hand.push({ ...card, id: w.nextId++ } as HandCard);
  say(w, `${why}: ${handName(card)} to your hand.`, 'good');
}

const randomRank = (w: W) => (1 + Math.floor(w.rand() * 13)) as Rank;

// ---------- Kin choose their work ----------

/** Food the village wants on hand: everyone eats at dusk. */
const foodWanted = (s: Pick<IdleState, 'kin'>) => s.kin.length * EAT * 2;

/** Each awake kin scores every open site; the player has no say. A small seeded whim breaks ties. */
export function chooseWork(s: IdleState, rand: () => number, phase: Phase): Partial<Record<KinId, Task>> {
  const tasks: Partial<Record<KinId, Task>> = {};
  const crews: Partial<Record<SiteId, KinId[]>> = {};
  const c = s.construction;
  let builder = false;
  const missing = (r: Resource) => Math.max(0, (c && !c.paid ? BUILDINGS[c.building].cost[r] ?? 0 : 0) - s.res[r]);
  const handIdea = s.hand.find((h): h is Extract<HandCard, { kind: 'idea' }> => h.kind === 'idea');
  const ideaSite = s.idea ? BUILDINGS[s.idea.building].site : handIdea ? BUILDINGS[handIdea.building].site : null;
  for (const k of kinAwake(s, phase)) {
    if (c?.paid && !builder && phase === 'day' && rand() < 0.6) {
      tasks[k] = { kind: 'build', why: `the ${BUILDINGS[c.building].name} needs hands` };
      builder = true;
      continue;
    }
    let best: SiteId | null = null, bestScore = -Infinity, bestWhy = '';
    for (const site of SITE_ORDER) {
      const def = SITES[site];
      if (phase === 'night' && !def.night) continue;
      const reasons: [number, string][] = [];
      if (KIN[k].likes.includes(site)) reasons.push([2, 'likes the work']);
      const level = traitLevel(s.skills, k, site);
      if (level) reasons.push([level * 0.75, `is a ${traitName(site, level)}`]);
      if (def.resource === 'food' && s.res.food < foodWanted(s)) reasons.push([2 + (s.hungry.length ? 1 : 0), 'the stores are low on food']);
      if (missing(def.resource) > 0) reasons.push([2, `the ${BUILDINGS[c!.building].name} needs ${def.resource}`]);
      if (ideaSite === site) reasons.push([1.5, 'wants to try out an idea there']);
      if (s.weather === 'rain' && site === 'pond') reasons.push([1, 'the fish bite in the rain']);
      if (s.weather === 'sun' && site === 'berries') reasons.push([0.5, 'the sun ripens the berries']);
      const crew = crews[site] ?? [];
      const combo = combosFor(site, [...crew, k]).find(x => x.pair.includes(k));
      if (combo) reasons.push([1.5, `${combo.name.toLowerCase()} with ${list(crew.map(o => KIN[o].name))}`]);
      const score = reasons.reduce((n, [v]) => n + v, 0) + rand() * 1.2;
      if (score > bestScore) { best = site; bestScore = score; bestWhy = reasons.sort((a, b) => b[0] - a[0])[0]?.[1] ?? 'felt like it'; }
    }
    if (!best) { tasks[k] = { kind: 'rest', why: 'nothing to do' }; continue; }
    tasks[k] = { kind: 'site', site: best, why: bestWhy };
    (crews[best] ??= []).push(k);
  }
  return tasks;
}

function agendaFrom(w: W, phase: Phase): Shift[] {
  const crews = new Map<SiteId, KinId[]>();
  for (const k of kinAwake(w, phase)) { const t = w.tasks[k]; if (t?.kind === 'site') crews.set(t.site, [...(crews.get(t.site) ?? []), k]); }
  return SITE_ORDER.filter(s => crews.has(s)).map(site => {
    const crew = crews.get(site)!;
    return { site, crew, budget: budgetFor(w, site, crew, phase), combos: combosFor(site, crew).map(c => c.name), done: false, earned: 0, receipts: 0 };
  });
}

// ---------- Deals ----------

function deal(w: W, site: SiteId, crew: KinId[], stockCards: number) {
  const night = w.phase === 'night';
  const shape = night ? DEAL.night : DEAL.day;
  const cols = shape.cols + (night && has(w, 'lantern') ? 1 : 0);
  const faceUp = night ? (has(w, 'lantern') ? 2 : 1) : shape.depth;
  const need = cols * shape.depth + stockCards + crew.length;
  const ranks: Rank[] = [];
  while (ranks.length < need) for (let r = 1; r <= 13; r++) for (let k = 0; k < 4; k++) ranks.push(r as Rank);
  for (let i = ranks.length - 1; i > 0; i--) { const j = Math.floor(w.rand() * (i + 1)); [ranks[i], ranks[j]] = [ranks[j], ranks[i]]; }
  let next = 0;
  const take = (): ICard => ({ id: w.nextId++, rank: ranks[next++], site });
  const piles = Array.from({ length: cols }, () => Array.from({ length: shape.depth }, (_, k) => {
    const c = take();
    return k < shape.depth - faceUp ? { ...c, hidden: true } : c;
  }));
  const stock = Array.from({ length: stockCards }, take);
  const previous = new Map((w.table?.foundations ?? []).map(f => [f.kin, f]));
  const foundations = crew.map(kin => ({ kin, top: take(), shift: previous.get(kin)?.shift ?? 0, recent: [] as Rank[] }));
  if (!w.combat && (w.deals === 1 || (w.deals > 1 && w.rand() < SLIME_CHANCE))) {
    const pile = piles[Math.floor(w.rand() * cols)];
    pile[pile.length - 2] = { ...pile[pile.length - 2], slime: true };
  }
  const foundation = foundations[0]?.top;
  if (foundation) {
    const cards = [...piles.flat(), ...stock];
    const packet = ranks.map(rank => ({ rank }));
    const distribute = () => cards.forEach((card, index) => { card.rank = packet[index].rank; });
    let first = true;
    findReceiptDeal(() => {
      if (!first) {
        for (let i = packet.length - 1; i > 0; i--) {
          const j = Math.floor(w.rand() * (i + 1));
          [packet[i], packet[j]] = [packet[j], packet[i]];
        }
        distribute();
      }
      first = false;
      return piles;
    }, candidate => hasColumnReceiptSequences(candidate, foundation, (card, top) =>
      !card.hidden && !card.slime && canLand(top, card)), candidate => {
      const tops = Array.from({ length: 4 }, (_, index) => (index + 1) * shape.depth - 1);
      arrangeReceiptTops(packet, tops, foundation.rank);
      distribute();
      return candidate;
    });
  }
  const same = w.table && w.table.site === site;
  w.table = { site, piles, stock, foundations, budget: same ? w.table!.budget : stockCards, used: same ? w.table!.used : 0 };
  w.deals += 1;
}

function startShift(w: W) {
  const sh = w.agenda[w.shiftIndex];
  w.table = null;
  if (!sh) return;
  // Scheduled crews do not count as kin in play in this slice.
  deal(w, sh.site, [], sh.budget);
  w.chain = 0;
  const why = sh.crew.map(k => { const t = w.tasks[k]; return t?.kind === 'site' ? `${KIN[k].name} (${t.why})` : KIN[k].name; });
  say(w, `${SITES[sh.site].name}: ${list(why)}${sh.combos.length ? `. ${sh.combos.join(', ')}!` : ''}. ${sh.budget} stock.`);
}

// ---------- Day and night ----------

function rollGoals(w: W): Goal[] {
  const pool: Goal[] = [
    { kind: 'run', n: Math.min(6, 3 + Math.floor(w.day / 2)), done: false },
    { kind: 'set', n: Math.min(5, 3 + Math.floor(w.day / 3)), done: false },
    { kind: 'chain', n: Math.min(14, 7 + w.day), done: false },
  ];
  const skip = Math.floor(w.rand() * 3);
  return pool.filter((_, i) => i !== skip);
}

function dawn(w: W) {
  w.phase = 'day';
  const weathers: Weather[] = ['sun', 'sun', 'rain', 'wind'];
  w.weather = weathers[Math.floor(w.rand() * weathers.length)];
  w.goals = rollGoals(w);
  w.rankCount = Array(14).fill(0);
  if (w.receipts > 0 && !w.hand.some(c => c.kind === 'idea') && !w.idea && w.ideas.length) give(w, { kind: 'idea', building: w.ideas.shift()! }, 'Overnight the kin dreamt up an idea');
  w.tasks = chooseWork(w, w.rand, 'day');
  w.agenda = agendaFrom(w, 'day');
  w.shiftIndex = 0;
  say(w, `Day ${w.day}, ${WEATHER[w.weather].name.toLowerCase()}. The kin pick their work.`, 'good');
  if (w.agenda.length) startShift(w); else nextPhase(w);
}

function dusk(w: W) {
  // Everyone eats; short stores leave kin hungry (less stamina tomorrow), which sends them after food.
  const hungry: KinId[] = [];
  for (const k of w.kin) { if (w.res.food >= EAT) w.res.food -= EAT; else hungry.push(k); }
  w.hungry = hungry;
  say(w, hungry.length ? `Dusk. Supper runs short: ${list(hungry.map(k => KIN[k].name))} go to bed hungry.` : `Dusk. Supper for ${w.kin.length} (-${w.kin.length * EAT} food).`, hungry.length ? 'bad' : 'info');
  w.phase = 'night';
  for (const k of kinAwake(w, 'day')) w.tasks[k] = { kind: 'rest', why: 'asleep' };
  Object.assign(w.tasks, chooseWork(w, w.rand, 'night'));
  w.agenda = agendaFrom(w, 'night');
  w.shiftIndex = 0;
  if (w.agenda.length) startShift(w);
}

/** Day crews done → dusk and the night crews; night crews done (or none) → the next dawn. */
function nextPhase(w: W) {
  if (w.phase === 'day') {
    dusk(w);
    if (w.agenda.length) return;
    say(w, 'No one works the night. The village sleeps.');
  }
  w.day += 1;
  w.table = null;
  dawn(w);
}

function workOnBuilding(w: W, units: number) {
  const c = w.construction;
  if (!c) return;
  const def = BUILDINGS[c.building];
  if (!c.paid) {
    if (!RESOURCES.every(r => w.res[r] >= (def.cost[r] ?? 0))) return;
    for (const r of RESOURCES) w.res[r] -= def.cost[r] ?? 0;
    c.paid = true;
    say(w, `The kin gather ${costText(def.cost)} for the ${def.name}.`);
    return;
  }
  c.work += units;
  if (c.work < BUILD_WORK) return;
  w.buildings.push({ building: c.building, tile: c.tile });
  w.construction = null;
  say(w, `The ${def.name} is finished. ${def.effect}`, 'good');
  if (c.building === 'leanto' && !w.kin.includes('cir')) { w.kin.push('cir'); say(w, 'Cir, a night owl, moves into the Lean-to.', 'good'); }
}

/** Bank the current shift and move the table to the next site. */
export function endShift(s: IdleState): IdleState {
  if (!s.table) return s;
  const w = work(s);
  const sh = w.agenda[w.shiftIndex];
  if (sh) {
    sh.done = true;
    say(w, `${SITES[sh.site].name} wraps up: ${sh.receipts} receipts, +${sh.earned} ${SITES[sh.site].resource}.`);
  }
  // The returning crew lends a hand on the building site; builders put in a full shift.
  const builders = Object.values(w.tasks).filter(t => t?.kind === 'build').length;
  workOnBuilding(w, 1 + builders);
  w.shiftIndex += 1;
  w.table = null;
  w.pulse = null;
  if (w.shiftIndex < w.agenda.length) startShift(w); else nextPhase(w);
  return done(w);
}

/** Where the kin choose to build: the free tile closest to the building's preferred spot. */
export function siteFor(s: Pick<IdleState, 'buildings' | 'construction'>, building: BuildingId): number {
  const near = BUILDINGS[building].near;
  const taken = new Set([...s.buildings.map(b => b.tile), ...(s.construction ? [s.construction.tile] : [])]);
  const blocked = (x: number, y: number) => (x === SAPLING.x && y === SAPLING.y) || (x === GATE.x && y === GATE.y)
    || SITE_ORDER.some(id => SITES[id].tile.x === x && SITES[id].tile.y === y);
  let best = -1, bestScore = Infinity;
  for (let y = 0; y < MAP_ROWS; y++) for (let x = 0; x < MAP_COLS; x++) {
    const i = tileIndex(x, y);
    if (taken.has(i) || blocked(x, y)) continue;
    const score = Math.abs(x - near.x) + Math.abs(y - near.y) + x * 0.01;
    if (score < bestScore) { best = i; bestScore = score; }
  }
  return best;
}
export { tileAt };

// ---------- Charter ----------

export function goalText(g: Goal): string {
  if (g.kind === 'run') return `Run of ${g.n} on one foundation`;
  if (g.kind === 'set') return `Set of ${g.n}: same rank received`;
  return `Chain of ${g.n} without a draw`;
}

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
    const met = g.kind === 'run' ? !!f && isRun(f.recent, g.n) : g.kind === 'set' ? w.rankCount.some(n => n >= g.n) : w.chain >= g.n;
    if (met) { g.done = true; give(w, { kind: 'number', rank: randomRank(w) }, `Charter: ${goalText(g)}`); }
  }
  if (!before && w.goals.length && w.goals.every(g => g.done)) {
    for (const r of RESOURCES) w.res[r] += 3;
    say(w, 'Charter complete! +3 of every store.', 'good');
    if (w.ideas.length) give(w, { kind: 'idea', building: w.ideas.shift()! }, 'The charter sparks an idea');
  }
}

// ---------- Actions ----------

export function newGame(seed = Date.now() % 2147483647): IdleState {
  const base: IdleState = {
    version: 2, seed, day: 1, phase: 'day', weather: 'sun', nextId: 1, kin: ['mochi', 'banks'], hungry: [], skills: {}, tasks: {}, agenda: [], shiftIndex: 0,
    table: null, idea: null, hand: [], res: { wood: 0, food: 6, stone: 0 }, buildings: [], construction: null, ideas: IDEA_ORDER.slice(),
    combat: null, chain: 0, bestChain: 0, goals: [], rankCount: Array(14).fill(0), deals: 0, receipts: 0, draws: 0, log: [], pop: null, pulse: null,
  };
  const w = work(base);
  w.hand = [{ id: w.nextId++, kind: 'cir' }];
  dawn(w);
  return done(w);
}

export function newOpening(seed?: number): IdleState {
  return { ...newGame(seed), table: null, agenda: [], hand: [],
    awakening: { tile: null, cleared: false } };
}

/** Authored preview checkpoint; never depends on a player's local save. */
export function openingCheckpoint(seed = 42): IdleState {
  const state = newOpening(seed);
  return { ...state, receipts: OPENING_RECEIPTS, hand: [{ id: state.nextId, kind: 'cir' }],
    nextId: state.nextId + 1, awakening: { tile: null, cleared: true } };
}

export const CIR_LANDING_TILE = tileIndex(SAPLING.x - 3, SAPLING.y);
export const CIR_FIRST_TARGET = tileIndex(SAPLING.x - 2, SAPLING.y);
export const CIR_SAPLING_TILE = tileIndex(SAPLING.x, SAPLING.y);

export function landOpeningCir(state: IdleState): IdleState {
  if (!state.awakening?.cirPlayed) return state;
  return { ...state, awakening: { ...state.awakening, tile: CIR_LANDING_TILE, journeyStage: 0 } };
}

export function beginCirJourney(state: IdleState, destination: number): IdleState {
  const opening = state.awakening;
  if (!opening?.cirPlayed || opening.tile === null || state.table || (opening.journeyStage ?? 0) >= 2) return state;
  const expected = opening.journeyStage === 1 ? CIR_SAPLING_TILE : CIR_FIRST_TARGET;
  if (destination !== expected) return state;
  // Reuse the authored darkness deal; movement resolves only after its last receipt.
  const ready = { ...state, hand: [{ id: state.nextId, kind: 'cir' as const }],
    awakening: { ...opening, tile: null } };
  const dealt = summonCir(ready, 27);
  return { ...dealt, awakening: { ...opening, destination, cleared: false } };
}

/** State 002: the first darkness deal, before Cir's one-grid movement resolves. */
export function firstDarknessCheckpoint(seed = 42): IdleState {
  const reward = openingCheckpoint(seed);
  const landed = landOpeningCir(playStellarCir(reward, reward.hand[0].id));
  return beginCirJourney(landed, CIR_FIRST_TARGET);
}

export function saveStellarOpening(state: IdleState, stellar: StellarOpening): IdleState {
  if (!state.awakening) return state;
  const cleared = stellar.receipts >= OPENING_RECEIPTS;
  const existing = state.hand.find(card => card.kind === 'cir');
  const award = cleared && !state.awakening.cirPlayed;
  return { ...state, receipts: stellar.receipts,
    hand: award ? [existing ?? { id: state.nextId, kind: 'cir' }] : [],
    nextId: award && !existing ? state.nextId + 1 : state.nextId,
    awakening: { ...state.awakening, stellar, cleared },
  };
}

export function playStellarCir(state: IdleState, cardId: number): IdleState {
  if (!state.awakening?.cleared || state.awakening.cirPlayed ||
      !state.hand.some(card => card.id === cardId && card.kind === 'cir')) return state;
  return { ...state, hand: state.hand.filter(card => card.id !== cardId),
    awakening: { ...state.awakening, cirPlayed: true } };
}

const TOUCHDOWN_RADIUS = 3;
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function openOpeningTile(s: IdleState, tile: number): boolean {
  if (!Number.isInteger(tile) || tile < 0 || tile >= MAP_COLS * MAP_ROWS) return false;
  const { x, y } = tileAt(tile);
  return !isGate(x, y) && !isSapling(x, y) && !fogged(x, y, 1) && !s.buildings.some(b => b.tile === tile);
}

function validTouchdown(s: IdleState, tile: number): boolean {
  return openOpeningTile(s, tile) && distance(tileAt(tile), SAPLING) > TOUCHDOWN_RADIUS;
}

export function canSummonCir(s: IdleState, tile: number): boolean {
  return s.awakening?.tile === null && s.hand.some(c => c.kind === 'cir') && validTouchdown(s, tile);
}

export function migrateOpeningTouchdown(s: IdleState): IdleState {
  const opening = s.awakening;
  if (!opening) return s;
  const stellar = opening.stellar;
  const restored = stellar && (stellar.state.phase === 'play' || stellar.receipts > 0)
    ? { ...s, receipts: stellar.receipts, hand: s.hand.filter(card => card.kind !== 'cir'),
      awakening: { ...opening, cleared: stellar.receipts >= OPENING_RECEIPTS } }
    : s;
  if (opening.tile === null && restored === s) return s;
  if (opening.tile !== null && (opening.steps !== undefined || validTouchdown(s, opening.tile))) return restored;
  const from = opening.tile === null ? SAPLING : tileAt(opening.tile);
  let tile = opening.tile;
  let closest = Infinity;
  for (let i = 0; i < MAP_COLS * MAP_ROWS; i++) {
    if (!validTouchdown(s, i)) continue;
    const steps = distance(tileAt(i), from);
    if (steps < closest) { closest = steps; tile = i; }
  }
  return { ...restored, awakening: { ...restored.awakening!, tile, steps: 0 } };
}

export function reachedSapling(s: IdleState): boolean {
  const opening = s.awakening;
  return !!opening?.cleared && opening.tile !== null && (opening.steps ?? 0) >= TOUCHDOWN_RADIUS
    && distance(tileAt(opening.tile), SAPLING) === 1;
}

export function canMoveCir(s: IdleState, tile: number): boolean {
  const opening = s.awakening;
  return !!opening?.cleared && opening.tile !== null && !reachedSapling(s)
    && openOpeningTile(s, tile) && distance(tileAt(opening.tile), tileAt(tile)) === 1;
}

export function moveCir(s: IdleState, tile: number): IdleState {
  if (!canMoveCir(s, tile) || !s.awakening) return s;
  return { ...s, awakening: { ...s.awakening, tile, steps: (s.awakening.steps ?? 0) + 1 } };
}

const OPENING_COLUMNS = 7;
const OPENING_ROWS = 4;
export const OPENING_CARD_COUNT = OPENING_COLUMNS * OPENING_ROWS;

export function summonCir(s: IdleState, tile: number): IdleState {
  if (!canSummonCir(s, tile)) return s;
  let nextId = s.nextId;
  const card = (rank: Rank): ICard => ({ id: nextId++, rank, site: 'pond' });
  const top = card(1);
  // Read left-to-right from the exposed row, then repeat on the next row up.
  const piles = Array.from({ length: OPENING_COLUMNS }, (_, col) =>
    Array.from({ length: OPENING_ROWS }, (_, row) => {
      const index = (OPENING_ROWS - 1 - row) * OPENING_COLUMNS + col;
      return card(((index + 1) % 13 + 1) as Rank);
    }));
  return { ...s, nextId, awakening: { ...s.awakening, tile, cleared: false, steps: 0 }, combat: null,
    hand: s.hand.filter(c => c.kind !== 'cir'),
    table: { site: 'pond', piles, stock: [], budget: 0, used: 0,
      foundations: [{ kin: 'cir', top, shift: 0, recent: [] }] } };
}

function uncover(w: W, pile: number) {
  const p = w.table!.piles[pile];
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
  const max = 3 + w.day;
  if (w.combat) { w.combat.hp += max; w.combat.max += max; say(w, 'Another slime joins the fight!', 'bad'); return; }
  w.combat = { hp: max, max };
  say(w, `A slime oozes out at the ${SITES[w.table!.site].name}! The crew fights it with every receipt (${max} HP).`, 'bad');
}

function strike(w: W, kin: KinId) {
  const c = w.combat!;
  c.hp -= KIN[kin].fights;
  if (c.hp > 0) return;
  w.combat = null;
  w.res.stone += 3;
  say(w, `${KIN[kin].name} bursts the slime! +3 stone from the jelly.`, 'good');
  give(w, { kind: 'wild' }, 'The slime drops a Wild');
}

function gainSkill(w: W, kin: KinId, site: SiteId) {
  const before = traitLevel(w.skills, kin, site);
  const mine = (w.skills[kin] ??= {});
  mine[site] = (mine[site] ?? 0) + 1;
  const after = traitLevel(w.skills, kin, site);
  if (after > before) say(w, `${KIN[kin].name} is now a ${traitName(site, after)}: +1 stock at the ${SITES[site].name}.`, 'good');
}

function receive(w: W, card: ICard, t: Target) {
  const table = w.table!;
  const sh = w.agenda[w.shiftIndex];
  w.receipts += 1;
  w.chain += 1;
  w.bestChain = Math.max(w.bestChain, w.chain);
  w.rankCount[card.rank] += 1;
  if (sh) sh.receipts += 1;
  let holder: { recent: Rank[] } | null = null;
  if (t.kind === 'idea') {
    const slot = w.idea!;
    slot.top = card;
    slot.got += 1;
    const def = BUILDINGS[slot.building];
    w.pop = { id: w.nextId++, at: 'idea', text: `${Math.min(slot.got, def.needs)}/${def.needs}` };
    w.pulse = { id: w.nextId++, kin: null, site: table.site, text: def.name, strike: false };
    if (slot.got >= def.needs) {
      w.idea = null;
      w.construction = { building: slot.building, tile: siteFor(w, slot.building), work: 0, paid: false };
      say(w, `The ${def.name} idea is ready. The kin will build it once they have ${costText(def.cost)}.`, 'good');
      workOnBuilding(w, 0);
    }
  } else {
    const f = table.foundations[t.index];
    f.top = card;
    f.recent = [...f.recent, card.rank].slice(-8);
    holder = f;
    gainSkill(w, f.kin, table.site);
    if (w.combat) {
      w.pop = { id: w.nextId++, at: t.index, text: `−${KIN[f.kin].fights} HP` };
      w.pulse = { id: w.nextId++, kin: f.kin, site: table.site, text: `−${KIN[f.kin].fights}`, strike: true };
      strike(w, f.kin);
    } else {
      const n = payout(f.kin, table.site, w.chain);
      const r = SITES[table.site].resource;
      w.res[r] += n;
      if (sh) sh.earned += n;
      w.pop = { id: w.nextId++, at: t.index, text: `+${n} ${r}` };
      w.pulse = { id: w.nextId++, kin: f.kin, site: table.site, text: `+${n}`, strike: false };
    }
    f.shift += 1;
    if (f.shift >= SHIFT_GIFT) { f.shift = 0; strideGift(w, f.kin); }
  }
  if (w.chain % WILD_CHAIN === 0) give(w, { kind: 'wild' }, `A chain of ${w.chain}`);
  checkGoals(w, holder);
}

function strideGift(w: W, kin: KinId) {
  const def = KIN[kin];
  const why = `${def.name} hits a stride`;
  if (def.gift === 'number') give(w, { kind: 'number', rank: randomRank(w) }, why);
  else give(w, { kind: def.gift } as NewHand, why);
}

function afterReceipt(w: W) {
  const t = w.table!;
  if (tableauLeft(t) > 0) return;
  if (w.awakening) {
    if (w.awakening.destination !== undefined) {
      w.awakening = { ...w.awakening, tile: w.awakening.destination, destination: undefined,
        journeyStage: (w.awakening.journeyStage ?? 0) + 1, cleared: true };
      w.table = null;
      return;
    }
    w.awakening = { ...w.awakening, cleared: true };
    return;
  }
  // A run-on: the crew clears the deal and keeps going on the stock they have left.
  const r = SITES[t.site].resource;
  w.res[r] += 3;
  say(w, `${SITES[t.site].name} cleared! +3 ${r}, and the crew deals on with the stock they have left.`, 'good');
  give(w, { kind: 'wild' }, 'A clean sweep');
  deal(w, t.site, t.foundations.map(f => f.kin), t.stock.length);
}

export function playPile(s: IdleState, pile: number, t: Target): IdleState {
  if (!canPlayPile(s, pile, t)) return s;
  const w = work(s);
  const card = w.table!.piles[pile].pop()!;
  if (w.awakening) {
    w.table!.foundations[0].top = card;
    w.receipts += 1;
    afterReceipt(w);
    return done(w);
  }
  uncover(w, pile);
  receive(w, card, t);
  afterReceipt(w);
  return done(w);
}

/** Turn the next stock card onto a foundation (or the idea). Spends the crew's daylight and breaks the chain. */
export function drawTo(s: IdleState, t: Target): IdleState {
  if (!s.table || !s.table.stock.length || targetTop(s, t) === undefined) return s;
  const w = work(s);
  const table = w.table!;
  const card = table.stock.pop()!;
  if (t.kind === 'idea') w.idea!.top = card; else table.foundations[t.index].top = card;
  table.used += 1;
  w.draws += 1;
  w.chain = 0;
  w.pulse = null;
  if (w.combat) {
    const richest = RESOURCES.reduce((a, b) => (w.res[b] > w.res[a] ? b : a));
    const eaten = Math.min(2, w.res[richest]);
    if (eaten > 0) { w.res[richest] -= eaten; say(w, `While the crew regroups, the slime gobbles ${eaten} ${richest}.`, 'bad'); }
  }
  return done(w);
}

export type HandDrop = Target | { kind: 'pile'; index: number } | { kind: 'idea-slot' } | { kind: 'use' };

export function canUseHand(s: IdleState, cardId: number, drop: HandDrop): boolean {
  const c = s.hand.find(h => h.id === cardId);
  if (!c || !s.table) return false;
  switch (c.kind) {
    case 'hero':
    case 'cir': return false;
    case 'number': return (drop.kind === 'foundation' || drop.kind === 'idea') && (() => { const t = targetTop(s, drop); return t !== undefined && canLand(t, c); })();
    case 'wild': return (drop.kind === 'foundation' && !!s.table.foundations[drop.index]) || (drop.kind === 'idea' && ideaHere(s));
    case 'dig': return drop.kind === 'pile' && (s.table.piles[drop.index]?.length ?? 0) >= 2;
    case 'peek': return drop.kind !== 'idea-slot' && s.table.piles.some(p => p.some(x => x.hidden));
    case 'stock': return drop.kind !== 'idea-slot';
    case 'idea': return (drop.kind === 'idea-slot' || drop.kind === 'idea') && s.table.foundations.length > 0 && !s.idea && BUILDINGS[c.building].site === s.table.site;
  }
}

export function playHand(s: IdleState, cardId: number, drop: HandDrop): IdleState {
  if (!canUseHand(s, cardId, drop)) return s;
  const w = work(s);
  const table = w.table!;
  const c = w.hand.find(h => h.id === cardId)!;
  w.hand = w.hand.filter(h => h.id !== cardId);
  switch (c.kind) {
    case 'number': receive(w, { id: w.nextId++, rank: c.rank, site: table.site }, drop as Target); afterReceipt(w); break;
    case 'wild':
      if (drop.kind === 'idea') w.idea!.top = null; else table.foundations[(drop as { index: number }).index].top = null;
      if (table.stock.pop()) table.used += 1;
      say(w, 'Wild: that foundation takes any card next.');
      break;
    case 'dig': {
      const i = (drop as { index: number }).index;
      const p = table.piles[i];
      const front = p[p.length - 1], back = p[0];
      p[0] = { ...front, hidden: false };
      p[p.length - 1] = { ...back, hidden: false };
      say(w, 'Dig: the front and back cards of that column trade places.');
      uncover(w, i);
      break;
    }
    case 'peek': table.piles = table.piles.map(p => p.map(x => (x.hidden ? { ...x, hidden: false } : x))); say(w, 'Peek: every face-down card turns up.'); break;
    case 'stock':
      for (let i = 0; i < 2; i++) give(w, { kind: 'wild' }, 'Second Wind finds a Wild');
      break;
    case 'idea': w.idea = { building: c.building, top: null, got: 0 }; say(w, `The ${BUILDINGS[c.building].name} idea is on the table at the ${SITES[table.site].name}.`); break;
  }
  return done(w);
}

/** Return the idea on the table to the hand (its progress is lost). */
export function shelveIdea(s: IdleState): IdleState {
  if (!s.idea) return s;
  const w = work(s);
  w.hand.push({ id: w.nextId++, kind: 'idea', building: w.idea!.building });
  w.idea = null;
  return done(w);
}

export function validSave(x: unknown): x is IdleState {
  const s = x as IdleState;
  return !!s && s.version === 2 && Array.isArray(s.agenda) && Array.isArray(s.hand) && !!s.res && Array.isArray(s.goals) && Array.isArray(s.kin) && !!s.skills;
}

// ---------- Ctrl auto-solve ----------

export interface Receipt { pile: number; target: Target }

function receiptOptions(s: IdleState): Receipt[] {
  const out: Receipt[] = [];
  const t = s.table;
  if (!t) return out;
  for (let pile = 0; pile < t.piles.length; pile++) {
    const seen = new Set<string>();
    for (const target of legalTargets(s)) {
      if (!canPlayPile(s, pile, target)) continue;
      const top = targetTop(s, target);
      const pay = target.kind === 'foundation' ? payout(t.foundations[target.index].kin, t.site, 0) : 0;
      const key = `${target.kind}:${top ? top.rank : '*'}:${pay}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ pile, target });
    }
  }
  return out;
}

function planApply(s: IdleState, m: Receipt): IdleState {
  const t = s.table!;
  const piles = t.piles.slice();
  const pile = piles[m.pile].slice();
  // A face-down card uncovered here stays unknown to the planner, so the line stops at it.
  const card = pile.pop()!;
  piles[m.pile] = pile;
  if (m.target.kind === 'idea') return { ...s, table: { ...t, piles }, idea: { ...s.idea!, top: card, got: s.idea!.got + 1 } };
  const foundations = t.foundations.slice();
  foundations[m.target.index] = { ...foundations[m.target.index], top: card };
  return { ...s, table: { ...t, piles, foundations } };
}

const planKey = (s: IdleState) => s.table!.piles.map(p => { const t = pileTop(p); return t ? `${t.id}${t.hidden || t.slime ? 'x' : ''}` : '-'; }).join(',')
  + '/' + s.table!.foundations.map(f => f.top?.rank ?? '*').join(',') + '/' + (s.idea ? s.idea.top?.rank ?? '*' : '');

/** The best known legal sequence of tableau receipts: the longest chain of face-up front cards, then the best paying. */
export function planReceipts(s: IdleState, limit = 12, budget = 6000): Receipt[] {
  if (!s.table) return [];
  type Line = { moves: Receipt[]; pay: number };
  const memo = new Map<string, Line>();
  let nodes = 0;
  const value = (node: IdleState, m: Receipt) => m.target.kind === 'idea'
    ? (node.idea!.got < BUILDINGS[node.idea!.building].needs ? 3 : 0.5)
    : payout(node.table!.foundations[m.target.index].kin, node.table!.site, 0);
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
