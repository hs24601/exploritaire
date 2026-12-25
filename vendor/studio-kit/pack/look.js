// Looks a painted sheet over for the faults that show up in a game: feet that slide, sizes that pump, ears cut off.
import { bodyOf, boxOf, bulkOf, solid, toneOf } from "./picture.js";
import { columns, rows } from "./sheet.js";
const pct = (v) => `${Math.round(v * 100)}%`, list = (all, most = 4) => all.length > most ? `${all.slice(0, most).join(', ')} and ${all.length - most} more` : all.join(', ');
export function lookOver(pack, picture) {
    const errors = [], warnings = [], facts = {}, marks = {}, [cw, ch] = pack.cell, wide = cw * columns(pack), high = ch * rows(pack);
    if (picture.width !== wide || picture.height !== high)
        errors.push(`the picture is ${picture.width} by ${picture.height}, but pack.json says ${wide} by ${high}`);
    else if (solid(picture))
        errors.push('the background is still there; it needs to be see-through');
    if (errors.length)
        return { errors, warnings, facts, marks };
    const mark = (name, why) => { (marks[name] ??= []).push(why); };
    const at = (pose, view) => { const p = pack.poses.indexOf(pose), v = pack.views.indexOf(view); return pack.across === 'poses' ? [p * cw, v * ch] : [v * cw, p * ch]; };
    const boxes = new Map(), named = (pose, view) => `${pose}/${view}`, empty = [], cut = [], floating = [], off = [];
    const floor = pack.ground[1] * ch;
    for (const pose of pack.poses)
        for (const view of pack.views) {
            const gap = pack.gaps?.some(([p, v]) => p === pose && v === view), box = boxOf(picture, ...at(pose, view), cw, ch), name = named(pose, view);
            if (!box) {
                if (!gap) {
                    empty.push(name);
                    mark(name, 'empty');
                }
                continue;
            }
            if (gap) {
                warnings.push(`${name} is listed as a gap but has a drawing in it`);
                continue;
            }
            boxes.set(name, box);
            if (box.x0 < 1 || box.y0 < 1 || box.x1 > cw - 2 || box.y1 > ch - 2) {
                cut.push(name);
                mark(name, 'touches the edge');
            }
            if (Math.abs(box.y1 + 1 - floor) > ch * 0.025) {
                floating.push(`${name} by ${Math.round(floor - box.y1 - 1)}px`);
                mark(name, 'off the ground');
            }
            if (pose === 'stand' && Math.abs(footing(picture, ...at(pose, view), cw, box) - pack.ground[0] * cw) > cw * 0.12) {
                off.push(name);
                mark(name, 'to one side');
            }
        }
    if (empty.length)
        errors.push(`nothing is painted in ${list(empty)}; paint them, or list them in gaps`);
    if (cut.length)
        warnings.push(`the drawing touches the edge of its cell in ${list(cut)}, so something is cut off or spills into the next cell`);
    if (floating.length)
        warnings.push(`feet are off the ground line in ${list(floating)}; they will bob when the pose changes`);
    // Sizes: the same figure should cover about as much of its cell in every pose.
    const low = new Set(pack.low ?? []), tall = (box) => box.y1 - box.y0 + 1, small = [], tone = [];
    let worst = 1;
    for (const view of pack.views) {
        const stood = boxes.get(named('stand', view));
        if (!stood)
            continue;
        const paint = toneOf(picture, ...at('stand', view), cw, ch), bulk = bulkOf(picture, ...at('stand', view), cw, ch), body = bodyOf(picture, ...at('stand', view), cw, stood);
        for (const pose of pack.poses) {
            const box = boxes.get(named(pose, view));
            if (!box || pose === 'stand')
                continue;
            const k = bulkOf(picture, ...at(pose, view), cw, ch) / bulk;
            if (!low.has(pose) && Math.abs(k - 1) > 0.075) {
                small.push(`${named(pose, view)} ${pct(k)}`);
                mark(named(pose, view), `${pct(k)} size`);
            }
            if (!low.has(pose) && Math.abs(k - 1) > Math.abs(worst - 1))
                worst = k;
            // Legs swing under a body that stays put. If the body itself is somewhere else, the figure slides.
            if (!low.has(pose) && Math.abs(bodyOf(picture, ...at(pose, view), cw, box) - body) > cw * 0.07) {
                off.push(named(pose, view));
                mark(named(pose, view), 'to one side');
            }
            const now = toneOf(picture, ...at(pose, view), cw, ch);
            if (Math.hypot(now[0] - paint[0], now[1] - paint[1], now[2] - paint[2]) > 26) {
                tone.push(named(pose, view));
                mark(named(pose, view), 'other colours');
            }
        }
    }
    if (small.length)
        warnings.push(`drawn at another size than standing: ${list(small)}; the figure will pump as it moves. "kit cut --even" evens them out`);
    if (off.length)
        warnings.push(`the body is to one side in ${list(off)}; the figure will slide when the pose changes`);
    if (tone.length)
        warnings.push(`painted in noticeably different colours than standing: ${list(tone)}`);
    const heights = pack.views.map(view => boxes.get(named('stand', view))).filter(box => !!box).map(tall);
    if (heights.length) {
        const mean = heights.reduce((sum, v) => sum + v, 0) / heights.length;
        facts.standing = `${Math.round(mean)}px`;
        if (Math.abs(mean / pack.tall - 1) > 0.12)
            warnings.push(`it stands ${Math.round(mean)}px tall on average, but pack.json says ${pack.tall}px`);
    }
    facts.cells = `${boxes.size} of ${pack.poses.length * pack.views.length}`;
    facts.steadiness = pct(1 - Math.abs(worst - 1));
    return { errors, warnings, facts, marks };
}
/** Where the weight is, across: the middle of what touches the ground. */
function footing({ width, data }, x, y, w, box) {
    let left = Infinity, right = -1;
    for (let j = Math.max(box.y0, box.y1 - Math.ceil((box.y1 - box.y0) * 0.07)); j <= box.y1; j++)
        for (let i = 0; i < w; i++)
            if (data[((y + j) * width + x + i) * 4 + 3] > 40) {
                left = Math.min(left, i);
                right = Math.max(right, i);
            }
    return (left + right) / 2;
}
