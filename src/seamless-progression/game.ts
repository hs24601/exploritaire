import type { Rank } from '../village/rules/golf';
import { dealTableau, legalColumns, receipt, type Tableau } from './tableau';

// Preserve the earlier tableau study save; this story has its own opening.
export const SAVE_KEY = 'exploritaire.seamless-progression.v2';
export const FOUNDATION_NAMES = { hero: 'Hero', berries: 'Berry Patch', aspen: 'Aspen Grove', combat: 'Bramble Crossing', camp: 'Trail Camp', scent: 'Scent of Berries', trail: 'Silver Leaves' };
export type Foundation = 'hero' | 'berries' | 'aspen' | 'combat' | 'camp' | 'trail';
export type DayFocus = 'provisions' | 'courage';
export type Route = 'meadow' | 'grove' | 'ridge';
export type Battle = { hp: number; max: number; charge: number; guard: number };
export type MemoryKind = 'dig' | 'berries' | 'aspen' | 'combat' | 'camp' | 'trail';
export const MEMORY_NAMES: Record<MemoryKind, string> = { dig: 'Digging Spot', berries: 'Berry Patch', aspen: 'Aspen Grove', combat: 'Bramble Crossing', camp: 'Trail Camp', trail: 'Forest Trail' };
export type Feats = Record<MemoryKind, number>;
const emptyFeats = (): Feats => ({ dig: 0, berries: 0, aspen: 0, combat: 0, camp: 0, trail: 0 });
export type KinProgress = { kinRules: 1; heroLevel: number; heroXp: number; kinPendingXp: number; kinUsedDay: number;
  dailyFeats: Feats; memories: Feats; nightBonus: number; nightReport: { day: number; xp: number; levels: number; receipts: number } | null };
const kinDefaults = (): KinProgress => ({ kinRules: 1, heroLevel: 1, heroXp: 0, kinPendingXp: 0, kinUsedDay: 0,
  dailyFeats: emptyFeats(), memories: emptyFeats(), nightBonus: 0, nightReport: null });
export const xpNeeded = (level: number) => 12 * level;
export const maxHp = (game: Pick<KinProgress, 'heroLevel'>) => 12 + 2 * (game.heroLevel - 1);
export const bitePower = (game: Pick<KinProgress, 'heroLevel'>) => Math.floor((game.heroLevel - 1) / 2);
export type Progression = { day: number; period: number; dayFocus: DayFocus | null; route: Route | null;
  roundFoundations: Foundation[]; aspenUnlocked: boolean; aspenRank: Rank; combatRank: Rank; campRank: Rank;
  wood: number; hp: number; treeHp: number; battle: Battle | null; victories: number; campBlueprint: boolean; campBuilt: boolean };
const progression = (): Progression => ({ day: 1, period: 0, dayFocus: null, route: null, roundFoundations: [],
  aspenUnlocked: false, aspenRank: 4, combatRank: 7, campRank: 1, wood: 0, hp: 12, treeHp: 6,
  battle: null, victories: 0, campBlueprint: false, campBuilt: false });
export type Stage = 'opening' | 'scent' | 'reward' | 'activities' | 'paths' | 'grove-trail' | 'grove-reward' | 'harvest' | 'victory' | 'recovery' | 'kin';
export type Game = {
  version: 2; seed: number; tableau: Tableau; rank: Rank; receipts: number; round: number;
  stage: Stage; scentFound: boolean; heroRank: Rank; berryRank: Rank;
  selected: Foundation | null; used: Foundation[]; berries: number;
} & Progression & KinProgress;

/** Exposed cards are last in each array; Dig is at its column’s base. Every legal route crosses all seven columns and reaches Dig. */
const OPENING_COLUMNS: Rank[][] = [
  [13, 13, 7, 12, 6],
  [2, 9, 12, 9, 5],
  [5, 11, 12, 8, 11],
  [4, 5, 6, 2, 4],
  [10, 3, 5, 13, 3],
  [3, 13, 10, 12, 10],
  [2, 9, 2, 6, 1],
];

/** Authored rank bridges and safe branches; no hidden re-deals or rescue moves. */
export function openingTableau(seed: number): Tableau {
  return { seed, cursor: 35, columns: OPENING_COLUMNS.map((ranks, column) => ranks.map((rank, row) => ({
    id: column * 5 + row, rank, ...(column === 3 && row === 0 ? { kind: 'dig' as const } : {}),
  }))) };
}

/** Six two-card columns yield exactly 2…K from an Ace; no random refill. */
export function scentTableau(seed: number): Tableau {
  return { seed, cursor: 35, columns: Array.from({ length: 7 }, (_, i) => i === 6 ? [] : [
    { id: i * 2, rank: (i + 8) as Rank }, { id: i * 2 + 1, rank: (i + 2) as Rank },
  ]) };
}
export const newGame = (seed: number): Game => ({
  ...progression(), ...kinDefaults(), version: 2, seed, tableau: openingTableau(seed), rank: 7, receipts: 0, round: 1,
  stage: 'opening', scentFound: false, heroRank: 7, berryRank: 13, selected: 'hero', used: [], berries: 0,
});
export function roster(game: Game): Foundation[] {
  if (game.stage === 'kin' || game.stage === 'opening') return ['hero'];
  return game.roundFoundations.length ? game.roundFoundations.filter(id => id !== 'hero') : ['berries'];
}
export function foundationRank(game: Game, id: Foundation): Rank {
  return ({ hero: game.heroRank, berries: game.berryRank, aspen: game.aspenRank, combat: game.combatRank, camp: game.campRank, trail: 4 as Rank })[id];
}
export function availableColumns(game: Game): number[] {
  if (!['opening', 'scent', 'activities', 'grove-trail', 'kin'].includes(game.stage) || game.stage === 'opening' && game.scentFound || game.stage === 'activities' && !game.selected) return [];
  if (game.selected === 'combat' && (game.battle?.charge ?? 0) >= 6 || game.selected === 'camp' && game.receipts >= 3) return [];
  return legalColumns(game.tableau, game.rank);
}
function remember(game: Game): Game {
  if (!game.selected || game.selected === 'trail') return game;
  const key = ({ hero: 'heroRank', berries: 'berryRank', aspen: 'aspenRank', combat: 'combatRank', camp: 'campRank' } as const)[game.selected];
  return { ...game, [key]: game.rank };
}
export function playCard(game: Game, column: number): Game {
  if (!availableColumns(game).includes(column)) return game;
  const cards = game.tableau.columns[column];
  const discovery = cards[cards.length - 1].kind;
  const result = receipt(game.tableau, column, game.rank, game.stage === 'activities');
  if (!result) return game;
  const next = { ...game, ...result, receipts: game.receipts + 1 };
  if (game.stage === 'opening') return { ...next, heroRank: next.rank, scentFound: discovery === 'dig', kinPendingXp: game.kinPendingXp + 1, dailyFeats: discovery === 'dig' ? { ...game.dailyFeats, dig: game.dailyFeats.dig + 1 } : game.dailyFeats };
  if (game.stage === 'kin') return { ...next, heroRank: next.rank, kinPendingXp: game.kinPendingXp + (cards[cards.length - 1].memory ? 2 : 1) };
  if (game.stage === 'scent') {
    const remembered = noteFeat(next, 'trail');
    return next.receipts === 12 ? { ...noteFeat(remembered, 'berries'), stage: 'reward', berryRank: next.rank, selected: null } : remembered;
  }
  if (game.stage === 'grove-trail') {
    const remembered = noteFeat(next, 'trail');
    return discovery === 'sap' ? { ...remembered, stage: 'grove-reward', aspenUnlocked: true, aspenRank: next.rank } : remembered;
  }
  const bonus = game.dayFocus === 'provisions' && next.receipts % 3 === 0 ? 1 : 0;
  let earned = game.selected && game.selected !== 'hero' ? noteFeat(remember(next), game.selected) : remember(next);
  if (game.selected === 'berries') earned = { ...earned, berries: earned.berries + 1 + bonus };
  if (game.selected === 'hero') earned = { ...earned, kinPendingXp: game.kinPendingXp + 1 };
  if (game.selected === 'aspen') earned = { ...earned, treeHp: game.treeHp - 1, stage: game.treeHp === 1 ? 'harvest' : 'activities' };
  if (game.selected === 'camp') earned = { ...earned, hp: Math.min(maxHp(game), game.hp + 1) };
  if (game.selected === 'combat' && game.battle) earned = { ...earned, battle: { ...game.battle, charge: game.battle.charge + 1 } };
  return earned;
}
export function chooseFoundation(game: Game, selected: Foundation): Game {
  if (selected === 'hero' || selected === 'trail' || game.stage !== 'activities' || game.selected || game.used.includes(selected) || !roster(game).includes(selected) || selected === 'aspen' && !game.aspenUnlocked) return game;
  const battle = selected === 'combat' ? { hp: game.battle?.hp ?? Math.min(18, 12 + game.victories * 2), max: game.battle?.max ?? Math.min(18, 12 + game.victories * 2), charge: 0, guard: game.dayFocus === 'courage' ? 2 : 0 } : game.battle;
  return { ...game, selected, rank: foundationRank(game, selected), receipts: 0, battle,
    treeHp: selected === 'aspen' && game.treeHp === 0 ? 6 : game.treeHp };
}
export function chooseDayFocus(game: Game, dayFocus: DayFocus): Game {
  return game.stage === 'paths' && !game.dayFocus ? { ...game, dayFocus } : game;
}
function authoredActivity(seed: number, rank: Rank, mirror = false): Tableau {
  const tableau = openingTableau(seed);
  tableau.columns = tableau.columns.map(cards => cards.map(card => ({ ...card, kind: undefined, rank: ((card.rank - 1 + rank - 7 + 13) % 13 + 1) as Rank })));
  if (mirror) tableau.columns.reverse();
  return tableau;
}
export function groveTrail(seed: number): Tableau {
  const tableau = openingTableau(seed);
  tableau.columns.reverse();
  tableau.columns = tableau.columns.map(cards => cards.map(card => ({ ...card, kind: card.kind === 'dig' ? 'sap' as const : undefined })));
  return tableau;
}
export function chooseRoute(game: Game, route: Route): Game {
  if (game.stage !== 'paths' || !game.dayFocus) return game;
  const roundFoundations: Foundation[] = route === 'meadow' ? ['berries'] : route === 'grove' ? game.aspenUnlocked ? ['berries', 'aspen'] : ['trail', 'berries', 'aspen'] : ['combat'];
  if (game.campBuilt) roundFoundations.push('camp');
  const next: Game = { ...game, route, roundFoundations, used: [], selected: null, receipts: 0, stage: 'activities' };
  if (route === 'grove' && !game.aspenUnlocked) return { ...next, stage: 'grove-trail', rank: 7, tableau: groveTrail(game.seed + game.round) };
  if (route === 'ridge') return { ...next, tableau: authoredActivity(game.seed + game.round, game.combatRank) };
  return next;
}
function endTurn(game: Game): Game {
  return { ...game, stage: 'activities', used: game.selected && !game.used.includes(game.selected) ? [...game.used, game.selected] : game.used,
    selected: null, receipts: 0, battle: game.battle ? { ...game.battle, charge: 0, guard: 0 } : null };
}
export function collectTimber(game: Game): Game {
  return game.stage === 'harvest' ? { ...endTurn(game), wood: game.wood + 3 + (game.dayFocus === 'provisions' ? 1 : 0) } : game;
}
export function buildCamp(game: Game): Game {
  return game.stage === 'activities' && !game.selected && game.campBlueprint && !game.campBuilt && game.wood >= 3
    ? { ...game, wood: game.wood - 3, campBuilt: true } : game;
}
export function combatAction(game: Game, action: 'bite' | 'brace' | 'heal'): Game {
  if (game.stage !== 'activities' || game.selected !== 'combat' || !game.battle) return game;
  const battle = game.battle;
  if (action === 'heal') return game.berries > 0 && game.hp < maxHp(game) ? { ...game, berries: game.berries - 1, hp: Math.min(maxHp(game), game.hp + 3) } : game;
  if (action === 'brace') return battle.charge >= 2 && battle.guard < 6 ? { ...game, battle: { ...battle, charge: battle.charge - 2, guard: Math.min(6, battle.guard + 3) } } : game;
  if (!battle.charge) return game;
  const damage = battle.charge + Math.floor(battle.charge / 3) + bitePower(game) + (game.dayFocus === 'courage' ? 2 : 0);
  const hp = Math.max(0, battle.hp - damage);
  if (!hp) return { ...game, stage: 'victory', victories: game.victories + 1, campBlueprint: true, battle: { ...battle, hp: 0, charge: 0 } };
  const heroHp = Math.max(0, game.hp - Math.max(0, 3 - battle.guard));
  return { ...game, hp: heroHp, stage: heroHp === 0 ? 'recovery' : 'activities', battle: { ...battle, hp, charge: 0, guard: Math.max(0, battle.guard - 3) } };
}
export function nextRound(game: Game): Game {
  if (game.stage === 'opening') return game.scentFound ? { ...settleKin(game), stage: 'scent', selected: null, rank: 1, receipts: 0, tableau: scentTableau(game.seed) } : game;
  if (game.stage === 'kin') return { ...settleKin(game), stage: 'paths', selected: null, used: [], receipts: 0, tableau: dealTableau(game.seed + game.round) };
  if (['scent', 'grove-trail', 'harvest', 'paths'].includes(game.stage)) return game;
  if (game.stage === 'grove-reward') return { ...game, stage: 'activities', used: ['trail'], selected: null, receipts: 0, tableau: authoredActivity(game.seed + game.round + 91, game.aspenRank, true) };
  if (game.stage === 'victory') return { ...endTurn(game), battle: null };
  if (game.stage === 'recovery') return { ...endTurn(game), hp: 6, berries: Math.max(0, game.berries - 2) };
  if (game.stage === 'activities' && game.selected) return endTurn(game);
  if (game.stage === 'activities' && !roster(game).every(id => game.used.includes(id))) return game;
  const newDay = game.stage === 'reward' || game.period === 2;
  const next: Game = { ...game, stage: 'paths', selected: null, used: [], route: null, roundFoundations: [], round: game.round + 1,
    day: newDay ? game.day + 1 : game.day, period: newDay ? 0 : game.period + 1,
    dayFocus: newDay ? null : game.dayFocus, hp: newDay ? Math.min(maxHp(game), game.hp + 4) : game.hp,
    receipts: 0, tableau: dealTableau(game.seed + game.round) };
  return newDay ? beginKin(next) : next;
}
export function worldMinutes(game: Game): number {
  if (game.stage === 'kin') return -60;
  if (game.round === 1) return game.stage === 'opening' ? -60 : game.stage === 'scent' ? 300 : 420;
  return Math.min(840, game.period * 280 + roster(game).filter(id => game.used.includes(id)).length / Math.max(1, roster(game).length) * 280);
}

function noteFeat(game: Game, kind: MemoryKind): Game {
  return { ...game, dailyFeats: { ...game.dailyFeats, [kind]: game.dailyFeats[kind] + 1 } };
}
export function reflectionTableau(game: Game): Tableau {
  const tableau = authoredActivity(game.seed + game.day * 101, game.heroRank, true);
  const memories = (Object.keys(MEMORY_NAMES) as MemoryKind[]).flatMap(kind => Array<MemoryKind>(Math.min(6, game.memories[kind])).fill(kind));
  tableau.columns = tableau.columns.map((cards, column) => cards.map((card, row) => ({ ...card,
    memory: memories.length ? memories[(column * 5 + row) % memories.length] : undefined })));
  return tableau;
}
function beginKin(game: Game): Game {
  const memories = { ...game.dailyFeats };
  const nightBonus = Object.values(memories).reduce((sum, count) => sum + Math.min(6, count), 0);
  const night: Game = { ...game, stage: 'kin', selected: 'hero', rank: game.heroRank, memories,
    dailyFeats: emptyFeats(), nightBonus: nightBonus ? nightBonus + 2 : 0, receipts: 0, used: [] };
  return { ...night, tableau: reflectionTableau(night) };
}
/** Settlement is a phase transition, so reloading or re-entering daylight cannot award it twice. */
function settleKin(game: Game): Game {
  const gained = game.kinPendingXp + game.nightBonus;
  let heroLevel = game.heroLevel, heroXp = game.heroXp + gained;
  while (heroLevel < 100 && heroXp >= xpNeeded(heroLevel)) { heroXp -= xpNeeded(heroLevel); heroLevel++; }
  if (heroLevel === 100) heroXp = 0;
  return { ...game, heroLevel, heroXp, kinUsedDay: game.day, kinPendingXp: 0, nightBonus: 0,
    hp: Math.min(12 + 2 * (heroLevel - 1), game.hp + 2 * (heroLevel - game.heroLevel)),
    nightReport: { day: game.day, xp: gained, levels: heroLevel - game.heroLevel, receipts: game.receipts } };
}

/** Validate story checkpoints so loading never repeats discovery rewards. */
export function restoreGame(raw: string | null): Game | null {
  try {
    const data = JSON.parse(raw ?? 'null');
    if (!data) return null;
    const legacy = data.day === undefined;
    const game = { ...progression(), ...kinDefaults(), ...data };
    if (data.kinRules === undefined && game.round >= 2) { game.kinUsedDay = game.day; game.roundFoundations = (game.roundFoundations as Foundation[]).filter(id => id !== 'hero'); }
    if (legacy && game.round >= 2) { game.day = 2 + Math.floor((game.round - 2) / 3); game.period = (game.round - 2) % 3; game.dayFocus = 'provisions'; game.route = 'meadow'; game.roundFoundations = ['berries']; game.kinUsedDay = game.day; }
    const integer = (value: unknown) => Number.isSafeInteger(value);
    const rank = (value: unknown) => integer(value) && Number(value) >= 1 && Number(value) <= 13;
    if (!game || game.version !== 2 || !integer(game.seed) || !integer(game.round) || game.round < 1 ||
      !integer(game.receipts) || game.receipts < 0 || !rank(game.rank) || !rank(game.heroRank) || !rank(game.berryRank) ||
      !['opening', 'scent', 'reward', 'activities', 'paths', 'grove-trail', 'grove-reward', 'harvest', 'victory', 'recovery', 'kin'].includes(game.stage) || typeof game.scentFound !== 'boolean' ||
      ![null, 'hero', 'berries', 'aspen', 'combat', 'camp', 'trail'].includes(game.selected) || !Array.isArray(game.used) ||
      game.used.some((id: unknown) => !['hero', 'berries', 'aspen', 'combat', 'camp', 'trail'].includes(String(id))) || new Set(game.used).size !== game.used.length ||
      game.used.includes(game.selected) || !integer(game.berries) || game.berries < 0 ||
      !game.tableau || !integer(game.tableau.seed) || !integer(game.tableau.cursor) || game.tableau.cursor < 35 ||
      !Array.isArray(game.tableau.columns) || game.tableau.columns.length !== 7) return null;
    const ids = new Set<number>();
    for (const column of game.tableau.columns) {
      if (!Array.isArray(column) || column.length > 5) return null;
      for (const card of column) {
        if (!card || !integer(card.id) || card.id < 0 || card.id >= game.tableau.cursor || ids.has(card.id) ||
          !rank(card.rank) || card.memory !== undefined && !Object.keys(MEMORY_NAMES).includes(card.memory) || card.kind !== undefined && card.kind !== 'dig' && card.kind !== 'sap') return null;
        ids.add(card.id);
      }
    }
    if (!integer(game.day) || game.day < 1 || !integer(game.period) || game.period < 0 || game.period > 2 ||
      ![null, 'provisions', 'courage'].includes(game.dayFocus) || ![null, 'meadow', 'grove', 'ridge'].includes(game.route) ||
      !Array.isArray(game.roundFoundations) || new Set(game.roundFoundations).size !== game.roundFoundations.length ||
      game.roundFoundations.some((id: unknown) => !['hero', 'berries', 'aspen', 'combat', 'camp', 'trail'].includes(String(id))) ||
      !rank(game.aspenRank) || !rank(game.combatRank) || !rank(game.campRank) ||
      !integer(game.wood) || game.wood < 0 || !integer(game.hp) || game.hp < 0 || game.hp > maxHp(game) ||
      !integer(game.treeHp) || game.treeHp < 0 || game.treeHp > 6 || !integer(game.victories) || game.victories < 0 ||
      ['aspenUnlocked', 'campBlueprint', 'campBuilt'].some(key => typeof game[key] !== 'boolean') ||
      game.battle !== null && (!integer(game.battle?.hp) || !integer(game.battle?.max) || game.battle.hp < 0 || game.battle.hp > game.battle.max || game.battle.max < 1 || game.battle.max > 18 ||
        !integer(game.battle.charge) || game.battle.charge < 0 || game.battle.charge > 6 || !integer(game.battle.guard) || game.battle.guard < 0 || game.battle.guard > 6)) return null;
    if (game.kinRules !== 1 || !integer(game.heroLevel) || game.heroLevel < 1 || game.heroLevel > 100 ||
      !integer(game.heroXp) || game.heroXp < 0 || game.heroXp >= xpNeeded(game.heroLevel) ||
      !integer(game.kinPendingXp) || game.kinPendingXp < 0 || !integer(game.kinUsedDay) || game.kinUsedDay < 0 || game.kinUsedDay > game.day ||
      !integer(game.nightBonus) || game.nightBonus < 0 || !game.dailyFeats || !game.memories ||
      Object.keys(MEMORY_NAMES).some(kind => !integer(game.dailyFeats[kind]) || game.dailyFeats[kind] < 0 || !integer(game.memories[kind]) || game.memories[kind] < 0) ||
      game.nightReport !== null && (!integer(game.nightReport?.day) || game.nightReport.day < 1 || !integer(game.nightReport.xp) || game.nightReport.xp < 0 || !integer(game.nightReport.levels) || game.nightReport.levels < 0 || !integer(game.nightReport.receipts) || game.nightReport.receipts < 0)) return null;
    if (game.stage === 'kin' && (game.selected !== 'hero' || game.kinUsedDay === game.day || game.heroRank !== game.rank || ids.size + game.receipts !== 35)) return null;
    const digs = game.tableau.columns.flat().filter((card: { kind?: string }) => card.kind === 'dig').length;
    if (game.stage === 'opening' && (game.selected !== 'hero' || game.heroRank !== game.rank || digs !== (game.scentFound ? 0 : 1) || ids.size + game.receipts !== 35)) return null;
    if (game.stage !== 'opening' && !game.scentFound) return null;
    if (game.stage === 'scent' && (game.selected !== null || game.rank !== game.receipts + 1 || game.receipts >= 12 || ids.size + game.receipts !== 12)) return null;
    if (game.stage === 'reward' && (game.receipts !== 12 || ids.size !== 0 || game.selected !== null)) return null;
    // Untouched saves/checkpoints adopt the revised deal; never overwrite an ongoing turn.
    return game.stage === 'opening' && game.receipts === 0 ? { ...game, tableau: openingTableau(game.seed) } as Game : game as Game;
  } catch { return null; }
}
