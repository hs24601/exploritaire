// Measuring painted figures from their pixels. Plain bytes in, plain numbers out, so it runs on a page and in a tool alike.
/** The box round everything more solid than `over` inside a part of the picture. Null when it is empty. */
export function boxOf({ width, data }, x, y, w, h, over = 40) {
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (let j = y; j < y + h; j++)
        for (let i = x, at = (j * width + x) * 4 + 3; i < x + w; i++, at += 4)
            if (data[at] > over) {
                if (i < x0)
                    x0 = i;
                if (i > x1)
                    x1 = i;
                if (j < y0)
                    y0 = j;
                if (j > y1)
                    y1 = j;
            }
    return x1 < 0 ? null : { x0: x0 - x, y0: y0 - y, x1: x1 - x, y1: y1 - y };
}
/** How large a figure is drawn: the side of a square with as much paint in it. Unlike height, it hardly changes when a figure leans or strides. */
export function bulkOf({ width, data }, x, y, w, h) { let n = 0; for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++)
        if (data[(j * width + i) * 4 + 3] > 128)
            n++; return Math.sqrt(n); }
/** Where the body is, across: the middle of the paint in the upper part of the figure. Legs swing under it; this is what the eye follows. */
export function bodyOf({ width, data }, x, y, w, box, mine) {
    let sum = 0, n = 0;
    for (let j = box.y0; j <= box.y0 + (box.y1 - box.y0) * 0.55; j++)
        for (let i = Math.max(0, box.x0); i <= Math.min(w - 1, box.x1); i++) {
            const at = (y + j) * width + x + i;
            if (data[at * 4 + 3] > 128 && (!mine || mine(at))) {
                sum += i;
                n++;
            }
        }
    return n ? sum / n : (box.x0 + box.x1) / 2;
}
/** The mean colour of the solid part, 0 to 255 each. */
export function toneOf({ width, data }, x, y, w, h) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let j = y; j < y + h; j += 2)
        for (let i = x; i < x + w; i += 2) {
            const at = (j * width + i) * 4;
            if (data[at + 3] > 200) {
                r += data[at];
                g += data[at + 1];
                b += data[at + 2];
                n++;
            }
        }
    return n ? [r / n, g / n, b / n] : [0, 0, 0];
}
/** The background was never taken out: the corners are solid. */
export function solid({ width, height, data }) { return [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1]].filter(([x, y]) => data[(y * width + x) * 4 + 3] > 200).length >= 3; }
