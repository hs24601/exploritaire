const wave = (now, every, off = 0) => Math.sin((now / every + off) * Math.PI * 2);
const KINDS = new Map([
    ['breathe', { about: 'A slow swell, for someone at rest', with: { amount: 0.012, every: 3.2, off: 0 }, run: (now, u) => [['sy', 1 + u.amount * wave(now, u.every, u.off), 'times']] }],
    ['sway', { about: 'Rocks about its foot: banners, branches, a loose stance', with: { amount: 1.5, every: 4, off: 0 }, run: (now, u) => [['r', u.amount * wave(now, u.every, u.off), 'add']] }],
    ['bob', { about: 'Floats up and down', with: { amount: 0.02, every: 2.4, off: 0 }, run: (now, u) => [['y', u.amount * wave(now, u.every, u.off), 'add']] }],
    ['drift', { about: 'Wanders slowly without ever repeating plainly. For cameras', with: { x: 0.01, y: 0.006, push: 0, every: 11, off: 0 }, run: (now, u) => [['x', u.x * (wave(now, u.every, u.off) * 0.7 + wave(now, u.every * 2.37, u.off + 0.3) * 0.3), 'add'], ['y', u.y * (wave(now, u.every * 1.31, u.off + 0.2) * 0.7 + wave(now, u.every * 2.9, u.off) * 0.3), 'add'], ['z', u.push * (1 - Math.cos((now / (u.every * 2)) * Math.PI * 2)) / 2, 'add']] }],
    ['shiver', { about: 'A quick small shake: cold, fear, a straining rope', with: { amount: 0.004, every: 0.09, off: 0 }, run: (now, u) => [['x', u.amount * wave(now, u.every, u.off) * (0.6 + 0.4 * wave(now, 0.77)), 'add']] }],
]);
/** Adds a kind of idle, or replaces one. */
export const teach = (name, kind) => { KINDS.set(name, kind); };
export const idleKinds = () => KINDS;
export function idle(one, now) { const kind = KINDS.get(one.is); return kind ? kind.run(now, { ...kind.with, ...one.with }) : []; }
