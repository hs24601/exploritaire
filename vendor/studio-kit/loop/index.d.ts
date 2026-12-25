export interface Beat {
    dt: number; /** Seconds of running time so far. */
    now: number; /** Real seconds since the last frame, never slowed: for buttons and menus. */
    real: number;
}
export interface Listen {
    order?: number; /** At most this many times a second, for things drawn on twos (12) or slow meters (4). */
    fps?: number;
}
type Raf = (run: (ms: number) => void) => number;
export declare function createLoop(raf?: Raf, page?: Pick<Document, 'hidden' | 'addEventListener'> | null): {
    /** Rate of time for everything: 0.5 is half speed. */ speed: number;
    /** A test sets this and then calls step(): no frame comes by itself, so every run is the same. */ manual: boolean;
    /** Asks for time. Returns how to stop asking. */
    add(run: (beat: Beat) => void, { order, fps }?: Listen): () => void;
    /** Freezes everything for a moment: a blow landing. A second blow does not add to the first. */
    stop(seconds: number): void;
    /** Moves on by hand, in even frames of a 60th. */
    step(seconds: number): void;
    readonly now: number;
    /** How the last two seconds went: the middle frame and the slow ones, in milliseconds. */
    readonly pace: {
        middle: number;
        slow: number;
        frames: number;
    };
};
export type Loop = ReturnType<typeof createLoop>;
/** The page's own. Everything on a page should use this one. */
export declare const loop: Loop;
export interface Pace<T> {
    readonly step: number;
    readonly now: T; /** Feed it every frame's real seconds. True when the step changed. */
    frame(real: number): boolean;
}
/** Gives ground when frames run late, and takes it back slowly. steps go from everything to the least. target is frames a second to hold. */
export declare function createPace<T>(steps: readonly T[], { first, target, fixed }?: {
    first?: number;
    target?: number;
    fixed?: boolean;
}): Pace<T>;
/** The person has asked their system for less movement. */
export declare const wantsStill: () => boolean;
export {};
