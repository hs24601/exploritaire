import { cellOf } from "./sheet.js";
/** The spot in every pose of one view, from where it is in the first. It looks for the same patch of paint, so it suits a head better than a paw that opens and closes. */
export function followMark(picture, sheet, view, [across, down], from = 'stand') {
    const [cw, ch] = sheet.cell, { width, data } = picture, half = Math.round(ch * 0.13), reach = Math.round(ch * 0.4), corner = (pose) => { const { col, row } = cellOf(sheet, pose, view); return [col * cw, row * ch]; };
    const [hx, hy] = corner(from), cx = Math.round(across * cw), cy = Math.round(down * ch), found = {};
    // Paint only: what is see-through counts as one flat colour, so an outline matters as much as a marking.
    const at = (x, y, ox, oy, c) => { if (x < 0 || y < 0 || x >= cw || y >= ch)
        return c === 3 ? 0 : 128; const i = ((oy + y) * width + ox + x) * 4, a = data[i + 3] / 255; return c === 3 ? data[i + 3] : data[i + c] * a + 128 * (1 - a); };
    const patch = [], spots = [];
    for (let y = -half; y <= half; y += 3)
        for (let x = -half; x <= half; x += 3) {
            spots.push([x, y]);
            for (let c = 0; c < 4; c++)
                patch.push(at(cx + x, cy + y, hx, hy, c));
        }
    const mean = patch.reduce((a, b) => a + b, 0) / patch.length, spread = patch.reduce((sum, v) => sum + (v - mean) ** 2, 0) || 1;
    for (const pose of sheet.poses) {
        if (pose === from) {
            found[pose] = { at: [across, down], sure: 1 };
            continue;
        }
        const [ox, oy] = corner(pose);
        let best = Infinity, bx = cx, by = cy;
        const off = (x, y) => { let sum = 0, i = 0; for (const [dx, dy] of spots) {
            for (let c = 0; c < 4; c++) {
                const d = at(x + dx, y + dy, ox, oy, c) - patch[i++];
                sum += d * d;
            }
            if (sum > best)
                return Infinity;
        } return sum; };
        const look = (x0, y0, far, step) => { for (let y = y0 - far; y <= y0 + far; y += step)
            for (let x = x0 - far; x <= x0 + far; x += step) {
                const d = off(x, y);
                if (d < best) {
                    best = d;
                    bx = x;
                    by = y;
                }
            } };
        look(cx, cy, reach, 4);
        look(bx, by, 4, 1);
        found[pose] = { at: [Math.round(bx / cw * 1000) / 1000, Math.round(by / ch * 1000) / 1000], sure: Math.max(0, Math.round((1 - best / (spread * 2)) * 100) / 100) };
    }
    return found;
}
