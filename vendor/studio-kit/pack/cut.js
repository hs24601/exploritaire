// Turns a sheet as an image model paints it (uneven, on a plain background, limbs over the lines) into one a game can use:
// every figure whole, on the same ground, at the same size, in an even grid.
import { bodyOf } from "./picture.js";
import { PACK } from "./types.js";
/** Takes out a plain background from the edges in, with soft edges. "none": the picture is already cut out. "pale": it did, but the ground was too pale to be sure of the edges. */
export function clear(picture) {
    const { width: w, height: h, data } = picture, edge = [];
    for (let x = 0; x < w; x += 3)
        edge.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y += 3)
        edge.push(y * w, y * w + w - 1);
    if (edge.filter(i => data[i * 4 + 3] < 128).length > edge.length / 2)
        return 'none';
    const middle = (c) => edge.map(i => data[i * 4 + c]).sort((a, b) => a - b)[edge.length >> 1], back = [middle(0), middle(1), middle(2)];
    const far = (i) => Math.hypot(data[i * 4] - back[0], data[i * 4 + 1] - back[1], data[i * 4 + 2] - back[2]), NEAR = 26;
    const seen = new Uint8Array(w * h), queue = new Int32Array(w * h);
    let head = 0, tail = 0;
    const add = (i) => { if (!seen[i] && far(i) < NEAR) {
        seen[i] = 1;
        queue[tail++] = i;
    } };
    for (let x = 0; x < w; x++) {
        add(x);
        add((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
        add(y * w);
        add(y * w + w - 1);
    }
    while (head < tail) {
        const i = queue[head++], x = i % w;
        if (x)
            add(i - 1);
        if (x < w - 1)
            add(i + 1);
        if (i >= w)
            add(i - w);
        if (i < w * (h - 1))
            add(i + w);
    }
    // Pockets of background closed in by the figure (between arm and body). Only on a strongly coloured ground: on a pale one they cannot be told from pale fur.
    const strong = Math.max(...back) - Math.min(...back) > 90;
    if (strong)
        for (let i = 0; i < w * h; i++)
            if (!seen[i] && far(i) < NEAR * 2)
                seen[i] = 1;
    // The rim, a few pixels deep, where figure and ground are mixed: work out how much of each, take the ground's part away, and then any glow of its colour.
    const depth = new Uint8Array(w * h), DEEP = 4;
    for (let d = 1; d <= DEEP; d++)
        for (let y = 1; y < h - 1; y++)
            for (let x = 1; x < w - 1; x++) {
                const i = y * w + x, next = (j) => d === 1 ? seen[j] : depth[j] === d - 1;
                if (!seen[i] && !depth[i] && (next(i - 1) || next(i + 1) || next(i - w) || next(i + w)))
                    depth[i] = d;
            }
    const grey = (back[0] + back[1] + back[2]) / 3, long = Math.hypot(...back.map(v => v - grey)) || 1, hue = back.map(v => (v - grey) / long), soft = strong ? 150 : 78;
    for (let i = 0; i < w * h; i++) {
        const at = i * 4;
        if (seen[i]) {
            data[at + 3] = 0;
            continue;
        }
        if (!depth[i])
            continue;
        const a = depth[i] <= 2 ? Math.min(1, Math.max(0.06, far(i) / soft)) : 1, own = [0, 1, 2].map(c => (data[at + c] - back[c] * (1 - a)) / a);
        if (strong) {
            const mean = (own[0] + own[1] + own[2]) / 3, glow = own.reduce((sum, v, c) => sum + (v - mean) * hue[c], 0);
            if (glow > 0)
                for (let c = 0; c < 3; c++)
                    own[c] -= hue[c] * glow * (1 - (depth[i] - 1) / DEEP);
        }
        for (let c = 0; c < 3; c++)
            data[at + c] = Math.max(0, Math.min(255, Math.round(own[c])));
        data[at + 3] = Math.round(data[at + 3] * a);
    }
    return strong ? 'clean' : 'pale';
}
/** Finds each separate drawn piece. */
function pieces({ width: w, height: h, data }) {
    const of = new Int32Array(w * h).fill(-1), queue = new Int32Array(w * h), blobs = [];
    for (let start = 0; start < w * h; start++) {
        if (of[start] >= 0 || data[start * 4 + 3] <= 40)
            continue;
        const id = blobs.length, blob = { n: 0, sx: 0, sy: 0, x0: w, y0: h, x1: 0, y1: 0 };
        let head = 0, tail = 0;
        queue[tail++] = start;
        of[start] = id;
        while (head < tail) {
            const i = queue[head++], x = i % w, y = (i - x) / w;
            blob.n++;
            blob.sx += x;
            blob.sy += y;
            blob.x0 = Math.min(blob.x0, x);
            blob.x1 = Math.max(blob.x1, x);
            blob.y0 = Math.min(blob.y0, y);
            blob.y1 = Math.max(blob.y1, y);
            for (let dy = -1; dy <= 1; dy++)
                for (let dx = -1; dx <= 1; dx++) {
                    const X = x + dx, Y = y + dy, j = Y * w + X;
                    if (X >= 0 && Y >= 0 && X < w && Y < h && of[j] < 0 && data[j * 4 + 3] > 40) {
                        of[j] = id;
                        queue[tail++] = j;
                    }
                }
        }
        blobs.push(blob);
    }
    return { of, blobs };
}
/** Works out the whole cut. The picture's own bytes are changed: its background is taken out. */
export function planCut(picture, how) {
    const { views, poses, low = [], cell = 256, fill = 0.92, ground = 0.96, even = false } = how, { width: w, height: h, data } = picture, notes = [];
    const ground0 = clear(picture);
    if (ground0 !== 'none')
        notes.push('took out the background');
    if (ground0 === 'pale')
        notes.push('its ground is pale, so pale fur may be nibbled and gaps between limbs are left filled; ask for a plain bright green or magenta ground');
    const { of, blobs } = pieces(picture), cols = views.length, rows = poses.length, cw = w / cols, ch = h / rows;
    // Each piece belongs to the square its middle is in, so an arm over the line stays with its body. Specks are dropped.
    const main = Array.from({ length: cols * rows }, () => -1), home = blobs.map(blob => { const c = Math.min(cols - 1, Math.floor(blob.sx / blob.n / cw)), r = Math.min(rows - 1, Math.floor(blob.sy / blob.n / ch)); return r * cols + c; }), least = cw * ch * 0.0004;
    blobs.forEach((blob, i) => { const at = home[i]; if (main[at] < 0 || blob.n > blobs[main[at]].n)
        main[at] = i; });
    let specks = 0;
    const parts = main.map(() => []);
    blobs.forEach((blob, i) => { if (blob.n < least)
        specks++;
    else
        parts[home[i]].push(i); });
    if (specks)
        notes.push(`dropped ${specks} stray speck${specks > 1 ? 's' : ''}`);
    const drawn = parts.map((ids, at) => {
        const col = at % cols, row = Math.floor(at / cols), pose = poses[row], view = views[col];
        if (!ids.length)
            return null;
        const x0 = Math.min(...ids.map(i => blobs[i].x0)), y0 = Math.min(...ids.map(i => blobs[i].y0)), x1 = Math.max(...ids.map(i => blobs[i].x1)), y1 = Math.max(...ids.map(i => blobs[i].y1)), own = new Set(ids);
        if (x1 - x0 > cw * 1.6 || y1 - y0 > ch * 1.6)
            notes.push(`${pose}/${view} runs into its neighbour; paint it again with more room`);
        let left = Infinity, right = -1;
        for (let y = Math.round(y1 - (y1 - y0) * 0.07); y <= y1; y++)
            for (let x = x0; x <= x1; x++)
                if (own.has(of[y * w + x])) {
                    left = Math.min(left, x);
                    right = Math.max(right, x);
                }
        return { pose, view, col, row, x0, y0, x1, y1, foot: (left + right) / 2, body: bodyOf(picture, 0, 0, w, { x0, y0, x1, y1 }, i => own.has(of[i])), bulk: Math.sqrt(ids.reduce((sum, i) => sum + blobs[i].n, 0)), ids: own };
    });
    const gaps = drawn.flatMap((one, at) => one ? [] : [[poses[Math.floor(at / cols)], views[at % cols]]]);
    if (gaps.length)
        notes.push(`nothing painted in ${gaps.map(gap => gap.join('/')).join(', ')}`);
    const tall = (one) => one.y1 - one.y0 + 1, stand = (view) => drawn.find(one => one?.view === view && one.pose === 'stand') ?? undefined, stood = views.map(stand).filter((one) => !!one);
    // What stays put across. Standing, and low poses: the feet. Otherwise the body, as far from the feet as it is when standing, so only the legs swing.
    for (const one of drawn) {
        const base = one && !low.includes(one.pose) && one.pose !== 'stand' ? stand(one.view) : undefined;
        if (one && base)
            one.foot = one.body + base.foot - base.body;
    }
    const height = stood.length ? stood.reduce((sum, one) => sum + tall(one), 0) / stood.length : Math.max(...drawn.filter((one) => !!one).map(tall));
    let scale = (cell * fill) / height;
    // Nothing may stick out of its cell: if the widest or tallest would, everyone is made a little smaller together.
    const size = (one) => { const base = stand(one.view), k = base ? one.bulk / base.bulk : 1; return even && one.pose !== 'stand' && Math.abs(k - 1) > 0.03 ? Math.min(1.4, Math.max(0.7, (k < 1 ? 0.98 : 1.02) / k)) : 1; };
    const all = drawn.filter((one) => !!one), room = Math.min(...all.map(one => { const k = size(one) * scale; return Math.min((cell * ground - 2) / (tall(one) * k), (cell / 2 - 2) / (Math.max(one.foot - one.x0, one.x1 - one.foot) * k)); }));
    if (room < 1) {
        scale *= room;
        notes.push(`made everyone ${Math.round((1 - room) * 100)}% smaller, so the widest pose fits its cell`);
    }
    const figures = [], placed = all.map((one) => {
        const k = size(one) * scale, bw = one.x1 - one.x0 + 1, bh = tall(one), crop = new Uint8ClampedArray(bw * bh * 4);
        for (let y = 0; y < bh; y++)
            for (let x = 0; x < bw; x++) {
                const i = (one.y0 + y) * w + one.x0 + x, to = (y * bw + x) * 4;
                const mine = one.ids.has(of[i]) || (of[i] < 0 && data[i * 4 + 3] > 0);
                if (mine)
                    for (let c = 0; c < 4; c++)
                        crop[to + c] = data[i * 4 + c];
            }
        const base = stand(one.view), was = base ? one.bulk / base.bulk : 1;
        figures.push({ pose: one.pose, view: one.view, was, now: was * size(one) });
        const width = Math.max(1, Math.round(bw * k)), height = Math.max(1, Math.round(bh * k));
        return { figure: { width: bw, height: bh, data: crop }, left: Math.round(one.col * cell + cell / 2 - (one.foot - one.x0) * k), top: Math.round(one.row * cell + cell * ground) - height, width, height };
    });
    if (even) {
        const moved = figures.filter(one => Math.abs(one.now - one.was) > 0.001);
        if (moved.length)
            notes.push(`evened out ${moved.length} poses painted ${Math.round(Math.min(...moved.map(one => one.was)) * 100)} to ${Math.round(Math.max(...moved.map(one => one.was)) * 100)}% of standing`);
    }
    const walk = poses.filter(pose => /^walk/.test(pose)), clips = how.clips ?? { ...(poses.includes('stand') ? { stand: { poses: ['stand'], fps: 1, loop: true } } : {}), ...(walk.length ? { walk: { poses: walk, fps: 8, loop: true } } : {}) };
    const pack = {
        format: PACK, kind: 'sheet', id: how.id, revision: 1, subject: how.subject, name: how.name, state: 'draft', files: { color: `${how.id}.png` }, cell: [cell, cell], views, poses, ground: [0.5, ground], tall: Math.round(height * scale), ...(how.metres ? { metres: how.metres } : {}), clips,
        ...(low.length ? { low } : {}), ...(gaps.length ? { gaps } : {}), made: { by: 'ImageGen', on: new Date().toISOString().slice(0, 10), ...how.made },
    };
    return { pack, width: cols * cell, height: rows * cell, placed, figures, notes };
}
