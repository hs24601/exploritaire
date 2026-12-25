// Where everything is at a moment. Pure: the same motion and moment always give the same picture, so a player, an editor's scrub bar and a test agree.
import { between, ease } from "./ease.js";
import { idle } from "./idles.js";
const made = new WeakMap();
const last = (keys) => keys.reduce((far, key) => Math.max(far, key[0]), 0);
/** Sorts a motion once for playing. Kept for as long as the motion is. */
export function ready(motion) {
    const kept = made.get(motion);
    if (kept)
        return kept;
    const end = Math.max(0, ...motion.tracks.map(track => last(track.keys)), ...(motion.cues ?? []).map(cue => cue.at + (cue.for ?? 0)), ...(motion.clips ?? []).map(clip => clip.at + (clip.blend ?? 0)));
    const written = motion.parts?.length ? motion.parts : [{ id: 'all', length: end }], index = new Map(written.map((part, i) => [part.id, i]));
    const of = (id) => { const i = id === undefined ? 0 : index.get(id); if (i === undefined)
        throw new Error(`motion "${motion.id}" has no part called "${id}"`); return i; };
    const stops = written.map(() => []);
    for (const stop of motion.stops ?? [])
        stops[of(stop.in)].push(stop);
    stops.forEach(list => list.sort((a, b) => a.at - b.at));
    const parts = written.map((part, i) => stops[i].length ? { ...part, length: part.length + stops[i].reduce((sum, stop) => sum + (stop.at <= part.length ? stop.for : 0), 0) } : part);
    const lines = new Map();
    for (const track of motion.tracks) {
        if (!track.keys.length)
            continue;
        const way = track.way ?? 'set', name = JSON.stringify([track.on, track.of, way]), line = lines.get(name) ?? { on: track.on, of: track.of, way, keys: parts.map(() => undefined), fps: parts.map(() => undefined) }, i = of(track.in);
        line.keys[i] = [...(line.keys[i] ?? []), ...track.keys].sort((a, b) => a[0] - b[0]);
        line.fps[i] = track.fps;
        lines.set(name, line);
    }
    const cues = parts.map(() => []);
    for (const cue of motion.cues ?? []) {
        const i = of(cue.in), at = watched(stops[i], cue.at);
        cues[i].push(at === cue.at ? cue : { ...cue, at });
    }
    cues.forEach(list => list.sort((a, b) => a.at - b.at));
    const clips = new Map();
    for (const clip of motion.clips ?? [])
        clips.set(clip.on, [...(clips.get(clip.on) ?? []), { clip, part: of(clip.in) }]);
    clips.forEach(list => list.sort((a, b) => a.part - b.part || a.clip.at - b.clip.at));
    const made1 = { motion, parts, stops, lines: [...lines.values()], cues, clips, idles: (motion.idles ?? []).map(one => ({ idle: one, part: one.in === undefined ? -1 : of(one.in) })), length: parts.reduce((sum, part) => sum + part.length, 0) };
    made.set(motion, made1);
    return made1;
}
/** When something written at this time is seen, once the stops before it are counted. */
const watched = (stops, t) => stops.reduce((sum, stop) => stop.at < t ? sum + stop.for : sum, t);
/** And back: which written moment is on show. */
function writtenAt(stops, t) { for (const stop of stops) {
    if (t <= stop.at)
        return t;
    t = Math.max(stop.at, t - stop.for);
} return t; }
/** A line's value at a place. A part without keys keeps what the last one left; a part whose first key comes later moves there from it. */
function valueOf(line, { part, t }) {
    const left = (before) => { for (let i = before; i >= 0; i--) {
        const keys = line.keys[i];
        if (keys)
            return keys[keys.length - 1][1];
    } return undefined; };
    const keys = line.keys[part];
    if (!keys)
        return left(part - 1);
    const fps = line.fps[part], now = fps ? Math.floor(t * fps + 1e-6) / fps : t, next = keys.findIndex(key => key[0] > now);
    if (next < 0)
        return keys[keys.length - 1][1];
    if (next === 0) {
        const from = left(part - 1);
        return from === undefined ? keys[0][1] : between(from, keys[0][1], ease(now / keys[0][0]));
    }
    const a = keys[next - 1], b = keys[next];
    return between(a[1], b[1], ease((now - a[0]) / (b[0] - a[0]), a[2]));
}
/** Which clip a role is in, how far, and what it is still blending from. */
function clipOf(list, parts, { part, t }, spent) {
    let i = -1;
    while (i + 1 < list.length && (list[i + 1].part < part || (list[i + 1].part === part && list[i + 1].clip.at <= t)))
        i++;
    if (i < 0)
        return {};
    const since = ({ clip, part: from }) => { let time = (from === part ? t : (spent?.[from] ?? parts[from].length)) - clip.at; for (let k = from + 1; k <= part; k++)
        time += k === part ? t : spent?.[k] ?? parts[k].length; return Math.max(0, time); };
    const now = list[i], time = since(now), into = ({ clip }, seconds) => (clip.from ?? 0) + seconds * (clip.speed ?? 1), before = list[i - 1], blend = now.clip.blend ?? 0;
    const pose = { clip: now.clip.clip, clipT: into(now, time), clipLoop: now.clip.loop ?? false };
    return before && time < blend ? { ...pose, wasClip: before.clip.clip, wasT: into(before, since(before)), wasLoop: before.clip.loop ?? false, mix: ease(time / blend) } : pose;
}
/** Lays one value over what is there. */
function join(under, value, way) {
    if (way === 'set' || typeof value === 'string' || typeof value === 'boolean')
        return value;
    const rest = way === 'add' ? 0 : 1, one = (a, b) => way === 'add' ? a + b : a * b;
    if (typeof value === 'number')
        return typeof under === 'object' ? under.map(v => one(v, value)) : one(typeof under === 'number' ? under : rest, value);
    return value.map((v, i) => one(typeof under === 'object' ? under[i] ?? rest : typeof under === 'number' ? under : rest, v));
}
/** Lays a motion over a frame. Call it once for each motion playing, first to last. */
export function lay(frame, motion, place, { now = place.t, still = false, as = role => role, spent } = {}) {
    const { lines, idles, clips, parts: seen, stops } = ready(motion), parts = motion.parts?.length ? motion.parts : seen.map((part, i) => ({ ...part, length: writtenAt(stops[i], part.length) }));
    const at = still ? { part: place.part, t: Infinity } : stops[place.part].length ? { part: place.part, t: writtenAt(stops[place.part], place.t) } : place;
    for (const line of lines) {
        const value = valueOf(line, at);
        if (value === undefined)
            continue;
        const pose = frame[as(line.on)] ??= {};
        pose[line.of] = join(pose[line.of], value, line.way);
    }
    for (const [role, list] of clips)
        Object.assign(frame[as(role)] ??= {}, clipOf(list, parts, still ? { part: place.part, t: parts[place.part].length } : at, spent?.map((t, i) => writtenAt(stops[i], t))));
    if (!still)
        for (const { idle: one, part } of idles)
            if (part < 0 || part === place.part)
                for (const [of, value, way] of idle(one, now)) {
                    const pose = frame[as(one.on)] ??= {};
                    pose[of] = join(pose[of], value, way);
                }
    return frame;
}
/** The whole cast at one moment. */
export const at = (motion, place, look) => lay({}, motion, typeof place === 'number' ? placeOf(motion, place) : place, look);
/** Seconds from the very start, as a part and seconds into it. Waiting is not counted. */
export function placeOf(motion, seconds) {
    const { parts } = ready(motion);
    let t = Math.max(0, seconds), part = 0;
    while (part < parts.length - 1 && t >= parts[part].length)
        t -= parts[part++].length;
    return { part, t };
}
export const secondsOf = (motion, { part, t }) => ready(motion).parts.slice(0, part).reduce((sum, one) => sum + one.length, 0) + Math.min(t, ready(motion).parts[part].length);
/** A written time in a part, as seconds into that part when watched, and back. They differ only after a stop. */
export const seenAt = (motion, part, t) => watched(ready(motion).stops[part] ?? [], t);
export const writtenTime = (motion, part, t) => writtenAt(ready(motion).stops[part] ?? [], t);
/** Its parts as watched: the names, how long each is with its stops, and which wait. */
export const partsOf = (motion) => ready(motion).parts;
export const lengthOf = (motion) => ready(motion).length;
