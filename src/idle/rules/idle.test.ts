import { describe, expect, it } from 'vitest';
import {
  HAND_MAX, SHIFT_GIFT, TRAIT_LEVELS, budgetFor, canPlayPile, chooseWork, clockMinutes, combosFor, drawTo, endShift, isRun, newGame,
  planReceipts, playHand, playPile, rng, shiftOver, traitLevel,
  type ICard, type IdleState, type Rank, type SiteId,
} from './idle';

const card = (id: number, rank: number, site: SiteId = 'berries', extra: Partial<ICard> = {}): ICard => ({ id: 1000 + id, rank: rank as Rank, site, ...extra });

/** A small fixed berry table: Mochi and Banks on 5s. */
function table(over: Partial<IdleState> = {}, piles?: ICard[][]): IdleState {
  const s = newGame(7);
  return {
    ...s,
    agenda: [{ site: 'berries', crew: ['mochi', 'banks'], budget: 6, combos: [], done: false, earned: 0, receipts: 0 },
      { site: 'forest', crew: ['banks'], budget: 6, combos: [], done: false, earned: 0, receipts: 0 }],
    shiftIndex: 0, idea: null, hand: [], combat: null, chain: 0,
    table: {
      site: 'berries', budget: 2, used: 0,
      piles: piles ?? [[card(1, 9), card(2, 4)], [card(3, 2), card(4, 6)]],
      stock: [card(5, 1), card(6, 12)],
      foundations: [{ kin: 'mochi', top: card(7, 5), shift: 0, recent: [] }, { kin: 'banks', top: card(8, 5), shift: 0, recent: [] }],
    },
    ...over,
  };
}

describe('siloed worksites', () => {
  it('every deal holds one site only, crewed by the kin who chose it', () => {
    for (let seed = 1; seed < 30; seed++) {
      const s = newGame(seed);
      const t = s.table!;
      expect(t.piles.flat().every(c => c.site === t.site)).toBe(true);
      expect(t.stock.every(c => c.site === t.site)).toBe(true);
      expect(t.foundations.map(f => f.kin)).toEqual(s.agenda[0].crew);
      for (const k of t.foundations.map(f => f.kin)) expect(s.tasks[k]).toMatchObject({ kind: 'site', site: t.site });
    }
  });

  it('kin choose work from the village state, not the player: low food sends them foraging', () => {
    const s = { ...newGame(3), res: { wood: 0, food: 0, stone: 0 }, construction: null, idea: null, hand: [] };
    let food = 0;
    for (let i = 1; i <= 40; i++) {
      const tasks = chooseWork(s, rng(i), 'day');
      for (const t of Object.values(tasks)) if (t?.kind === 'site' && (t.site === 'berries' || t.site === 'pond')) food++;
    }
    expect(food).toBeGreaterThan(60);
  });

  it('a receipt pays the kin who took it, doubled when they like the work, +1 on a run-on', () => {
    let s = table();
    s = playPile(s, 0, { kind: 'foundation', index: 0 }); // 4 on Mochi, who likes berries
    expect(s.res.food).toBe(6 + 2);
    s = playPile(s, 1, { kind: 'foundation', index: 1 }); // 6 on Banks, who doesn't
    expect(s.res.food).toBe(6 + 3);
    const r = table({ chain: 4 });
    expect(playPile(r, 0, { kind: 'foundation', index: 0 }).res.food).toBe(6 + 3);
  });

  it('time moves in chunks of spent stock, not per receipt', () => {
    let s = table();
    const t0 = clockMinutes(s);
    s = playPile(s, 0, { kind: 'foundation', index: 0 });
    expect(clockMinutes(s)).toBe(t0);
    s = drawTo(s, { kind: 'foundation', index: 0 });
    expect(clockMinutes(s)).toBeGreaterThan(t0);
    expect(s.chain).toBe(0);
  });

  it('when the stock is spent and nothing moves, the shift is over and the table moves to the next site', () => {
    let s = table({}, [[card(1, 9)]]);
    s = { ...s, table: { ...s.table!, stock: [] } };
    expect(shiftOver(s)).toBe(true);
    s = endShift(s);
    expect(s.shiftIndex).toBe(1);
    expect(s.table?.site).toBe('forest');
    expect(s.table?.foundations.map(f => f.kin)).toEqual(['banks']);
  });

  it('after the last day shift comes dusk: supper, then the night or the next dawn', () => {
    let s = table({ res: { wood: 0, food: 10, stone: 0 } });
    s = { ...s, agenda: s.agenda.slice(0, 1), table: { ...s.table!, stock: [] } };
    s = endShift(s);
    expect(s.res.food).toBeLessThanOrEqual(10);
    expect(s.day).toBe(2);
    expect(s.phase).toBe('day');
  });

  it('a stride (six receipts) hands the player the kin gift', () => {
    let s = table();
    s = { ...s, table: { ...s.table!, foundations: [s.table!.foundations[0], { ...s.table!.foundations[1], shift: SHIFT_GIFT - 1 }] } };
    s = playPile(s, 1, { kind: 'foundation', index: 1 });
    expect(s.hand.map(h => h.kind)).toContain('dig');
  });

  it('kin level a trait at a site from their receipts, and it adds stock there', () => {
    const s = table();
    const skilled = { ...s, skills: { mochi: { berries: TRAIT_LEVELS[0] } } };
    expect(traitLevel(skilled.skills, 'mochi', 'berries')).toBe(1);
    expect(budgetFor(skilled, 'berries', ['mochi'], 'day')).toBe(budgetFor(s, 'berries', ['mochi'], 'day') + 1);
    const played = playPile(s, 0, { kind: 'foundation', index: 0 });
    expect(played.skills.mochi?.berries).toBe((s.skills.mochi?.berries ?? 0) + 1);
  });

  it('crew combos add stock: more kin on one site is better', () => {
    const s = table();
    expect(combosFor('berries', ['mochi', 'banks']).map(c => c.id)).toEqual(['old-friends', 'branch-and-basket']);
    const solo = budgetFor(s, 'berries', ['mochi'], 'day');
    const pair = budgetFor(s, 'berries', ['mochi', 'banks'], 'day');
    expect(pair).toBeGreaterThan(solo + 6);
  });

  it('an idea plays only at the site that makes what it needs, then the kin build it', () => {
    let s = table({ hand: [{ id: 1, kind: 'idea', building: 'rack' }], res: { wood: 20, food: 20, stone: 0 } });
    s = playHand(s, 1, { kind: 'idea-slot' });
    expect(s.idea?.building).toBe('rack');
    s = { ...s, idea: { ...s.idea!, got: 3 } };
    s = playPile(s, 1, { kind: 'idea' });
    expect(s.idea).toBeNull();
    expect(s.construction?.paid).toBe(true);
    const forestIdea = table({ hand: [{ id: 2, kind: 'idea', building: 'woodshed' }] });
    expect(playHand(forestIdea, 2, { kind: 'idea-slot' }).idea).toBeNull();
  });

  it('Dig swaps the front and back card of a column', () => {
    const s = playHand(table({ hand: [{ id: 1, kind: 'dig' }] }), 1, { kind: 'pile', index: 0 });
    expect(s.table!.piles[0].map(c => c.rank)).toEqual([4, 9]);
  });

  it('a slime that surfaces turns receipts into strikes', () => {
    let s = table({}, [[card(1, 9), card(2, 7, 'berries', { slime: true }), card(3, 4)], [card(4, 6)]]);
    s = playPile(s, 0, { kind: 'foundation', index: 0 });
    expect(s.combat).not.toBeNull();
    const hp = s.combat!.hp, food = s.res.food;
    s = playPile(s, 1, { kind: 'foundation', index: 1 });
    expect(s.combat?.hp ?? 0).toBe(hp - 2);
    expect(s.res.food).toBe(food);
  });

  it('the hand holds at most five cards', () => {
    const hand = Array.from({ length: HAND_MAX }, (_, i) => ({ id: 900 + i, kind: 'peek' as const }));
    let s = table({ hand });
    s = { ...s, table: { ...s.table!, foundations: [s.table!.foundations[0], { ...s.table!.foundations[1], shift: SHIFT_GIFT - 1 }] } };
    expect(playPile(s, 1, { kind: 'foundation', index: 1 }).hand).toHaveLength(HAND_MAX);
  });

  it('refuses a card that is not one rank away', () => {
    const s = table();
    expect(canPlayPile(s, 0, { kind: 'foundation', index: 0 })).toBe(true);
    const t = { ...s, table: { ...s.table!, foundations: [{ ...s.table!.foundations[0], top: card(9, 9) }] } };
    expect(canPlayPile(t, 0, { kind: 'foundation', index: 0 })).toBe(false);
  });

  it('recognises runs up and down, wrapping K-A', () => {
    expect(isRun([3, 4, 5, 6] as Rank[], 4)).toBe(true);
    expect(isRun([2, 1, 13, 12] as Rank[], 4)).toBe(true);
    expect(isRun([3, 4, 3, 4] as Rank[], 4)).toBe(false);
  });

  it('plays a long game without getting stuck', () => {
    let s = newGame(11);
    for (let n = 0; n < 3000 && s.day < 6; n++) {
      const [m] = planReceipts(s, 4, 500);
      if (m) s = playPile(s, m.pile, m.target);
      else if (s.table?.stock.length) s = drawTo(s, { kind: 'foundation', index: 0 });
      else s = endShift(s);
    }
    expect(s.day).toBeGreaterThanOrEqual(6);
    expect(s.receipts).toBeGreaterThan(100);
  });
});

describe('Ctrl auto-solve plan', () => {
  it('finds the longest chain of known receipts', () => {
    const s = table({}, [[card(1, 7), card(2, 6)], [card(3, 9), card(4, 4)]]);
    const one = { ...s, table: { ...s.table!, foundations: [s.table!.foundations[0]] } };
    expect(planReceipts(one).map(m => m.pile)).toEqual([0, 0]);
  });

  it('never plans through a face-down card or a slime', () => {
    const s = table({}, [[card(1, 7), card(2, 6, 'berries', { hidden: true })], [card(3, 4, 'berries', { slime: true })]]);
    expect(planReceipts(s)).toEqual([]);
  });

  it('stays fast on a full day deal', () => {
    const t = performance.now();
    planReceipts(newGame(99));
    expect(performance.now() - t).toBeLessThan(250);
  });
});
