import type { Pose } from '../motion/types.ts';
import { type Sheet, type View } from './types.ts';
type Grid = Pick<Sheet, 'cell' | 'views' | 'poses' | 'across' | 'turned' | 'clips' | 'gaps'>;
export interface Cell {
    col: number;
    row: number; /** Draw it mirrored. */
    flip: boolean;
}
export declare const columns: (sheet: Grid) => number;
export declare const rows: (sheet: Grid) => number;
/** How someone is seen. angle: which way they face against the way to the viewer, in radians. 0 is toward you, positive is turned to your right. */
export declare function viewOf(sheet: Grid, angle: number): {
    view: View;
    flip: boolean;
};
/** The cell for a pose, or the first of its stand-ins the sheet does have, so a game can ask for "cast" before anyone has painted it. */
export declare function cellOf(sheet: Grid, pose: string | readonly string[], view: View, flip?: boolean): Cell;
/** Which pose of a clip is on show after some seconds. Undefined when the sheet has no such clip. */
export declare function poseOf(sheet: Grid, clip: string, seconds: number, loop?: boolean): string | undefined;
export declare const clipSeconds: (sheet: Grid, clip: string) => number;
/** The cell for a pose from a motion: a "pose" by name wins over a "clip". */
export declare function show(sheet: Grid, pose: Pose, angle: number): Cell;
/** Where a named place on the body is in this cell, from where the feet stand: across, turned with the picture, and up. Both in cell heights, so times the height of the card. Undefined when nobody marked it. */
export declare function markOf(sheet: Grid & Pick<Sheet, 'ground' | 'marks'>, { col, row, flip }: Cell, name: string): readonly [across: number, up: number] | undefined;
/** Where a cell is in the texture: left, top, width, height, from 0 to 1 with 0 at the top. A mirrored one has a negative width. */
export declare function uvOf(sheet: Grid, { col, row, flip }: Cell): [number, number, number, number];
export {};
