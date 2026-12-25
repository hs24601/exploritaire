/** A CSS curve: finds where x is u, and gives y there. */
export function curve(u, [x1, y1, x2, y2]) {
    if (u <= 0)
        return 0;
    if (u >= 1)
        return 1;
    const on = (a, b, s) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
    let low = 0, high = 1, s = u;
    for (let i = 0; i < 24; i++) {
        s = (low + high) / 2;
        if (on(x1, x2, s) < u)
            low = s;
        else
            high = s;
    }
    return on(y1, y2, s);
}
const PULL = 1.70158;
/** u runs 0 to 1. "back" goes a little past the end and settles. */
export function ease(u, how = 'smooth') {
    if (typeof how !== 'string')
        return curve(u, how);
    if (how === 'hold')
        return u >= 1 ? 1 : 0;
    if (u <= 0)
        return 0;
    if (u >= 1)
        return 1;
    switch (how) {
        case 'linear': return u;
        case 'in': return u ** 3;
        case 'out': return 1 - (1 - u) ** 3;
        case 'back': return 1 + (PULL + 1) * (u - 1) ** 3 + PULL * (u - 1) ** 2;
        default: return u * u * (3 - 2 * u);
    }
}
const HEX = /^#[0-9a-f]{6}$/i;
export const isColour = (value) => typeof value === 'string' && HEX.test(value);
const part = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
/** Between two values. Numbers, lists of the same length and colours blend; anything else changes on arrival. */
export function between(a, b, u) {
    if (typeof a === 'number' && typeof b === 'number')
        return a + (b - a) * u;
    if (Array.isArray(a) && Array.isArray(b) && a.length === b.length)
        return a.map((v, i) => v + (b[i] - v) * u);
    if (isColour(a) && isColour(b))
        return '#' + [0, 1, 2].map(i => Math.round(Math.min(255, Math.max(0, part(a, i) + (part(b, i) - part(a, i)) * u))).toString(16).padStart(2, '0')).join('');
    return u >= 1 ? b : a;
}
