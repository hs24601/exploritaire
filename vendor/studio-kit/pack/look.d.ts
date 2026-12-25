import { type Picture } from './picture.ts';
import type { Sheet } from './types.ts';
export interface Look {
    errors: string[];
    warnings: string[];
    facts: Record<string, number | string>; /** What was found, by "pose/view", for showing on the sheet itself. */
    marks: Record<string, string[]>;
}
export declare function lookOver(pack: Sheet, picture: Picture): Look;
