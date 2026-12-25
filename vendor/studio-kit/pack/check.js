import { KINDS, PACK, STATES, VIEWS } from "./types.js";
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/, HEX = /^#[0-9a-f]{6}$/i, DAY = /^\d{4}-\d{2}-\d{2}$/, FILE = /^[^/\\:]+\.[a-z0-9]+$/i;
const object = (value) => typeof value === 'object' && value !== null && !Array.isArray(value), text = (value) => typeof value === 'string' && value.trim() !== '';
const above = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0, xy = (value, test) => Array.isArray(value) && value.length === 2 && value.every(v => typeof v === 'number' && test(v));
const share = (v) => v >= 0 && v <= 1, whole = (v) => Number.isInteger(v) && v > 0;
/** Files each kind must have, and may have. */
export const FILES = {
    art: { must: ['color'], may: ['line', 'normal', 'master'], ends: /\.(png|webp|avif)$/i }, sheet: { must: ['color'], may: ['line', 'normal', 'master'], ends: /\.(png|webp|avif)$/i },
    sound: { must: ['sound'], may: ['spare'], ends: /\.(wav|ogg|mp3|m4a|flac|webm)$/i }, model: { must: ['model'], may: ['source'], ends: /\.glb$/i },
};
export function checkManifest(value) {
    const errors = [], warnings = [], need = (good, say) => { if (!good)
        errors.push(say); return good; }, hint = (good, say) => { if (!good)
        warnings.push(say); };
    if (!object(value))
        return { errors: ['pack.json must hold a JSON object'], warnings };
    const pack = value;
    need(pack.format === PACK, `format is ${JSON.stringify(pack.format)}, expected "${PACK}"`);
    need(text(pack.id) && ID.test(pack.id) && pack.id.length <= 64, 'id must be lowercase words joined by hyphens, such as "fox-walk"');
    need(whole(pack.revision), 'revision must be a whole number from 1');
    need(text(pack.subject), 'subject must say who or what it shows');
    need(text(pack.name), 'name must be a short name for people');
    if (pack.state !== undefined)
        need(STATES.includes(pack.state), `state is ${JSON.stringify(pack.state)}, expected one of ${STATES.join(', ')}`);
    if (pack.tags !== undefined)
        need(Array.isArray(pack.tags) && pack.tags.every(text), 'tags must be a list of words');
    if (need(object(pack.made), 'made must say how it came to be: { "by", "on" }')) {
        need(text(pack.made.by), 'made.by must name the tool or the person');
        need(text(pack.made.on) && DAY.test(pack.made.on), 'made.on must be a date such as 2026-12-24');
        if (pack.made.from !== undefined)
            need(Array.isArray(pack.made.from) && pack.made.from.every(one => object(one) && text(one.what)), 'made.from must be a list of { "what", "as" }');
        hint(!/imagegen|midjourney|flux|sdxl|comfy|dall/i.test(String(pack.made.by)) || text(pack.made.prompt) || text(pack.made.record), 'made by an image model, but neither the prompt nor a record is kept, so it cannot be made again');
    }
    if (!need(KINDS.includes(pack.kind), `kind is ${JSON.stringify(pack.kind)}, expected one of ${KINDS.join(', ')}`))
        return { errors, warnings };
    const { must, may, ends } = FILES[pack.kind];
    if (need(object(pack.files), `files must name the files in the folder, such as { "${must[0]}": "…" }`)) {
        for (const name of must)
            need(text(pack.files[name]), `files.${name} is missing`);
        for (const [name, file] of Object.entries(pack.files)) {
            hint(must.includes(name) || may.includes(name), `files.${name} is not one a ${pack.kind} uses (${[...must, ...may].join(', ')})`);
            if (need(text(file) && FILE.test(file), `files.${name} must be a file name in this folder, not a path`) && (must.includes(name) || ['line', 'normal', 'spare'].includes(name)))
                need(ends.test(file), `files.${name} is ${file}, which is not a kind of file a ${pack.kind} can use`);
        }
    }
    const palette = pack.palette;
    if (palette !== undefined)
        need(object(palette) && Object.values(palette).every(v => text(v) && HEX.test(v)), 'palette must be names with colours such as "#4b3f8f"');
    switch (pack.kind) {
        case 'art':
            need(xy(pack.size, whole), 'size must be [width, height] in pixels');
            need(xy(pack.pivot, share), 'pivot must be [across, down], each from 0 to 1');
            need(pack.finish === 'paint' || pack.finish === 'flat', 'finish must be "paint" or "flat"');
            if (pack.contacts !== undefined)
                need(Array.isArray(pack.contacts) && pack.contacts.every(one => xy(one, share)), 'contacts must be a list of [across, down], each from 0 to 1');
            if (pack.tall !== undefined)
                need(above(pack.tall), 'tall must be a height in pixels');
            hint(!pack.family || above(pack.tall), 'it belongs to a family but has no "tall", so its poses may not match in size');
            break;
        case 'sheet': {
            need(xy(pack.cell, whole), 'cell must be [width, height] in pixels');
            need(xy(pack.ground, share), 'ground must be [across, down], each from 0 to 1');
            need(above(pack.tall), 'tall must be the standing height in pixels of a cell');
            const views = need(Array.isArray(pack.views) && pack.views.length > 0 && pack.views.every(view => VIEWS.includes(view)) && new Set(pack.views).size === pack.views.length, `views must be a list from ${VIEWS.join(', ')}`), poses = need(Array.isArray(pack.poses) && pack.poses.length > 0 && pack.poses.every(text) && new Set(pack.poses).size === pack.poses.length, 'poses must be a list of different names');
            if (above(pack.tall) && xy(pack.cell, whole))
                need(pack.tall <= pack.cell[1], `tall is ${pack.tall}px but a cell is only ${pack.cell[1]}px high`);
            if (poses) {
                hint(pack.poses.includes('stand'), 'there is no pose called "stand", which is what a missing pose falls back to');
                if (need(object(pack.clips), 'clips must be an object (it may be empty)'))
                    for (const [name, clip] of Object.entries(pack.clips)) {
                        if (!need(object(clip) && Array.isArray(clip.poses) && clip.poses.length > 0 && above(clip.fps), `clip "${name}" needs poses and an fps`))
                            continue;
                        for (const pose of clip.poses)
                            need(pack.poses.includes(pose), `clip "${name}" uses a pose called "${pose}", which is not in the sheet`);
                        if (clip.hit !== undefined)
                            need(Number.isInteger(clip.hit) && clip.hit >= 0 && clip.hit < clip.poses.length, `clip "${name}" lands on picture ${clip.hit}, but it has ${clip.poses.length}`);
                    }
                for (const pose of pack.low ?? [])
                    need(pack.poses.includes(pose), `low names a pose called "${pose}", which is not in the sheet`);
                if (views && pack.marks !== undefined && need(object(pack.marks), 'marks must be names such as "head", each with places by pose and view'))
                    for (const [name, places] of Object.entries(pack.marks))
                        for (const [pose, by] of Object.entries(places)) {
                            need(pack.poses.includes(pose), `mark "${name}" names a pose called "${pose}", which is not in the sheet`);
                            for (const [view, spot] of Object.entries(by))
                                need(pack.views.includes(view) && xy(spot, share), `mark "${name}" at ${pose} / ${view} must be [across, down], each from 0 to 1, in a view the sheet has`);
                        }
                if (views)
                    for (const [pose, view] of pack.gaps ?? [])
                        need(pack.poses.includes(pose) && pack.views.includes(view), `gaps names ${pose} / ${view}, which is not in the sheet`);
            }
            break;
        }
        case 'sound':
            need(['music', 'ambience', 'effect', 'voice'].includes(pack.bus), 'bus must be music, ambience, effect or voice');
            need(above(pack.seconds), 'seconds must be its length');
            if (pack.gain !== undefined)
                need(typeof pack.gain === 'number' && pack.gain >= 0 && pack.gain <= 4, 'gain must be from 0 to 4');
            break;
        case 'model':
            need(above(pack.tall), 'tall must be its height in metres');
            hint(!(pack.tall > 100), `tall is ${pack.tall} metres; is it in centimetres?`);
            if (pack.budget !== undefined)
                need(whole(pack.budget), 'budget must be a whole number of triangles');
    }
    return { errors, warnings };
}
