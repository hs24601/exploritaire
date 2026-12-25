import { VIEWS } from "./types.js";
export const columns = (sheet) => (sheet.across === 'poses' ? sheet.poses : sheet.views).length;
export const rows = (sheet) => (sheet.across === 'poses' ? sheet.views : sheet.poses).length;
/** How someone is seen. angle: which way they face against the way to the viewer, in radians. 0 is toward you, positive is turned to your right. */
export function viewOf(sheet, angle) {
    const a = Math.atan2(Math.sin(angle), Math.cos(angle)), away = Math.abs(a) / (Math.PI / 4), wanted = Math.round(away);
    // The nearest view this sheet has.
    const view = [...sheet.views].sort((p, q) => Math.abs(VIEWS.indexOf(p) - away) - Math.abs(VIEWS.indexOf(q) - away))[0], side = VIEWS.indexOf(view);
    return { view, flip: side > 0 && side < 4 && wanted >= 0 && (sheet.turned === 'left' ? a > 0 : a < 0) };
}
const has = (sheet, pose, view) => sheet.poses.includes(pose) && sheet.views.includes(view) && !sheet.gaps?.some(([p, v]) => p === pose && v === view);
/** The cell for a pose, or the first of its stand-ins the sheet does have, so a game can ask for "cast" before anyone has painted it. */
export function cellOf(sheet, pose, view, flip = false) {
    const asked = typeof pose === 'string' ? [pose] : pose, found = [...asked, 'stand', sheet.poses[0]].find(one => has(sheet, one, view)) ?? sheet.poses[0], p = Math.max(0, sheet.poses.indexOf(found)), v = Math.max(0, sheet.views.indexOf(view));
    return sheet.across === 'poses' ? { col: p, row: v, flip } : { col: v, row: p, flip };
}
/** Which pose of a clip is on show after some seconds. Undefined when the sheet has no such clip. */
export function poseOf(sheet, clip, seconds, loop) {
    const one = sheet.clips[clip];
    if (!one?.poses.length)
        return undefined;
    const n = Math.max(0, Math.floor(seconds * one.fps + 1e-6)), many = one.poses.length;
    return one.poses[loop ?? one.loop ? n % many : Math.min(n, many - 1)];
}
export const clipSeconds = (sheet, clip) => { const one = sheet.clips[clip]; return one ? one.poses.length / one.fps : 0; };
/** The cell for a pose from a motion: a "pose" by name wins over a "clip". */
export function show(sheet, pose, angle) {
    const { view, flip } = viewOf(sheet, angle), named = typeof pose.pose === 'string' ? pose.pose : undefined, clip = typeof pose.clip === 'string' ? poseOf(sheet, pose.clip, Number(pose.clipT ?? 0), pose.clipLoop === true ? true : undefined) : undefined;
    return cellOf(sheet, [named, clip].filter((one) => !!one), view, flip);
}
/** Where a named place on the body is in this cell, from where the feet stand: across, turned with the picture, and up. Both in cell heights, so times the height of the card. Undefined when nobody marked it. */
export function markOf(sheet, { col, row, flip }, name) {
    const [p, v] = sheet.across === 'poses' ? [col, row] : [row, col], spot = sheet.marks?.[name]?.[sheet.poses[p]]?.[sheet.views[v]];
    return spot && [(spot[0] - sheet.ground[0]) * (flip ? -1 : 1) * sheet.cell[0] / sheet.cell[1], sheet.ground[1] - spot[1]];
}
/** Where a cell is in the texture: left, top, width, height, from 0 to 1 with 0 at the top. A mirrored one has a negative width. */
export function uvOf(sheet, { col, row, flip }) {
    const w = 1 / columns(sheet), h = 1 / rows(sheet);
    return [(flip ? col + 1 : col) * w, row * h, flip ? -w : w, h];
}
