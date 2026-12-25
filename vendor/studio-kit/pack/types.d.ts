export declare const PACK: "pack/1", INDEX: "packs/1";
export declare const KINDS: readonly ["art", "sheet", "sound", "model"];
export type Kind = (typeof KINDS)[number];
/** draft: still being looked at. approved: a person said yes, and it may ship. retired: kept for the record, no longer used. */
export declare const STATES: readonly ["draft", "approved", "retired"];
export type State = (typeof STATES)[number];
export type XY = readonly [number, number];
/** How it came to be. Enough to make it again, or to see why it cannot be. */
export interface Made {
    /** The tool or person: "ImageGen", "Blender 5.2", "Eric". */ by: string;
    /** Year-month-day. */ on: string;
    prompt?: string;
    /** What it was made from, and as what: { "what": "hero-walk", "as": "pose" }. */ from?: readonly {
        what: string;
        as?: string;
    }[];
    /** Where the full record is kept, if somewhere else: a ledger line, a job id. Never a private path. */ record?: string;
}
interface Common {
    format: typeof PACK;
    /** Lowercase words joined by hyphens. The folder has the same name. It never changes meaning: a new drawing of the same thing raises the revision, a different thing gets a new id. */ id: string;
    revision: number;
    /** Who or what it shows: "fox", "banner", "bell". */ subject: string;
    name: string;
    about?: string;
    tags?: readonly string[];
    /** Left out: draft. */ state?: State;
    /** File names in the folder, by what each is for. */ files: Readonly<Record<string, string>>;
    made: Made;
    notes?: string;
}
/** One picture. files: color (flat colour or finished paint), and line (ink) if it is kept apart, registered pixel for pixel. */
export interface Art extends Common {
    kind: 'art';
    size: XY;
    /** The point that stays put when it is placed or swapped, 0 to 1 across and down. */ pivot: XY;
    /** Where it touches the ground, in the same units. */ contacts?: readonly XY[];
    /** paint: finished, use as it is. flat: unshaded colour for a renderer to paint and light. */ finish: 'paint' | 'flat';
    facing?: 'left' | 'right' | 'front' | 'back' | 'three-quarter-left' | 'three-quarter-right';
    /** Poses that swap in place share a family, and one scale. */ family?: string;
    /** How tall the subject would be standing upright, in pixels, even when crouched. */ tall?: number;
    palette?: Readonly<Record<string, string>>;
}
/** The way someone is turned, from facing you to facing away. */
export declare const VIEWS: readonly ["front", "front-side", "side", "back-side", "back"];
export type View = (typeof VIEWS)[number];
export interface PaintedClip {
    poses: readonly string[];
    fps: number;
    loop?: boolean; /** Which picture the blow, the catch or the note lands on, from 0. */
    hit?: number;
}
/** Many pictures of one character on an even grid. files: color, and line or normal if there are any. */
export interface Sheet extends Common {
    kind: 'sheet';
    /** One cell, in pixels. */ cell: XY;
    /** Left to right, or top to bottom when across is "poses". */ views: readonly View[];
    poses: readonly string[];
    /** What runs left to right. Left out: "views". */ across?: 'views' | 'poses';
    /** Which way a side view looks. The other way is mirrored. Left out: "right". */ turned?: 'left' | 'right';
    /** Where the feet stand in every cell, 0 to 1 across and down. */ ground: XY;
    /** How tall the subject is standing, in pixels of a cell. */ tall: number;
    /** And in the world, in metres, so everyone is the right size beside each other. */ metres?: number;
    clips: Readonly<Record<string, PaintedClip>>;
    /** Poses that are meant to be shorter than standing: crouch, sit, down. */ low?: readonly string[];
    /** Cells that are empty on purpose: [pose, view]. */ gaps?: readonly (readonly [string, View])[];
    /** Places on the body by name, such as "head" or "hand": by pose, then by view, as [across, down] from 0 to 1 of the cell. What is worn or held follows them. */
    marks?: Readonly<Record<string, Readonly<Record<string, Readonly<Partial<Record<View, XY>>>>>>>;
    palette?: Readonly<Record<string, string>>;
}
/** files: sound, or sound and spare (a second format). */
export interface Sound extends Common {
    kind: 'sound';
    bus: 'music' | 'ambience' | 'effect' | 'voice';
    seconds: number;
    loop?: boolean;
    /** 1 is as recorded. */ gain?: number;
    /** Beats a minute, for music that others keep time with. */ bpm?: number;
}
/** files: model (a .glb). Metres, +Y up, faces +Z, feet at 0. */
export interface Model extends Common {
    kind: 'model';
    /** Height in metres. */ tall: number;
    /** The most triangles it may have. */ budget?: number;
    /** Animations a game may play, by the names in the file. */ clips?: Readonly<Record<string, {
        loop?: boolean;
        hit?: number;
    }>>;
}
export type Pack = Art | Sheet | Sound | Model;
/** What a page loads: every pack it may use, with the files under names that change when they do. */
export type Entry = Pack extends infer P ? P extends Pack ? Omit<P, 'format' | 'made' | 'notes'> : never : never;
export interface PackIndex {
    format: typeof INDEX;
    packs: Readonly<Record<string, Entry>>;
}
export {};
