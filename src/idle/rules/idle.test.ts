import { describe, expect, it } from 'vitest';
import {
  BUILDINGS, DAY_MINUTES, HAND_MAX, SHIFT, TIME, canPlayPile, drawTo, isRun, newGame, owners, phaseAt, planReceipts, playHand, playPile,
  type ICard, type IdleState, type Rank,
} from './idle';

const card = (id: number, rank: number, el: ICard['el'] = 'wood', extra: Partial<ICard> = {}): ICard => ({ id: 1000 + id, rank: rank as Rank, el, ...extra });

/** A small fixed table: two columns, Mochi and Banks on 5s. */
function table(over: Partial<IdleState> = {}): IdleState {
  const s = newGame(7);
  return {
    ...s,
    piles: [[card(1, 9), card(2, 4, 'food')], [card(3, 2), card(4, 6, 'wood')]],
    stock: [card(5, 1), card(6, 12)],
    foundations: [{ owner: 'mochi', top: card(7, 5), shift: 0, recent: [] }, { owner: 'banks', top: card(8, 5), shift: 0, recent: [] }],
    hand: [],
    ...over,
  };
}

describe('idle golf', () => {
  it('deals a day tableau with two kin foundations', () => {
    const s = newGame(1);
    expect(s.phase).toBe('day');
    expect(s.piles).toHaveLength(7);
    expect(s.piles.every(p => p.length === 4)).toBe(true);
    expect(s.foundations.map(f => f.owner)).toEqual(['mochi', 'banks']);
    expect(s.hand.map(h => h.kind)).toEqual(['idea', 'dig', 'wild']);
  });

  it('pays receipts as kin work output, doubled for what the kin likes, and moves the clock', () => {
    let s = table();
    s = playPile(s, 0, { kind: 'foundation', index: 0 }); // food 4 on Mochi (likes food)
    expect(s.res.food).toBe(2);
    expect(s.minutes).toBe(TIME.receipt);
    s = playPile(s, 1, { kind: 'foundation', index: 1 }); // wood 6 on Banks (likes wood)
    expect(s.res.wood).toBe(2);
    expect(s.chain).toBe(2);
  });

  it('refuses a card that is not one rank away', () => {
    const s = table();
    expect(canPlayPile(s, 0, { kind: 'foundation', index: 0 })).toBe(true);
    const t = { ...s, foundations: [{ ...s.foundations[0], top: card(9, 9) }, s.foundations[1]] };
    expect(canPlayPile(t, 0, { kind: 'foundation', index: 0 })).toBe(false);
  });

  it('a stock draw takes an hour and breaks the chain', () => {
    let s = table({ chain: 3 });
    s = drawTo(s, { kind: 'foundation', index: 1 });
    expect(s.minutes).toBe(TIME.draw);
    expect(s.chain).toBe(0);
    expect(s.foundations[1].top?.rank).toBe(12);
  });

  it('dusk deals the night tableau and the Hearth takes over', () => {
    let s = table({ minutes: DAY_MINUTES - 30 });
    s = drawTo(s, { kind: 'foundation', index: 0 });
    expect(s.phase).toBe('night');
    expect(phaseAt(s.minutes)).toBe('night');
    expect(s.foundations.map(f => f.owner)).toEqual(['hearth']);
    expect(s.piles).toHaveLength(4);
    expect(s.piles.every(p => p.slice(0, -1).every(c => c.hidden) && !p[p.length - 1].hidden)).toBe(true);
  });

  it('a nocturnal kin holds a night foundation and widens the night deal', () => {
    const s = { ...table(), kin: ['mochi', 'banks', 'cir'] as IdleState['kin'] };
    expect(owners(s, 'night')).toEqual(['cir', 'hearth']);
    const n = drawTo({ ...s, minutes: DAY_MINUTES - 10 }, { kind: 'foundation', index: 0 });
    expect(n.piles).toHaveLength(5);
  });

  it('a finished shift hands the player the kin gift', () => {
    let s = table();
    s = { ...s, foundations: [s.foundations[0], { ...s.foundations[1], shift: SHIFT - 1 }] };
    s = playPile(s, 1, { kind: 'foundation', index: 1 });
    expect(s.hand.map(h => h.kind)).toContain('dig');
    expect(s.foundations[1].shift).toBe(0);
  });

  it('Dig swaps the front and back card of a column', () => {
    let s = table({ hand: [{ id: 1, kind: 'dig' }] });
    s = playHand(s, 1, { kind: 'pile', index: 0 });
    expect(s.piles[0].map(c => c.rank)).toEqual([4, 9]);
    expect(s.hand).toHaveLength(0);
  });

  it('Wild opens a foundation to any card', () => {
    let s = table({ hand: [{ id: 1, kind: 'wild' }], foundations: [{ owner: 'mochi', top: card(9, 12), shift: 0, recent: [] }, { owner: 'banks', top: card(10, 12), shift: 0, recent: [] }] });
    expect(canPlayPile(s, 0, { kind: 'foundation', index: 0 })).toBe(false);
    s = playHand(s, 1, { kind: 'foundation', index: 0 });
    expect(canPlayPile(s, 0, { kind: 'foundation', index: 0 })).toBe(true);
  });

  it('an idea foundation fills from matching receipts, then the kin build it unattended', () => {
    let s = table({ hand: [{ id: 1, kind: 'idea', building: 'woodshed' }], res: { wood: 20, food: 0, stone: 0 } });
    s = playHand(s, 1, { kind: 'idea-slot' });
    expect(s.idea?.building).toBe('woodshed');
    s = { ...s, idea: { ...s.idea!, got: { wood: BUILDINGS.woodshed.needs.wood! - 1 } } };
    s = playPile(s, 1, { kind: 'idea' }); // the wood 6
    expect(s.idea).toBeNull();
    expect(s.construction?.building).toBe('woodshed');
    // Paid on the next tick, then built as the clock runs.
    for (let i = 0; i < 6 && !s.buildings.length; i++) s = drawTo({ ...s, stock: [card(50 + i, 3), card(60 + i, 3)] }, { kind: 'foundation', index: 0 });
    expect(s.buildings.map(b => b.building)).toEqual(['woodshed']);
    expect(s.res.wood).toBeLessThan(20);
  });

  it('a slime that surfaces turns receipts into strikes until it bursts', () => {
    let s = table({ piles: [[card(1, 9), card(2, 7, 'food', { slime: true }), card(3, 4, 'food')], [card(4, 6)]] });
    s = playPile(s, 0, { kind: 'foundation', index: 0 });
    expect(s.combat).not.toBeNull();
    const hp = s.combat!.hp;
    const food = s.res.food;
    s = playPile(s, 1, { kind: 'foundation', index: 1 }); // Banks fights for 2
    expect(s.combat?.hp ?? 0).toBe(hp - 2);
    expect(s.res.food).toBe(food);
  });

  it('the hand holds at most five cards', () => {
    const hand = Array.from({ length: HAND_MAX }, (_, i) => ({ id: 900 + i, kind: 'sundial' as const }));
    let s = table({ hand });
    s = { ...s, foundations: [s.foundations[0], { ...s.foundations[1], shift: SHIFT - 1 }] };
    s = playPile(s, 1, { kind: 'foundation', index: 1 });
    expect(s.hand).toHaveLength(HAND_MAX);
  });

  it('recognises runs up and down, wrapping K-A', () => {
    expect(isRun([3, 4, 5, 6] as Rank[], 4)).toBe(true);
    expect(isRun([2, 1, 13, 12] as Rank[], 4)).toBe(true);
    expect(isRun([3, 4, 3, 4] as Rank[], 4)).toBe(false);
  });
});

describe('Ctrl auto-solve plan', () => {
  it('finds the longest chain of known receipts', () => {
    const s = table({
      piles: [[card(1, 7), card(2, 6)], [card(3, 9), card(4, 4)]],
      foundations: [{ owner: 'mochi', top: card(7, 5), shift: 0, recent: [] }],
    });
    // 6 then 7 (column 0), or 4 alone: the plan takes the longer line first.
    const plan = planReceipts(s);
    expect(plan.map(m => m.pile)).toEqual([0, 0]);
  });

  it('never plans through a face-down card or a slime', () => {
    const s = table({
      piles: [[card(1, 7), card(2, 6, 'wood', { hidden: true })], [card(3, 4, 'wood', { slime: true })]],
      foundations: [{ owner: 'mochi', top: card(7, 5), shift: 0, recent: [] }],
    });
    expect(planReceipts(s)).toEqual([]);
  });

  it('stays fast on a full day deal', () => {
    const s = newGame(99);
    const t = performance.now();
    planReceipts(s);
    expect(performance.now() - t).toBeLessThan(250);
  });
});
