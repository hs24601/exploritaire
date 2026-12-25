import type { Clip, Cue, Frame, Idle, Key, Motion, Part, Place, Stop, Way } from './types.ts';
interface Line {
    on: string;
    of: string;
    way: Way; /** Keys by part, in time order, and each part's own picture rate. */
    keys: (readonly Key[] | undefined)[];
    fps: (number | undefined)[];
}
export interface Ready {
    motion: Motion; /** With room made for the stops: a place is always in seconds as watched. */
    parts: readonly Part[];
    stops: Stop[][];
    lines: Line[];
    cues: Cue[][]; /** Clips by role, in the order they start. */
    clips: Map<string, {
        clip: Clip;
        part: number;
    }[]>;
    idles: {
        idle: Idle;
        part: number;
    }[];
    length: number;
}
/** Sorts a motion once for playing. Kept for as long as the motion is. */
export declare function ready(motion: Motion): Ready;
export interface Look {
    now?: number; /** Less movement: every part shows its end at once, and idles are still. */
    still?: boolean; /** Which real thing plays each role. Left out: the role's own name. */
    as?: (role: string) => string; /** How long each part really lasted, waiting included, so a clip carried over a wait does not skip. Left out: as written. */
    spent?: readonly number[];
}
/** Lays a motion over a frame. Call it once for each motion playing, first to last. */
export declare function lay(frame: Frame, motion: Motion, place: Place, { now, still, as, spent }?: Look): Frame;
/** The whole cast at one moment. */
export declare const at: (motion: Motion, place: Place | number, look?: Look) => Frame;
/** Seconds from the very start, as a part and seconds into it. Waiting is not counted. */
export declare function placeOf(motion: Motion, seconds: number): Place;
export declare const secondsOf: (motion: Motion, { part, t }: Place) => number;
/** A written time in a part, as seconds into that part when watched, and back. They differ only after a stop. */
export declare const seenAt: (motion: Motion, part: number, t: number) => number;
export declare const writtenTime: (motion: Motion, part: number, t: number) => number;
/** Its parts as watched: the names, how long each is with its stops, and which wait. */
export declare const partsOf: (motion: Motion) => readonly Part[];
export declare const lengthOf: (motion: Motion) => number;
export {};
