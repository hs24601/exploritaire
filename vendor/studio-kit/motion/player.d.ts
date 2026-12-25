import type { Cue, Frame, Motion, Place, Pose } from './types.ts';
/** start: it begins (or simply happens). end: a lasting cue is over. */
export type Moment = 'start' | 'end';
export interface Rung {
    cue: Cue;
    when: Moment; /** The motion was hurried past this moment, so it is told late: let the blow land, leave out the sound. */
    late: boolean;
}
export interface Playing {
    /** Rate of time: 1 is as written. */ speed?: number;
    /** Less movement: parts show their end at once and idles are still. Cues still come at their time. */ still?: boolean;
    onCue?: (rung: Rung) => void;
    /** A part has begun, by name. */ onPart?: (id: string) => void;
}
export declare class Player {
    readonly motion: Motion;
    private readonly with_;
    /** Where it is. t runs on past the end of a part that waits, so a held picture can keep breathing. */
    place: Place;
    /** Seconds since it started, waiting included. */ now: number;
    over: boolean;
    speed: number;
    still: boolean;
    private told;
    private spent;
    private open;
    private going;
    constructor(motion: Motion, with_?: Playing);
    get part(): string;
    /** Holding at the end of a part until next() is called. */
    get waiting(): boolean;
    /** Moves on by some seconds. A long gap tells every cue in it, in order. */
    tick(seconds: number): this;
    /** On to the next part. Cues not reached yet are told as late. False when there was nowhere to go. */
    next(): boolean;
    /** Straight to the end: everything left is told as late, in order. */
    finish(): void;
    /** Jumps somewhere without telling any cue: an editor's scrub bar. A number is seconds from the very start. */
    seek(to: Place | number): this;
    /** Lasting cues that are under way: the beds and glows that should be on right now. */
    get lasting(): readonly Cue[];
    /** Lays the motion over a frame, for now. */
    lay(frame: Frame, as?: (role: string) => string): Frame;
    private enter;
    private end;
    private tell;
    private shut;
}
/** How a real thing takes its pose. A property that is missing means "as you were", so nothing is left bent when a motion ends. */
export type Bind<T> = (thing: T, pose: Pose) => void;
export interface Run extends Playing {
    keep?: boolean; /** Drawn after those with a lower number. Left out: 0. */
    over?: number;
    /** Only one motion at a time in this slot, for whoever plays the first role: "body", "mouth". The one before is hurried to its end, so the cues it still had come late and no blow is lost. */ slot?: string;
}
export interface Act {
    readonly player: Player; /** Resolves at the end, or when stopped. True: it reached the end. */
    readonly done: Promise<boolean>;
    next(): boolean;
    finish(): void;
    stop(): void;
}
/** Everything that is playing, on any number of things. Two motions on one thing are joined before it is touched. */
export declare class Deck<T extends object = object> {
    private readonly bind;
    private acts;
    private names;
    private things;
    private count;
    private touched;
    constructor(bind: Bind<T>);
    get size(): number;
    /** cast says who plays each role. A role nobody plays is left out, which is not an error. */
    play(motion: Motion, cast: Readonly<Record<string, T>>, run?: Run): Act;
    /** Moves everything on, then gives each thing one finished pose. */
    tick(seconds: number): void;
    /** Stops everything and puts everyone back as they were. */
    clear(): void;
    private nameOf;
}
