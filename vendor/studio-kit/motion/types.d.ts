export declare const MOTION: "motion/1";
/** A number, a list of numbers (a point, a size), a colour ("#rrggbb"), or a word or switch that changes at once (a pose name). */
export type Value = number | readonly number[] | string | boolean;
export declare const EASES: readonly ["smooth", "linear", "hold", "in", "out", "back"];
/** A named ease, or a curve [x1, y1, x2, y2] as in CSS. It shapes the way from this key to the next. */
export type Ease = (typeof EASES)[number] | readonly [number, number, number, number];
/** Seconds into its part, the value there, and how to leave it. */
export type Key = readonly [at: number, value: Value, ease?: Ease];
/** How a track joins what is already there. set: takes over. add: on top of it. times: scales it. */
export declare const WAYS: readonly ["set", "add", "times"];
export type Way = (typeof WAYS)[number];
/** One property of one part in the cast, over time. */
export interface Track {
    /** Who: a role, such as "who", "foe" or "camera". The player is told which real thing plays it. */
    on: string;
    /** What: "x", "y", "s" (size), "r" (degrees), "o" (opacity), "pose", or any name the binding understands. */
    of: string;
    /** The part these keys belong to. Left out: the first part. */
    in?: string;
    /** Left out: "set". */
    way?: Way;
    /** Pictures a second for this track, for movement drawn on twos (12). Left out: every frame. */
    fps?: number;
    keys: readonly Key[];
}
/** Something that happens: a sound, a flash, the blow landing. The player calls it once as the time passes. */
export interface Cue {
    at: number;
    /** What: "sound", "hit", "burst"… The kit does not decide what these mean. */
    do: string;
    in?: string;
    /** Lasts this long. The player says when it starts and when it ends. */
    for?: number;
    with?: Readonly<Record<string, unknown>>;
}
/** A held breath: every track and clip freezes at this moment for a while, then goes on. A blow landing (hit-stop).
 *  All other times in the motion are written as if it were not there; the player makes room for it. */
export interface Stop {
    at: number;
    for: number;
    in?: string;
}
/** Starts a clip: a painted cycle in a sheet, or an animation in a 3D model. It plays until the next one on the same role.
 *  In the pose this gives clip (its name), clipT (seconds into it), clipLoop, and while blending wasClip, wasT, wasLoop and mix (0 the old one, 1 the new). */
export interface Clip {
    on: string;
    clip: string;
    at: number;
    in?: string;
    /** Seconds to blend from the clip before. Painted sheets change at once and ignore it. */ blend?: number;
    /** Seconds into the clip to begin at. */ from?: number;
    speed?: number;
    loop?: boolean;
}
/** A small endless movement laid over the tracks, by name: breathe, sway, bob, drift, shiver. */
export interface Idle {
    on: string;
    is: string;
    in?: string;
    with?: Readonly<Record<string, number>>;
}
/** A stretch of time with its own clock. A part that waits holds at its end until it is told to go on (a reader's tap, a choice). */
export interface Part {
    id: string;
    length: number;
    wait?: boolean;
}
export interface Motion {
    format: typeof MOTION;
    id: string;
    name?: string;
    /** Left out: one part as long as its last key or cue. */
    parts?: readonly Part[];
    /** Starts again from the first part. */
    loop?: boolean;
    /** What each role is for, for whoever casts it. */
    cast?: Readonly<Record<string, string>>;
    tracks: readonly Track[];
    clips?: readonly Clip[];
    cues?: readonly Cue[];
    stops?: readonly Stop[];
    idles?: readonly Idle[];
    notes?: string;
}
/** Where in a motion: which part, and seconds into it. */
export interface Place {
    part: number;
    t: number;
}
/** What one thing should look like just now. */
export type Pose = Record<string, Value>;
/** Everyone in the cast, by role. */
export type Frame = Record<string, Pose>;
