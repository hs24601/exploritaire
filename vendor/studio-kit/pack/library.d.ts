import { type Entry, type Kind, type PackIndex } from './types.ts';
export type Of<K extends Kind> = Extract<Entry, {
    kind: K;
}>;
export declare class Library {
    readonly index: PackIndex;
    private readonly base;
    private pictures;
    private bytes;
    /** base: where the files are, ending in a slash. */
    constructor(index: PackIndex, base: string);
    /** Opens an index made by "kit build". */
    static open(url: string): Promise<Library>;
    has(id: string): boolean;
    /** A pack of a certain kind. Says plainly when it is missing or something else. */
    get<K extends Kind>(id: string, kind: K): Of<K>;
    find(test: (pack: Entry) => boolean): Entry[];
    /** The address of one of a pack's files. */
    url(id: string, file?: string): string;
    picture(id: string, file?: string): Promise<HTMLImageElement>;
    data(id: string, file?: string): Promise<ArrayBuffer>;
    /** Lets go of a pack's files, so the browser can free them. */
    drop(id: string): void;
}
