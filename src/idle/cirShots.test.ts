import { describe, expect, it } from 'vitest';
import { landingShotProgress } from './cirShots';
import { meteorCastDuration } from '../book/meteorCast';

describe('Cir landing shot timing', () => {
  const total = meteorCastDuration(1.6) * 3;
  it('uses only the final 1500 milliseconds of the tripled cinematic', () => {
    expect(total).toBeCloseTo(13.5);
    expect(landingShotProgress(11.999, total)).toBe(0);
    expect(landingShotProgress(12, total)).toBeCloseTo(0);
    expect(landingShotProgress(12.75, total)).toBeCloseTo(.5);
    expect(landingShotProgress(13.5, total)).toBe(1);
    expect(landingShotProgress(14, total)).toBe(1);
  });
  it('lands directly in the authored shot for reduced motion', () => {
    expect(landingShotProgress(0, .55, true)).toBe(1);
  });
});
