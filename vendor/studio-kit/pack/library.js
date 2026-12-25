// The packs a page may use, and their files, each fetched once.
import { INDEX } from "./types.js";
export class Library {
    index;
    base;
    pictures = new Map();
    bytes = new Map();
    /** base: where the files are, ending in a slash. */
    constructor(index, base) {
        this.index = index;
        this.base = base;
        if (index.format !== INDEX)
            throw new Error(`expected a "${INDEX}" index, not ${JSON.stringify(index.format)}`);
    }
    /** Opens an index made by "kit build". */
    static async open(url) { const answer = await fetch(url); if (!answer.ok)
        throw new Error(`${url}: ${answer.status}`); return new Library(await answer.json(), url.slice(0, url.lastIndexOf('/') + 1)); }
    has(id) { return id in this.index.packs; }
    /** A pack of a certain kind. Says plainly when it is missing or something else. */
    get(id, kind) {
        const pack = this.index.packs[id];
        if (!pack)
            throw new Error(`no pack called "${id}"`);
        if (pack.kind !== kind)
            throw new Error(`"${id}" is a ${pack.kind}, not a ${kind}`);
        return pack;
    }
    find(test) { return Object.values(this.index.packs).filter(test); }
    /** The address of one of a pack's files. */
    url(id, file) {
        const pack = this.index.packs[id];
        if (!pack)
            throw new Error(`no pack called "${id}"`);
        const name = pack.files[file ?? { art: 'color', sheet: 'color', sound: 'sound', model: 'model' }[pack.kind]];
        if (!name)
            throw new Error(`"${id}" has no ${file} file`);
        return this.base + name;
    }
    picture(id, file) {
        const url = this.url(id, file);
        let got = this.pictures.get(url);
        if (!got) {
            got = new Promise((resolve, reject) => { const image = new Image(); image.decoding = 'async'; image.onload = () => resolve(image); image.onerror = () => { this.pictures.delete(url); reject(new Error(`could not load ${url}`)); }; image.src = url; });
            this.pictures.set(url, got);
        }
        return got;
    }
    data(id, file) {
        const url = this.url(id, file);
        let got = this.bytes.get(url);
        if (!got) {
            got = fetch(url).then(answer => { if (!answer.ok)
                throw new Error(`${url}: ${answer.status}`); return answer.arrayBuffer(); });
            got.catch(() => this.bytes.delete(url));
            this.bytes.set(url, got);
        }
        return got;
    }
    /** Lets go of a pack's files, so the browser can free them. */
    drop(id) { const pack = this.index.packs[id]; if (pack)
        for (const name of Object.values(pack.files)) {
            this.pictures.delete(this.base + name);
            this.bytes.delete(this.base + name);
        } }
}
