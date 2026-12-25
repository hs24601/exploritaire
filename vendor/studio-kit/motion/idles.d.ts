import type { Idle, Value, Way } from './types.ts';
type Moves = [of: string, value: Value, way: Way][];
export interface IdleKind {
    about: string;
    with: Readonly<Record<string, number>>;
    run: (now: number, using: Readonly<Record<string, number>>) => Moves;
}
/** Adds a kind of idle, or replaces one. */
export declare const teach: (name: string, kind: IdleKind) => void;
export declare const idleKinds: () => ReadonlyMap<string, IdleKind>;
export declare function idle(one: Idle, now: number): Moves;
export {};
