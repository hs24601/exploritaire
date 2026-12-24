import { describe, expect, it } from 'vitest';
import { PLOTS, POND, PROJECTS } from '../../furrow/rules/data';
import { newGame } from '../../furrow/rules/game';
import { height, lushness, sampled, WATER } from './land';
import { createPace } from './quality';
import { springOf } from './valley';

describe('the valley', () => {
  it('brings spring on with every building, and all of it by the ribbon', () => {
    const { farm } = newGame(7), all = PROJECTS.map(p => p.id);
    const seen = all.map((_, n) => springOf({ ...farm, built: all.slice(0, n) }));
    expect(seen[0]).toBeLessThan(0.2);
    seen.slice(1).forEach((s, i) => expect(s).toBeGreaterThan(seen[i] + 0.1));
    expect(springOf({ ...farm, day: 14, built: all, ribbon: 1 })).toBe(1);
  });
  it('lies flat under the field, dips under the pond, and grows no grass on either', () => {
    const field = PLOTS.map(([x, z]) => height(x, z));
    expect(Math.max(...field) - Math.min(...field)).toBeLessThan(0.15);
    for (const [x, z] of PLOTS) expect(lushness(x, z)).toBe(0);
    expect(height(POND.x, POND.y)).toBeLessThan(WATER - 0.5);
    expect(lushness(POND.x, POND.y)).toBe(0);
  });
  it('reads close to the real ground from the sampled one', () => {
    const quick = sampled(height, 0, 0, 20, 12);
    for (let i = 0; i < 60; i++) { const x = (i * 7.31) % 19, z = (i * 3.17) % 11; expect(Math.abs(quick(x, z) - height(x, z))).toBeLessThan(0.12); }
  });
});
describe('keeping pace', () => {
  const run = (level: 'auto' | 'high' | 'low', dt: number, seconds: number) => { const pace = createPace(level); for (let t = 0; t < seconds; t += dt) pace.frame(dt); return pace.now; };
  it('gives ground only when frames run late', () => {
    expect(run('auto', 1 / 60, 20).sharp).toBe(1);
    expect(run('auto', 1 / 25, 4).sharp).toBeLessThan(1);
    expect(run('auto', 1 / 25, 40).mirror).toBe(false);
    expect(run('high', 1 / 25, 40).sharp).toBe(1);
  });
});
