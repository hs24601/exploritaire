import type { Picture } from './picture.ts';
import type { Sheet, View, XY } from './types.ts';
export interface Followed {
    at: XY; /** 0 to 1: how well it matched. Under about 0.6, look at it. */
    sure: number;
}
/** The spot in every pose of one view, from where it is in the first. It looks for the same patch of paint, so it suits a head better than a paw that opens and closes. */
export declare function followMark(picture: Picture, sheet: Sheet, view: View, [across, down]: XY, from?: string): Record<string, Followed>;
