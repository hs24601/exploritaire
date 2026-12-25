// The farm's buildings. Each is a list of pieces in the order they go up, so the site shows how far along it is.
import * as THREE from 'three';
import { PROJECTS, type ProjectId, type Tile } from '../../furrow/rules/data';
import { has, project, type Farm } from '../../furrow/rules/farm';
import { ball, box, join, lampMaterial, ring, rod, stone, tinted } from './craft';
import { height } from './land';
import { stream } from './noise';

const OAK = '#9a6a3c', DARK = '#6b4527', PALE = '#c79a62', SLATE = '#76808f', CREAM = '#efe2c4', RED = '#b5452f', TEAL = '#3f7d78', STRAW = '#d8b25a', GREEN = '#5f8a3a', BRASS = '#e0a83c';
export const LAMPS: Tile[] = [[24, 5], [19, 5], [13, 5], [5, 3], [28, 5]];
type Piece = THREE.BufferGeometry;
interface Plan { pieces: Piece[]; /** Lit from inside after dark. */ glass?: Piece; lights: [x: number, y: number, z: number, reach: number][]; smoke?: [number, number, number] }

export const shingles = (wide: number, long: number, rows: number, hex: string[], r = stream(3)) => {
  const parts: Piece[] = [], n = Math.round(wide / 0.2);
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) parts.push(box(wide / n * 0.96, 0.035, long / rows * 1.35, r.pick(hex), { turn: [0.09, r.between(-0.03, 0.03), 0], move: [(i + 0.5 + (j % 2) * 0.3) / n * wide - wide / 2 - 0.02, 0.02 + r.next() * 0.012, (j + 0.5) / rows * long - long / 2] }));
  return join(parts);
};
/** Two slopes meeting at a ridge that runs east to west. */
export const roof = (wide: number, half: number, pitch: number, y: number, hex: string[]) => [
  shingles(wide, half, 4, hex).rotateX(pitch).translate(0, y - Math.sin(pitch) * half / 2, Math.cos(pitch) * half / 2),
  shingles(wide, half, 4, hex, stream(8)).rotateX(pitch).translate(0, y - Math.sin(pitch) * half / 2, Math.cos(pitch) * half / 2).rotateY(Math.PI),
  box(wide + 0.04, 0.07, 0.1, DARK, { move: [0, y + 0.02, 0] }),
];
export const flowers = (spots: [number, number, number][], size = 0.05) => spots.flatMap(([x, y, z], i) => [ball(size, ['#f39ab8', '#fff3dc', '#f6c63c', '#a995f5'][i % 4], { move: [x, y, z] }, 1), ball(size * 1.5, GREEN, { move: [x + 0.03, y - 0.05, z - 0.02], scale: [1, 0.6, 1] }, 1)]);

const PLANS: Record<ProjectId, () => Plan> = {
  burrow: () => {
    const r = stream(2), hump = new THREE.IcosahedronGeometry(1, 4), p = hump.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 1.42, Math.max(-0.1, p.getY(i) * 1.32), p.getZ(i) * 1.05);
    hump.computeVertexNormals();
    const tufts = Array.from({ length: 190 }, () => { const a = r.next() * 6.28, e = Math.acos(r.next() * 0.92), x = Math.sin(e) * Math.cos(a), y = Math.cos(e), z = Math.sin(e) * Math.sin(a); return tinted(new THREE.ConeGeometry(0.03, r.between(0.16, 0.3), 3), r.pick(['#7fa03c', '#93ad45', '#5f8a35', '#a7b552']), { turn: [z * 0.8, 0, -x * 0.8], move: [x * 1.43, y * 1.32 + 0.04, z * 1.06] }); }).filter(g => { g.computeBoundingSphere(); const c = g.boundingSphere!.center; return !(c.z > 0.55 && c.y < 1.0 && Math.abs(c.x) < 0.95); });
    const face = join([tinted(new THREE.CircleGeometry(0.98, 24), '#c9a878', { move: [0, 0.32, 0.86], scale: [1, 0.86, 1] })]);
    const frame = join([ring(0.46, 0.075, DARK, { move: [0, 0.46, 0.92] }), ...[-0.72, 0.72].flatMap(x => [ring(0.17, 0.04, DARK, { move: [x, 0.62, 0.89] }), box(0.3, 0.025, 0.03, DARK, { move: [x, 0.62, 0.92] }), box(0.025, 0.3, 0.03, DARK, { move: [x, 0.62, 0.92] })])]);
    const door = join([...[-0.3, -0.15, 0, 0.15, 0.3].map((x, i) => box(0.148, 2 * Math.sqrt(0.44 ** 2 - x * x) - 0.02, 0.05, ['#c4692e', '#b85f29', '#cc7434', '#b9602a', '#c56c30'][i], { move: [x, 0.46, 0.92] })), ball(0.04, BRASS, { move: [0.24, 0.46, 0.97] }, 1)]);
    const step = join([stone(r, [0.5, 0.09, 0.28]).translate(0, 0.0, 1.22), stone(r, [0.24, 0.07, 0.2]).translate(0.1, -0.02, 1.72), stone(r, [0.2, 0.06, 0.18]).translate(-0.12, -0.02, 2.1)]);
    const chimney = join([rod(0.13, 0.17, 0.62, SLATE, { move: [0.62, 1.32, -0.1] }, 7), rod(0.18, 0.16, 0.09, '#8d95a2', { move: [0.62, 1.65, -0.1] }, 7), rod(0.075, 0.085, 0.14, '#b9654a', { move: [0.62, 1.75, -0.1] }, 7)]);
    const trim = join([...flowers([[-0.98, 0.16, 0.95], [-0.82, 0.12, 1.05], [0.86, 0.12, 1.04], [1.02, 0.17, 0.93], [-0.55, 0.1, 1.12], [0.6, 0.1, 1.12]], 0.06), box(0.05, 0.42, 0.05, DARK, { move: [-0.58, 0.2, 1.3] }), box(0.24, 0.17, 0.2, '#a8743f', { move: [-0.58, 0.46, 1.3] }), box(0.29, 0.05, 0.25, RED, { move: [-0.58, 0.57, 1.3] })]);
    return { pieces: [tinted(hump, '#8a6a44', { foot: 0.3 }), face, frame, door, step, chimney, join(tufts), trim], glass: join([-0.72, 0.72].map(x => tinted(new THREE.CircleGeometry(0.17, 16), '#ffffff', { move: [x, 0.62, 0.9] }))), lights: [[0, 0.8, 1.5, 4]], smoke: [0.62, 1.86, -0.1] };
  },
  well: () => {
    const r = stream(4), wall = (y: number, n: number, off: number) => join(Array.from({ length: n }, (_, i) => stone(r, [0.17, 0.115, 0.12], 9).rotateY(-(i + off) / n * 6.283).translate(Math.cos((i + off) / n * 6.283) * 0.52, y, Math.sin((i + off) / n * 6.283) * 0.52)));
    return { pieces: [wall(0.08, 11, 0), wall(0.28, 11, 0.5), wall(0.48, 11, 0), join(Array.from({ length: 10 }, (_, i) => box(0.36, 0.07, 0.2, i % 2 ? OAK : PALE, { turn: [0, -i / 10 * 6.283 + Math.PI / 2, 0], move: [Math.cos(i / 10 * 6.283) * 0.53, 0.61, Math.sin(i / 10 * 6.283) * 0.53] }))),
      join([-0.58, 0.58].flatMap(x => [rod(0.055, 0.07, 1.5, DARK, { move: [x, 0.76, 0] }), rod(0.03, 0.03, 0.42, DARK, { turn: [0.75, 0, 0], move: [x, 1.32, 0.13] }), rod(0.03, 0.03, 0.42, DARK, { turn: [-0.75, 0, 0], move: [x, 1.32, -0.13] })])),
      join([rod(0.05, 0.05, 1.3, OAK, { turn: [0, 0, Math.PI / 2], move: [0, 1.22, 0] }), ring(0.075, 0.03, '#d9c08c', { turn: [0, Math.PI / 2, 0], move: [-0.05, 1.22, 0] }), ring(0.075, 0.03, '#d9c08c', { turn: [0, Math.PI / 2, 0], move: [0.03, 1.22, 0] }), rod(0.012, 0.012, 0.42, '#d9c08c', { move: [0, 1.0, 0.05] }, 4), rod(0.13, 0.1, 0.18, PALE, { move: [0, 0.74, 0.05] }, 10), ring(0.115, 0.013, '#5b5f66', { turn: [Math.PI / 2, 0, 0], move: [0, 0.77, 0.05] }), rod(0.02, 0.02, 0.26, '#5b5f66', { move: [0.74, 1.12, 0] }, 5)]),
      join(roof(1.6, 0.72, 0.72, 1.92, ['#5f7487', '#6c8296', '#54687b', '#7a8ea0'])), join(flowers([[-0.62, 0.05, 0.42], [0.66, 0.05, 0.36], [-0.5, 0.04, 0.6]], 0.055))], lights: [] };
  },
  campfire: () => {
    const r = stream(6), logs = (y: number, n: number, lean: number) => join(Array.from({ length: n }, (_, i) => rod(0.045, 0.06, 0.62, i % 2 ? DARK : '#7d5230', { turn: [lean, 0, 0], move: [0, y, 0.1] }).rotateY(i / n * 6.283)));
    return { pieces: [join(Array.from({ length: 11 }, (_, i) => stone(r, [0.13, 0.1, 0.11], 9).translate(Math.cos(i / 11 * 6.283) * 0.5, 0.05, Math.sin(i / 11 * 6.283) * 0.5))), logs(0.1, 4, 1.35), logs(0.24, 5, 0.75),
      join([rod(0.13, 0.15, 1.15, OAK, { turn: [0, 0, Math.PI / 2], move: [-0.05, 0.14, 1.12] }, 9), rod(0.13, 0.15, 1.0, DARK, { turn: [Math.PI / 2, 0, 0.2], move: [-1.12, 0.14, 0.1] }, 9)]),
      join([0, 1, 2].map(i => rod(0.022, 0.03, 1.32, DARK, { turn: [0.42, 0, 0], move: [0, 0.6, 0.27] }, 6).rotateY(i / 3 * 6.283 + 0.4))),
      join([rod(0.008, 0.008, 0.42, '#4b4e55', { move: [0, 0.98, 0] }, 4), tinted(new THREE.SphereGeometry(0.17, 12, 8, 0, 6.3, 1.1, 2.1), '#3b3d45', { move: [0, 0.72, 0] }), ring(0.155, 0.018, '#565a64', { turn: [Math.PI / 2, 0, 0], move: [0, 0.8, 0] })])], lights: [[0, 0.5, 0, 6]], smoke: [0, 1.0, 0] };
  },
  coop: () => ({
    pieces: [join([[-0.8, -0.5], [0.8, -0.5], [-0.8, 0.5], [0.8, 0.5]].map(([x, z]) => rod(0.06, 0.07, 0.36, DARK, { move: [x, 0.16, z] }))), box(1.86, 0.09, 1.24, OAK, { move: [0, 0.36, 0] }),
      join(Array.from({ length: 10 }, (_, i) => [box(0.172, 0.86, 0.06, i % 3 ? RED : '#c25438', { move: [-0.79 + i * 0.176, 0.82, -0.5] }), ...(i === 4 || i === 5 ? [box(0.172, 0.3, 0.06, '#c25438', { move: [-0.79 + i * 0.176, 1.1, 0.5] })] : [box(0.172, 0.86, 0.06, i % 3 ? RED : '#c25438', { move: [-0.79 + i * 0.176, 0.82, 0.5] })])]).flat()),
      join([-0.86, 0.86].flatMap(x => Array.from({ length: 6 }, (_, i) => box(0.06, 0.86 + (0.5 - Math.abs(-0.42 + i * 0.168)) * 0.86, 0.165, i % 2 ? RED : '#a83f2a', { move: [x, 0.82 + (0.5 - Math.abs(-0.42 + i * 0.168)) * 0.43, -0.42 + i * 0.168] })))),
      join([[-0.86, 0.53], [0.86, 0.53], [-0.86, -0.53], [0.86, -0.53]].map(([x, z]) => box(0.09, 0.92, 0.09, CREAM, { move: [x, 0.82, z] })).concat([box(0.42, 0.06, 0.1, CREAM, { move: [0, 0.97, 0.53] }), box(0.06, 0.58, 0.1, CREAM, { move: [-0.2, 0.68, 0.53] }), box(0.06, 0.58, 0.1, CREAM, { move: [0.2, 0.68, 0.53] })])),
      join(roof(2.06, 0.92, 0.78, 1.78, ['#8a5a34', '#9b6a3d', '#7b4d2c', '#a9774a'])),
      join([box(0.3, 0.05, 0.82, PALE, { turn: [0.44, 0, 0], move: [0, 0.18, 0.9] }), ...[0, 1, 2, 3].map(i => box(0.3, 0.03, 0.03, DARK, { move: [0, 0.32 - i * 0.085, 0.66 + i * 0.17] })), ring(0.13, 0.03, CREAM, { move: [-0.52, 1.02, 0.55] }), ring(0.13, 0.03, CREAM, { move: [0.52, 1.02, 0.55] })]),
      join([...Array.from({ length: 13 }, (_, i) => [box(0.06, 0.42, 0.04, PALE, { move: [-1.5 + i * 0.26, 0.2, 2.9] })]).flat(), box(3.2, 0.045, 0.035, PALE, { move: [0.06, 0.3, 2.87] }), box(0.62, 0.1, 0.16, OAK, { move: [1.05, 0.08, 1.7] }), rod(0.02, 0.02, 0.5, '#5b5f66', { move: [0, 2.0, 0] }, 5), box(0.3, 0.1, 0.02, BRASS, { move: [0.03, 2.22, 0] })])],
    glass: join([-0.52, 0.52].map(x => tinted(new THREE.CircleGeometry(0.13, 14), '#ffffff', { move: [x, 1.02, 0.545] }))), lights: [[0, 0.9, 1.1, 3]],
  }),
  lanterns: () => {
    const post = (i: number, part: number) => {
      const [x, z] = LAMPS[i], y = height(x, z) - height(24, 4.8), to: [number, number, number] = [x - 24, y, z - 4.8];
      const parts = [() => [stone(stream(i + 50), [0.17, 0.1, 0.17], 9).translate(0, 0.03, 0), rod(0.045, 0.065, 1.5, DARK, { move: [0, 0.75, 0] })],
        () => [box(0.52, 0.06, 0.06, DARK, { move: [0.17, 1.46, 0] }), rod(0.022, 0.022, 0.34, OAK, { turn: [0, 0, 0.8], move: [0.13, 1.32, 0] }, 5), rod(0.007, 0.007, 0.12, '#4b4e55', { move: [0.35, 1.38, 0] }, 4)],
        () => [rod(0.03, 0.12, 0.09, '#4a5a4e', { move: [0.35, 1.3, 0] }, 6), rod(0.1, 0.1, 0.03, '#4a5a4e', { move: [0.35, 1.04, 0] }, 6), ...[0, 1, 2, 3, 4, 5].map(k => rod(0.008, 0.008, 0.24, '#3b4a40', { move: [0.35 + Math.cos(k * 1.047) * 0.088, 1.16, Math.sin(k * 1.047) * 0.088] }, 4))]][part]();
      return parts.map(g => g.translate(...to));
    };
    const all = LAMPS.map((_, i) => i);
    return { pieces: [0, 1, 2].flatMap(part => [join(all.slice(0, 3).flatMap(i => post(i, part))), join(all.slice(3).flatMap(i => post(i, part)))]),
      glass: join(LAMPS.map(([x, z]) => rod(0.078, 0.078, 0.2, '#ffffff', { move: [x - 24 + 0.35, height(x, z) - height(24, 4.8) + 1.16, z - 4.8], foot: 0 }, 6))), lights: LAMPS.map(([x, z]) => [x - 24 + 0.35, height(x, z) - height(24, 4.8) + 1.15, z - 4.8, 4.6] as [number, number, number, number]) };
  },
  arch: () => {
    const r = stream(12), W = 1.5, bow = (t: number, up = 0): [number, number, number] => [Math.cos(Math.PI * (1 - t)) * W, 1.9 + Math.sin(Math.PI * t) * (0.85 + up), 0];
    const flags = (a: [number, number, number], b: [number, number, number], n: number) => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n, sag = Math.sin(Math.PI * t) * 0.35; return tinted(new THREE.ConeGeometry(0.11, 0.24, 3).scale(1, 1, 0.12), ['#e2622b', '#f3c13c', '#3f9c94', '#ef8fb4', '#7d8ff0'][i % 5], { turn: [Math.PI, 0, 0], move: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag - 0.1, a[2] + (b[2] - a[2]) * t] }); });
    const poles: [number, number, number][] = [[-3.9, 2.1, -0.7], [3.9, 2.1, -0.7], [-3.6, 2.0, 1.6], [3.6, 2.0, 1.6]];
    return { pieces: [join([-W, W].flatMap(x => [stone(r, [0.28, 0.16, 0.28]).translate(x, 0.05, 0), stone(r, [0.2, 0.13, 0.2]).translate(x * 1.16, 0.03, 0.2)])), join([-W, W].map(x => rod(0.1, 0.13, 2.0, OAK, { move: [x, 1.0, 0] }))),
      join(Array.from({ length: 9 }, (_, i) => { const a = bow(i / 9), b = bow((i + 1) / 9); return rod(0.085, 0.085, Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.12, i % 2 ? OAK : DARK, { turn: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2], move: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0] }); })),
      join([box(1.9, 0.42, 0.09, CREAM, { move: [0, 2.12, 0.06] }), box(2.02, 0.07, 0.12, DARK, { move: [0, 2.35, 0.06] }), box(2.02, 0.07, 0.12, DARK, { move: [0, 1.89, 0.06] }), ...flowers([[-0.6, 2.12, 0.14], [0, 2.12, 0.14], [0.6, 2.12, 0.14]], 0.085)]),
      join(poles.map(([x, y, z]) => rod(0.04, 0.06, y + 0.2, DARK, { move: [x, y / 2, z] }))),
      join([...flags([-W, 2.1, 0], poles[0], 7), ...flags([W, 2.1, 0], poles[1], 7), ...flags(poles[0], poles[2], 6), ...flags(poles[1], poles[3], 6)]),
      join(Array.from({ length: 34 }, (_, i) => { const [x, y] = bow(i / 33, 0.06); return flowers([[x + r.between(-0.07, 0.07), y + r.between(-0.05, 0.09), r.between(-0.1, 0.12)]], r.between(0.06, 0.1)).concat(ball(0.12, i % 2 ? GREEN : '#79983f', { move: [x, y, 0], scale: [1, 0.7, 1] }, 1)); }).flat()),
      join([-2.7, 2.7].flatMap((x, k) => [box(1.0, 0.07, 0.6, PALE, { move: [x, 0.62, 0.5] }), ...[-0.42, 0.42].map(dx => box(0.07, 0.6, 0.5, OAK, { move: [x + dx, 0.3, 0.5] })), box(1.04, 0.2, 0.02, k ? TEAL : RED, { move: [x, 0.52, 0.81] }), ...[-0.3, 0, 0.3].map((dx, i) => ball(0.11, ['#e07a2c', '#8e5aa8', '#d8b25a'][(i + k) % 3], { move: [x + dx, 0.74, 0.5], scale: [1, 0.8, 1] }, 1))]))],
      glass: join([...poles, [-W, 2.1, 0] as [number, number, number], [W, 2.1, 0] as [number, number, number]].map(([x, y, z]) => ball(0.1, '#ffffff', { move: [x, y + 0.12, z], foot: 0 }, 1))), lights: [[-2.4, 1.9, 0.6, 5], [2.4, 1.9, 0.6, 5]] };
  },
};

/** Mochi's stall is there from the first morning. */
export function createStall(material: THREE.Material) {
  const r = stream(15), parts: Piece[] = [];
  for (const [x, z] of [[-0.95, -0.45], [0.95, -0.45], [-0.95, 0.5], [0.95, 0.5]]) parts.push(rod(0.045, 0.055, z > 0 ? 1.5 : 1.85, DARK, { move: [x, z > 0 ? 0.75 : 0.92, z] }));
  parts.push(box(2.0, 0.09, 0.62, OAK, { move: [0, 0.68, 0.42] }), box(1.9, 0.5, 0.07, PALE, { move: [0, 0.4, 0.7] }), box(1.9, 0.07, 0.5, OAK, { move: [0, 1.0, -0.4] }));
  for (let i = 0; i < 10; i++) {
    const x = -0.99 + i * 0.22, hex = i % 2 ? '#f8ecd2' : '#dd5a52';
    parts.push(box(0.222, 0.035, 1.18, hex, { turn: [0.36, 0, 0], move: [x, 1.76, 0.1] }), tinted(new THREE.CylinderGeometry(0.111, 0.111, 0.034, 10, 1, false, 0, Math.PI), hex, { turn: [Math.PI / 2, 0, Math.PI / 2], move: [x, 1.53, 0.665] }));
  }
  const crate = (x: number, y: number, z: number, fill: string[]) => { parts.push(box(0.46, 0.17, 0.36, PALE, { move: [x, y, z] })); for (let i = 0; i < 11; i++) parts.push(ball(r.between(0.05, 0.075), r.pick(fill), { move: [x + r.between(-0.17, 0.17), y + 0.09 + r.next() * 0.05, z + r.between(-0.12, 0.12)] }, 1)); };
  crate(-0.62, 0.81, 0.42, ['#d23b55', '#e14f63', '#b92b47']); crate(0, 0.81, 0.42, ['#8e4fa0', '#a566b8', '#efe6ea']); crate(0.62, 0.81, 0.42, ['#e58a2e', '#f0a03c', '#d9742a']);
  crate(-1.3, 0.12, 0.7, ['#e58a2e', '#d9742a']); crate(1.35, 0.12, 0.62, ['#7fa03c', '#93ad45']);
  for (let i = 0; i < 5; i++) parts.push(rod(0.055, 0.065, 0.17, ['#c9b48a', '#7fa3a8', '#d8b25a'][i % 3], { move: [-0.6 + i * 0.3, 1.12, -0.4] }));
  parts.push(ring(0.27, 0.035, DARK, { move: [-0.98, 0.28, 0.78] }), ...[0, 1, 2].map(i => box(0.03, 0.5, 0.03, DARK, { turn: [0, 0, i * 1.047], move: [-0.98, 0.28, 0.78] })));
  const mesh = new THREE.Mesh(join(parts), material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.set(20.9, height(20.9, 3) + 0.02, 2.75);
  return mesh;
}

export interface Lamp { at: THREE.Vector3; reach: number; colour: string }
interface Built { id: ProjectId; group: THREE.Group; parts: { mesh: THREE.Mesh; shown: number; want: number }[]; glass: THREE.Mesh | null; plan: Plan; done: boolean }

export function createBuildings(material: THREE.Material) {
  const group = new THREE.Group(), glass = lampMaterial('#ffc067', 0.16);
  const sites = new Map<ProjectId, Built>();
  // Four stakes and a line mark where the next building will stand.
  const stakes = new THREE.Mesh(join([...[[-1, -0.7], [1, -0.7], [1, 0.7], [-1, 0.7]].map(([x, z]) => rod(0.03, 0.04, 0.5, PALE, { move: [x, 0.2, z] }, 5)), box(2, 0.018, 0.018, CREAM, { move: [0, 0.36, 0.7] }), box(2, 0.018, 0.018, CREAM, { move: [0, 0.36, -0.7] }), box(0.018, 0.018, 1.4, CREAM, { move: [1, 0.36, 0] }), box(0.018, 0.018, 1.4, CREAM, { move: [-1, 0.36, 0] })]), material);
  stakes.castShadow = true;
  group.add(stakes);
  const place = (id: ProjectId): Built => {
    const known = sites.get(id);
    if (known) return known;
    const plan = PLANS[id](), [x, z] = PROJECTS.find(p => p.id === id)!.spot, root = new THREE.Group();
    root.position.set(x, height(x, z) + 0.01, z);
    const parts = plan.pieces.map(geometry => { const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false; root.add(mesh); return { mesh, shown: 0, want: 0 }; });
    const panes = plan.glass ? new THREE.Mesh(plan.glass, glass.material) : null;
    if (panes) { panes.visible = false; root.add(panes); }
    group.add(root);
    const built = { id, group: root, parts, glass: panes, plan, done: false };
    sites.set(id, built);
    return built;
  };
  let lamps: Lamp[] = [], smokes: THREE.Vector3[] = [];
  function sync(farm: Farm, fresh: boolean) {
    const next = project(farm);
    for (const [id, built] of sites) if (!has(farm, id) && id !== next?.id) { group.remove(built.group); sites.delete(id); }
    stakes.visible = !!next && farm.site === null && next.id !== 'lanterns';
    if (next) { stakes.position.set(next.spot[0], height(...next.spot), next.spot[1]); stakes.scale.set(next.id === 'arch' ? 1.6 : 1, 1, next.id === 'campfire' ? 1 : 1.1); }
    for (const { id, work } of PROJECTS) {
      const share = has(farm, id) ? 1 : next?.id === id && farm.site !== null ? 0.02 + 0.93 * (1 - farm.site / work) : 0;
      if (!share && !sites.has(id)) continue;
      const built = place(id);
      built.done = share === 1;
      built.parts.forEach((part, i) => { part.want = share * built.parts.length > i ? 1 : 0; if (!fresh) part.shown = part.want; });
      if (built.glass) built.glass.visible = built.done;
    }
    lamps = [...sites.values()].filter(b => b.done).flatMap(({ id, group: { position }, plan }) => plan.lights.map(([x, y, z, reach]) => ({ at: new THREE.Vector3(x, y, z).add(position), reach, colour: id === 'campfire' ? '#ff8a35' : '#ffb35c' })));
    smokes = [...sites.values()].filter(b => b.done && b.plan.smoke).map(({ group: { position }, plan }) => new THREE.Vector3(...plan.smoke!).add(position));
  }
  function update(dt: number, dusk: number) {
    glass.glow.value = glass.day + dusk * 3.4;
    for (const { parts } of sites.values()) for (const part of parts) {
      if (part.shown === part.want) { part.mesh.visible = part.want === 1; continue; }
      part.shown = part.want ? Math.min(1, part.shown + dt * 2.6) : 0;
      // Pieces drop in from above and settle.
      const t = part.shown, k = t < 1 ? 1 - (1 - t) ** 3 : 1, bounce = Math.sin(Math.min(1, t) * Math.PI) * 0.12;
      part.mesh.visible = t > 0;
      part.mesh.position.y = (1 - k) * 1.5;
      part.mesh.scale.set(k + bounce, k - bounce * 0.6, k + bounce);
    }
  }
  return { group, sync, update, lamps: () => lamps, smokes: () => smokes, fire: () => sites.get('campfire')?.done ? sites.get('campfire')!.group.position : null };
}
