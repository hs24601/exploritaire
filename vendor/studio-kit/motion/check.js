// Says what is wrong with a motion, in words that name the place. Errors stop it from playing; warnings are likely slips.
import { isColour } from "./ease.js";
import { idleKinds } from "./idles.js";
import { EASES, MOTION, WAYS } from "./types.js";
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/, object = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const kindOf = (value) => typeof value === 'number' ? 'a number' : Array.isArray(value) ? `${value.length} numbers` : isColour(value) ? 'a colour' : typeof value === 'boolean' ? 'a switch' : 'a word';
const time = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
export function checkMotion(motion) {
    const errors = [], warnings = [];
    if (!object(motion))
        return { errors: ['a motion is a JSON object'], warnings };
    const { format, id, parts, tracks, clips, cues, stops, idles, cast } = motion;
    if (format !== MOTION)
        errors.push(`format is ${JSON.stringify(format)}, expected "${MOTION}"`);
    if (typeof id !== 'string' || !ID.test(id))
        errors.push('id must be lowercase words joined by hyphens, such as "sword-strike"');
    const lengths = new Map();
    if (parts !== undefined) {
        if (!Array.isArray(parts) || !parts.length)
            errors.push('parts must be a list with at least one part');
        else
            parts.forEach((part, i) => {
                if (!object(part) || typeof part.id !== 'string' || !part.id) {
                    errors.push(`parts[${i}] needs an id`);
                    return;
                }
                if (lengths.has(part.id))
                    errors.push(`two parts are called "${part.id}"`);
                if (!time(part.length))
                    errors.push(`part "${part.id}" needs a length in seconds`);
                else if (part.length === 0 && !part.wait)
                    warnings.push(`part "${part.id}" has no length and does not wait, so it is never seen`);
                lengths.set(part.id, Number(part.length));
            });
    }
    const partOf = (where, name) => { if (name !== undefined && !lengths.has(String(name)))
        errors.push(`${where} is in a part called ${JSON.stringify(name)}, which does not exist`); };
    const lengthOf = (name) => name === undefined ? [...lengths.values()][0] : lengths.get(String(name));
    const waits = new Set((Array.isArray(parts) ? parts : []).filter(part => object(part) && part.wait).map(part => part.id)), ends = (name) => { const id = name ?? [...lengths.keys()][0]; return waits.has(String(id)) ? undefined : lengthOf(name); };
    const seen = new Map(), roles = new Set();
    if (!Array.isArray(tracks))
        errors.push('tracks must be a list (it may be empty)');
    else
        tracks.forEach((track, i) => {
            const where = object(track) && track.on && track.of ? `track ${track.on}.${track.of}` : `tracks[${i}]`;
            if (!object(track) || typeof track.on !== 'string' || !track.on || typeof track.of !== 'string' || !track.of) {
                errors.push(`${where} needs "on" (who) and "of" (what)`);
                return;
            }
            roles.add(track.on);
            if (track.way !== undefined && !WAYS.includes(track.way))
                errors.push(`${where} has way ${JSON.stringify(track.way)}, expected one of ${WAYS.join(', ')}`);
            if (track.fps !== undefined && !(typeof track.fps === 'number' && track.fps > 0))
                errors.push(`${where} has an fps that is not above 0`);
            partOf(where, track.in);
            const twin = JSON.stringify([track.on, track.of, track.in ?? '', track.way ?? 'set']);
            if (seen.has(twin))
                warnings.push(`${where} is written twice for the same part; the keys are merged`);
            seen.set(twin, where);
            if (!Array.isArray(track.keys) || !track.keys.length) {
                errors.push(`${where} has no keys`);
                return;
            }
            let before = -1, kind = '';
            track.keys.forEach((key, k) => {
                if (!Array.isArray(key) || key.length < 2) {
                    errors.push(`${where} key ${k + 1} must be [seconds, value] or [seconds, value, ease]`);
                    return;
                }
                const [at, value, how] = key;
                if (!time(at))
                    errors.push(`${where} key ${k + 1} needs a time of 0 or more`);
                else {
                    if (at === before)
                        warnings.push(`${where} has two keys at ${at}s; the later one wins`);
                    else if (at < before)
                        warnings.push(`${where} keys are out of order at ${at}s; they are sorted when played`);
                    before = at;
                    const far = ends(track.in);
                    if (far !== undefined && at > far + 1e-6)
                        warnings.push(`${where} has a key at ${at}s, after its part ends at ${far}s`);
                }
                const good = typeof value === 'number' ? Number.isFinite(value) : typeof value === 'string' || typeof value === 'boolean' || (Array.isArray(value) && value.length > 0 && value.every(v => typeof v === 'number' && Number.isFinite(v)));
                if (!good)
                    errors.push(`${where} key ${k + 1} has a value that is not a number, a list of numbers, a colour, a word or a switch`);
                else {
                    const now = kindOf(value);
                    if (kind && now !== kind)
                        warnings.push(`${where} goes from ${kind} to ${now} at ${at}s, which jumps instead of moving`);
                    kind = now;
                }
                if (how !== undefined && !(typeof how === 'string' ? EASES.includes(how) : Array.isArray(how) && how.length === 4 && how.every(v => typeof v === 'number') && how[0] >= 0 && how[0] <= 1 && how[2] >= 0 && how[2] <= 1))
                    errors.push(`${where} key ${k + 1} has an ease that is not one of ${EASES.join(', ')} or a curve [x1, y1, x2, y2] with x from 0 to 1`);
            });
            if ((track.way === 'add' || track.way === 'times') && (kind === 'a word' || kind === 'a switch' || kind === 'a colour'))
                errors.push(`${where} cannot ${track.way === 'add' ? 'add' : 'multiply'} ${kind}`);
        });
    if (cues !== undefined && !Array.isArray(cues))
        errors.push('cues must be a list');
    else
        (cues ?? []).forEach((cue, i) => {
            const where = object(cue) && cue.do ? `cue "${cue.do}" at ${cue.at}s` : `cues[${i}]`;
            if (!object(cue) || typeof cue.do !== 'string' || !cue.do) {
                errors.push(`${where} needs "do"`);
                return;
            }
            if (!time(cue.at))
                errors.push(`${where} needs a time of 0 or more`);
            if (cue.for !== undefined && !(time(cue.for) && cue.for > 0))
                errors.push(`${where} lasts "for" a time that is not above 0`);
            partOf(where, cue.in);
            const far = ends(cue.in);
            if (far !== undefined && time(cue.at) && cue.at > far)
                warnings.push(`${where} comes after its part ends at ${far}s, so it is never told`);
        });
    if (clips !== undefined && !Array.isArray(clips))
        errors.push('clips must be a list');
    else
        (clips ?? []).forEach((clip, i) => {
            const where = object(clip) && clip.clip ? `clip "${clip.clip}" on ${clip.on} at ${clip.at}s` : `clips[${i}]`;
            if (!object(clip) || typeof clip.on !== 'string' || !clip.on || typeof clip.clip !== 'string' || !clip.clip) {
                errors.push(`${where} needs "on" (who) and "clip" (which)`);
                return;
            }
            roles.add(clip.on);
            partOf(where, clip.in);
            if (!time(clip.at))
                errors.push(`${where} needs a time of 0 or more`);
            for (const name of ['blend', 'from'])
                if (clip[name] !== undefined && !time(clip[name]))
                    errors.push(`${where} has a ${name} that is not 0 or more`);
            const far = ends(clip.in);
            if (far !== undefined && time(clip.at) && clip.at > far)
                warnings.push(`${where} starts after its part ends at ${far}s, so it never plays`);
        });
    if (stops !== undefined && !Array.isArray(stops))
        errors.push('stops must be a list');
    else
        (stops ?? []).forEach((stop, i) => {
            if (!object(stop) || !time(stop.at) || !time(stop.for)) {
                errors.push(`stops[${i}] needs "at" and "for" in seconds`);
                return;
            }
            partOf(`the stop at ${stop.at}s`, stop.in);
            if (stop.for > 0.35)
                warnings.push(`the stop at ${stop.at}s lasts ${stop.for}s; past about 0.35s it looks like a fault`);
        });
    if (idles !== undefined && !Array.isArray(idles))
        errors.push('idles must be a list');
    else
        (idles ?? []).forEach((one, i) => {
            if (!object(one) || typeof one.on !== 'string' || typeof one.is !== 'string') {
                errors.push(`idles[${i}] needs "on" (who) and "is" (which)`);
                return;
            }
            roles.add(one.on);
            partOf(`idle "${one.is}" on ${one.on}`, one.in);
            const kind = idleKinds().get(one.is);
            if (!kind)
                warnings.push(`idle "${one.is}" on ${one.on} is not one the kit knows (${[...idleKinds().keys()].join(', ')}); teach it before playing`);
            else
                for (const name of Object.keys(one.with ?? {}))
                    if (!(name in kind.with))
                        warnings.push(`idle "${one.is}" on ${one.on} has no setting called "${name}" (it has ${Object.keys(kind.with).join(', ')})`);
        });
    if (object(cast)) {
        for (const role of roles)
            if (!(role in cast))
                warnings.push(`"${role}" moves but is not described in cast`);
        for (const role of Object.keys(cast))
            if (!roles.has(role))
                warnings.push(`"${role}" is in the cast but never moves`);
    }
    return { errors, warnings };
}
