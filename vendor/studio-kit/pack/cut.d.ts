import { type Picture } from './picture.ts';
import { type Sheet, type View } from './types.ts';
export interface Cut {
    id: string;
    subject: string;
    name: string;
    views: View[];
    poses: string[];
    low?: string[];
    clips?: Sheet['clips'];
    /** One finished cell, in pixels. Left out: 256. */ cell?: number;
    /** How much of the cell someone standing fills. Left out: 0.92. */ fill?: number;
    /** Where the feet go, from the top. Left out: 0.96. */ ground?: number;
    /** Bring poses that were painted larger or smaller than standing back to its size. */ even?: boolean;
    made?: Partial<Sheet['made']>;
    metres?: number;
}
export interface Figure {
    pose: string;
    view: View; /** Its size as painted against standing, and the size it was given. */
    was: number;
    now: number;
}
/** One figure on its own, and where it goes in the finished sheet: whoever draws it scales it to width and height. */
export interface Placed {
    figure: Picture;
    left: number;
    top: number;
    width: number;
    height: number;
}
export interface CutPlan {
    pack: Sheet; /** The finished sheet's size. */
    width: number;
    height: number;
    placed: Placed[];
    figures: Figure[];
    notes: string[];
}
/** Takes out a plain background from the edges in, with soft edges. "none": the picture is already cut out. "pale": it did, but the ground was too pale to be sure of the edges. */
export declare function clear(picture: Picture): 'none' | 'pale' | 'clean';
/** Works out the whole cut. The picture's own bytes are changed: its background is taken out. */
export declare function planCut(picture: Picture, how: Cut): CutPlan;
