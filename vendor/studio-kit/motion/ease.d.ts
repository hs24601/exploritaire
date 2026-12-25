import type { Ease, Value } from './types.ts';
/** A CSS curve: finds where x is u, and gives y there. */
export declare function curve(u: number, [x1, y1, x2, y2]: readonly [number, number, number, number]): number;
/** u runs 0 to 1. "back" goes a little past the end and settles. */
export declare function ease(u: number, how?: Ease): number;
export declare const isColour: (value: unknown) => value is string;
/** Between two values. Numbers, lists of the same length and colours blend; anything else changes on arrival. */
export declare function between(a: Value, b: Value, u: number): Value;
