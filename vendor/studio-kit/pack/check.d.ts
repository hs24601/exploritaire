import type { Findings } from '../motion/check.ts';
import { KINDS } from './types.ts';
/** Files each kind must have, and may have. */
export declare const FILES: Record<(typeof KINDS)[number], {
    must: string[];
    may: string[];
    ends: RegExp;
}>;
export declare function checkManifest(value: unknown): Findings;
