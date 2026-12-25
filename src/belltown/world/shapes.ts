// What stands in Belltown. Each building is a list of pieces in the order they go up, so a site shows how far along it is.
import * as THREE from 'three';
import { flowers, roof } from '../../furrow3d/engine/buildings';
import { ball, box, join, ring, rod, stone, tinted } from '../../furrow3d/engine/craft';
import { stream } from '../../furrow3d/engine/noise';
import type { Kind } from '../rules/data';

const OAK = '#9a6a3c', DARK = '#5f3d24', PALE = '#c79a62', SLATE = '#7d8794', CREAM = '#efe1c2', BRASS = '#e6ad3e', GREEN = '#5f8a3a', ROPE = '#d9c08c', IRON = '#565b66', SOIL = '#5a3b28';
type Piece = THREE.BufferGeometry;
type V3 = [number, number, number];
export interface Shape { pieces: Piece[]; /** Lit from inside after dark. */ glass?: Piece; lights: [x: number, y: number, z: number, reach: number][]; smoke?: V3; /** Grows and is picked. */ crops?: Piece; tall: number }

const ROOFS = [['#b5533a', '#c4623f', '#a34a34', '#cd7048'], ['#5f7487', '#6c8296', '#54687b', '#7a8ea0'], ['#a77a3c', '#b98b48', '#946a33', '#c99a55'], ['#5d7d56', '#6c8d62', '#50704b', '#7b9b70']];
const DOORS = ['#3f7d78', '#c4692e', '#b5452f', '#4a5fa0'];
const pick = <T,>(list: T[], n: number) => list[((n % list.length) + list.length) % list.length];
/** Walls under a roof whose ridge runs east to west: panels, corner posts, and boarded gables. */
const house = (w: number, h: number, d: number, pitch: number, wall: string, post: string, foot = 0.16) => {
  const boards = 6, y = foot + h;
  return {
    footing: box(w + 0.16, foot, d + 0.16, SLATE, { move: [0, foot / 2, 0] }),
    walls: join([box(w - 0.08, h, d - 0.08, wall, { move: [0, foot + h / 2, 0], foot: 0.16 }), ...[-1, 1].flatMap(side => Array.from({ length: boards }, (_, i) => { const z = (i + 0.5) / boards * d - d / 2, up = (d / 2 - Math.abs(z)) * Math.tan(pitch); return box(0.07, up, d / boards - 0.01, i % 2 ? wall : PALE, { move: [side * (w / 2 - 0.06), y + up / 2, z] }); }))]),
    posts: join([...[-1, 1].flatMap(x => [-1, 1].map(z => box(0.12, h, 0.12, post, { move: [x * (w / 2 - 0.04), foot + h / 2, z * (d / 2 - 0.04)] }))), box(w, 0.11, 0.1, post, { move: [0, y - 0.04, d / 2 - 0.02] }), box(w, 0.11, 0.1, post, { move: [0, y - 0.04, -d / 2 + 0.02] }), box(0.1, 0.11, d, post, { move: [-w / 2 + 0.02, y - 0.04, 0] }), box(0.1, 0.11, d, post, { move: [w / 2 - 0.02, y - 0.04, 0] })]),
    top: y,
  };
};
const door = (x: number, z: number, hex: string, foot = 0.16) => join([box(0.5, 0.84, 0.06, hex, { move: [x, foot + 0.42, z] }), box(0.07, 0.92, 0.09, DARK, { move: [x - 0.28, foot + 0.44, z] }), box(0.07, 0.92, 0.09, DARK, { move: [x + 0.28, foot + 0.44, z] }), box(0.66, 0.08, 0.11, DARK, { move: [x, foot + 0.9, z] }), ball(0.035, BRASS, { move: [x + 0.16, foot + 0.42, z + 0.05] }, 1), box(0.6, 0.08, 0.3, '#8f97a3', { move: [x, 0.05, z + 0.2] })]);
const windowAt = (x: number, y: number, z: number, s = 0.34) => ({
  frame: [box(s + 0.1, 0.06, 0.08, DARK, { move: [x, y + s / 2 + 0.02, z] }), box(s + 0.1, 0.06, 0.08, DARK, { move: [x, y - s / 2 - 0.02, z] }), box(0.06, s, 0.08, DARK, { move: [x - s / 2 - 0.02, y, z] }), box(0.06, s, 0.08, DARK, { move: [x + s / 2 + 0.02, y, z] }), box(0.03, s, 0.05, DARK, { move: [x, y, z] }), box(s, 0.03, 0.05, DARK, { move: [x, y, z] })],
  pane: tinted(new THREE.PlaneGeometry(s, s), '#ffffff', { move: [x, y, z + 0.005], foot: 0 }),
});
const chimney = (x: number, y: number, z: number, h: number, wide = 0.3) => join([box(wide, h, wide, '#8a8f98', { move: [x, y + h / 2, z] }), box(wide + 0.1, 0.08, wide + 0.1, '#a2a5a8', { move: [x, y + h, z] }), rod(0.07, 0.085, 0.14, '#b9654a', { move: [x, y + h + 0.1, z] }, 7)]);
const barrel = (x: number, z: number, hex = OAK) => [rod(0.13, 0.13, 0.36, hex, { move: [x, 0.18, z] }, 10), ring(0.135, 0.014, IRON, { turn: [Math.PI / 2, 0, 0], move: [x, 0.27, z] }), ring(0.135, 0.014, IRON, { turn: [Math.PI / 2, 0, 0], move: [x, 0.1, z] })];
const log = (x: number, y: number, z: number, long: number, thick = 0.1, turn = 0) => [rod(thick, thick, long, '#7d5230', { turn: [0, 0, Math.PI / 2], move: [0, 0, 0] }, 8).rotateY(turn).translate(x, y, z), ...[-1, 1].map(s => rod(thick * 0.86, thick * 0.86, 0.012, '#dcb27a', { turn: [0, 0, Math.PI / 2], move: [s * (long / 2 + 0.003), 0, 0], foot: 0 }, 8).rotateY(turn).translate(x, y, z))];
const fence = (points: [number, number][]) => points.slice(1).flatMap(([x, z], i) => {
  const [px, pz] = points[i], long = Math.hypot(x - px, z - pz), n = Math.max(1, Math.round(long / 0.62)), turn = -Math.atan2(z - pz, x - px);
  return [...Array.from({ length: n + 1 }, (_, k) => box(0.08, 0.44, 0.08, PALE, { move: [px + (x - px) * k / n, 0.2, pz + (z - pz) * k / n] })), ...[0.18, 0.34].map(y => box(long, 0.05, 0.04, PALE, { turn: [0, turn, 0], move: [(x + px) / 2, y, (z + pz) / 2] }))];
});

const cottage = (n: number): Shape => {
  const r = stream(n + 70), { footing, walls, posts, top } = house(2.05, 1.12, 1.56, 0.8, pick([CREAM, '#e6cfae', '#dfe0cf', '#ecd2bd'], n), DARK), front = 0.78, side = n % 2 ? 1 : -1;
  const a = windowAt(-0.62 * side, 0.82, front), b = windowAt(0.7 * side, 0.82, front, 0.28);
  return {
    tall: 2.5, pieces: [footing, walls, posts, join([door(0.1 * side, front, pick(DOORS, n + 1)), ...a.frame, ...b.frame, box(0.06, 0.62, 0.05, DARK, { turn: [0, 0, 0.7 * side], move: [-0.62 * side, 0.42, front - 0.02] })]),
      join(roof(2.4, 1.16, 0.8, top + 0.86, pick(ROOFS, n))), chimney(0.62 * side, top + 0.18, -0.3, 0.86),
      join([box(0.46, 0.12, 0.14, OAK, { move: [-0.62 * side, 0.54, front + 0.08] }), ...flowers([[-0.76 * side, 0.64, front + 0.09], [-0.62 * side, 0.66, front + 0.09], [-0.48 * side, 0.64, front + 0.09]], 0.05), ...barrel(1.2 * side, 0.5), ...flowers([[-1.0 * side, 0.08, 1.0], [-0.8 * side, 0.06, 1.12], [0.72 * side, 0.07, 1.06], [0.9 * side, 0.1, 0.98]], 0.06), ...Array.from({ length: 7 }, (_, i) => log(-1.22 * side, 0.08 + Math.floor(i / 3) * 0.13, -0.42 + (i % 3) * 0.15 + (i > 2 ? 0.07 : 0), 0.42, 0.065, Math.PI / 2 + r.between(-0.05, 0.05))).flat()])],
    glass: join([a.pane, b.pane]), lights: [[0, 0.9, 1.5, 3.4]], smoke: [0.62 * side, top + 1.2, -0.3],
  };
};
const garden = (n: number): Shape => {
  const r = stream(n + 90), beds = [-0.78, 0, 0.78], hue = pick(['#e0803a', '#c0405a', '#e8d9c0', '#8e5aa8'], n), leaf = pick([GREEN, '#6d9a3f', '#4f7d3a'], n);
  const crop = beds.flatMap(z => Array.from({ length: 6 }, (_, i) => { const x = -1.02 + i * 0.41, k = r.between(0.85, 1.15); return [...Array.from({ length: 5 }, (_, j) => tinted(new THREE.ConeGeometry(0.05, 0.3, 3).translate(0, 0.15, 0).rotateX(0.62).rotateY(j / 5 * 6.283 + i), leaf, { scale: k, move: [x, 0.1, z] }, 0.2)), ball(0.09 * k, hue, { move: [x, 0.17, z], scale: [1, 0.85, 1] }, 1)]; }).flat());
  return {
    tall: 1.5, pieces: [join(beds.map(z => box(2.5, 0.16, 0.5, SOIL, { move: [0, 0.05, z] }))), join(beds.flatMap(z => [box(2.6, 0.13, 0.05, OAK, { move: [0, 0.07, z - 0.27] }), box(2.6, 0.13, 0.05, OAK, { move: [0, 0.07, z + 0.27] })])),
      join([...fence([[-1.5, 1.25], [-1.5, -1.25], [1.5, -1.25], [1.5, 1.25]]), ...fence([[-1.5, 1.25], [-0.5, 1.25]]), ...fence([[0.5, 1.25], [1.5, 1.25]])]),
      join([rod(0.03, 0.035, 1.25, DARK, { move: [1.05, 0.62, -0.38] }, 6), rod(0.025, 0.025, 0.86, DARK, { turn: [0, 0, Math.PI / 2], move: [1.05, 0.88, -0.38] }, 6), box(0.4, 0.42, 0.16, '#4f6fa3', { move: [1.05, 0.76, -0.38] }), ball(0.15, '#e8cf94', { move: [1.05, 1.16, -0.38] }, 1), tinted(new THREE.ConeGeometry(0.24, 0.24, 9), '#c79a45', { move: [1.05, 1.36, -0.38] }), ...barrel(-1.24, -1.0, '#4f93a8'), rod(0.17, 0.13, 0.18, '#c79a52', { move: [0.9, 0.12, 1.42] }, 10), rod(0.17, 0.13, 0.18, '#c79a52', { move: [1.26, 0.12, 1.5] }, 10)])],
    crops: join(crop), lights: [],
  };
};
const woodlot = (n: number): Shape => {
  const r = stream(n + 110), stack = (x: number, z: number, rows: number, long: number) => Array.from({ length: rows }, (_, j) => Array.from({ length: rows - j }, (_, i) => log(x, 0.11 + j * 0.19, z + (i - (rows - j - 1) / 2) * 0.22, long, 0.105, r.between(-0.03, 0.03)))).flat(2);
  return {
    tall: 2, pieces: [join([[-1.15, -0.8], [0.35, -0.8], [-1.15, 0.2], [0.35, 0.2]].map(([x, z]) => rod(0.07, 0.08, z < 0 ? 1.55 : 1.25, DARK, { move: [x, z < 0 ? 0.77 : 0.62, z] }))), join([box(1.72, 0.08, 0.08, OAK, { move: [-0.4, 1.52, -0.8] }), box(1.72, 0.08, 0.08, OAK, { move: [-0.4, 1.24, 0.2] })]),
      join(Array.from({ length: 9 }, (_, i) => box(0.2, 0.05, 1.42, pick(['#8a5a34', '#9b6a3d', '#7b4d2c'], i), { turn: [0.27, 0, 0], move: [-1.24 + i * 0.21, 1.44, -0.3] }))), join(stack(-0.4, -0.34, 4, 1.25)),
      join([rod(0.25, 0.28, 0.4, '#8a5f38', { move: [1.02, 0.2, 0.55] }, 12), rod(0.24, 0.24, 0.01, '#e0b678', { move: [1.02, 0.405, 0.55], foot: 0 }, 12), rod(0.022, 0.026, 0.6, PALE, { turn: [0, 0, -0.5], move: [1.18, 0.64, 0.55] }, 6), box(0.08, 0.17, 0.2, '#9aa3b0', { turn: [0, 0, -0.5], move: [1.02, 0.45, 0.55] })]),
      join([...[-0.35, 0.35].flatMap(x => [rod(0.03, 0.03, 0.78, OAK, { turn: [0.6, 0, 0], move: [x - 0.5, 0.33, 0.95] }, 5), rod(0.03, 0.03, 0.78, OAK, { turn: [-0.6, 0, 0], move: [x - 0.5, 0.33, 0.95] }, 5)]), ...log(-0.5, 0.56, 0.95, 1.2, 0.1), ...stack(1.05, -0.6, 3, 0.9), ...Array.from({ length: 12 }, () => box(0.1, 0.03, 0.05, '#e0b678', { turn: [0, r.next() * 6, 0], move: [1 + r.between(-0.5, 0.5), 0.02, 0.6 + r.between(-0.35, 0.5)] }))])], lights: [],
  };
};
const yard = (n: number): Shape => {
  const r = stream(n + 130), block = (x: number, y: number, z: number, hex = '#b9b4a8') => box(0.42, 0.24, 0.28, hex, { turn: [0, r.between(-0.06, 0.06), 0], move: [x, y, z] });
  return {
    tall: 2.2, pieces: [join([stone(r, [0.72, 0.66, 0.6]).translate(-0.85, 0.34, -0.5), stone(r, [0.5, 0.42, 0.46]).translate(-0.18, 0.2, -0.85)]), join([stone(r, [0.56, 0.5, 0.5]).translate(-1.05, 0.24, 0.42), stone(r, [0.3, 0.24, 0.28]).translate(-0.4, 0.12, 0.72)]),
      join([block(0.7, 0.12, 0.7), block(1.15, 0.12, 0.72, '#a8a69e'), block(0.92, 0.36, 0.7, '#c9c2b2'), block(1.2, 0.12, 0.3)]), join([0, 1, 2].map(i => rod(0.05, 0.065, 2.35, DARK, { turn: [0.36, 0, 0], move: [0, 1.05, 0.4] }, 7).rotateY(i / 3 * 6.283 + 0.5).translate(0.55, 0, -0.35))),
      join([ring(0.13, 0.03, IRON, { turn: [0, 0.6, 0], move: [0.55, 1.98, -0.35] }), rod(0.014, 0.014, 1.05, ROPE, { move: [0.55, 1.44, -0.35] }, 4), box(0.44, 0.27, 0.32, '#c9c2b2', { move: [0.55, 0.78, -0.35] }), box(0.05, 0.3, 0.35, ROPE, { move: [0.55, 0.78, -0.35] })]),
      join([...Array.from({ length: 14 }, () => stone(r, [r.between(0.05, 0.12), r.between(0.04, 0.08), r.between(0.05, 0.1)], 7).translate(r.between(-1.1, 1.2), 0.03, r.between(-0.2, 1.2))), box(0.5, 0.07, 0.72, OAK, { move: [-0.05, 0.36, 1.12] }), ...[-0.3, 0.2].map(x => ring(0.17, 0.035, DARK, { turn: [0, Math.PI / 2, 0], move: [x, 0.19, 1.12] }))])], lights: [],
  };
};
const kitchen = (n: number): Shape => {
  const { footing, walls, posts, top } = house(2.3, 1.2, 1.7, 0.72, '#d8c2a0', '#6b4a30', 0.2), front = 0.85, a = windowAt(0.72, 0.92, front, 0.4), r = stream(n + 150);
  return {
    tall: 3, pieces: [footing, walls, join([posts, ...Array.from({ length: 16 }, (_, i) => stone(r, [0.17, 0.12, 0.08], 8).translate(-1.05 + (i % 8) * 0.3, 0.32 + Math.floor(i / 8) * 0.2, front - 0.02))]), join([door(-0.6, front, '#b5452f', 0.2), ...a.frame]), join(roof(2.66, 1.3, 0.72, top + 0.86, ROOFS[0])), chimney(-0.72, 0.2, -0.95, 2.75, 0.52),
      join([...Array.from({ length: 6 }, (_, i) => box(0.2, 0.03, 0.62, i % 2 ? '#f8ecd2' : '#dd5a52', { turn: [0.4, 0, 0], move: [0.22 + i * 0.2, 1.38, front + 0.3] })), box(1.25, 0.06, 0.42, PALE, { move: [0.72, 0.6, front + 0.5] }), ...[0.18, 1.26].map(x => box(0.07, 0.58, 0.34, OAK, { move: [x, 0.3, front + 0.5] })), ...[0.35, 0.62].map((x, i) => rod(0.08, 0.1, 0.16, i ? '#7fa3a8' : '#b9654a', { move: [x, 0.71, front + 0.5] }, 10)), ...[0.88, 1.02, 1.14].map((x, i) => ball(0.085, '#d99a4e', { move: [x, 0.68, front + 0.42 + (i % 2) * 0.14], scale: [1.2, 0.7, 1] }, 1))]),
      join([tinted(new THREE.SphereGeometry(0.46, 14, 8, 0, 6.3, 0, 1.6), '#c98f6a', { move: [1.52, 0.2, 0.2] }), box(1, 0.22, 1, '#8f97a3', { move: [1.52, 0.1, 0.2] }), rod(0.15, 0.15, 0.06, '#2a1a14', { turn: [Math.PI / 2, 0, 0], move: [1.52, 0.36, 0.63] }, 12), ...barrel(-1.35, 0.55), ...flowers([[-1.1, 0.06, 1.1], [-0.95, 0.05, 1.2]], 0.06)])],
    glass: join([a.pane]), lights: [[0.4, 1, 1.8, 4.4]], smoke: [-0.72, 3.15, -0.95],
  };
};
const chime = (): Shape => {
  const r = stream(170), tubes = Array.from({ length: 6 }, (_, i) => { const x = -0.5 + i * 0.2, long = 1.05 - i * 0.12; return [rod(0.034, 0.034, long, BRASS, { move: [x, 1.98 - long / 2, 0], foot: 0 }, 8), rod(0.007, 0.007, 0.14, ROPE, { move: [x, 2.05, 0] }, 4)]; }).flat();
  return {
    tall: 2.6, pieces: [join([stone(r, [0.95, 0.14, 0.62]).translate(0, 0.04, 0), stone(r, [0.24, 0.16, 0.24]).translate(-0.8, 0.08, 0), stone(r, [0.24, 0.16, 0.24]).translate(0.8, 0.08, 0)]), join([-1, 1].flatMap(s => [rod(0.06, 0.09, 2.3, DARK, { turn: [0, 0, s * 0.07], move: [s * 0.8, 1.15, 0] }, 8), rod(0.03, 0.03, 0.5, OAK, { turn: [0, 0, s * 0.8], move: [s * 0.62, 1.98, 0] }, 6)])),
      join([rod(0.06, 0.06, 2.2, OAK, { turn: [0, 0, Math.PI / 2], move: [0, 2.14, 0] }, 8), box(2.3, 0.06, 0.34, '#3f7d78', { move: [0, 2.32, 0] }), box(2.0, 0.06, 0.22, '#4d918b', { move: [0, 2.38, 0] })]), join(tubes), join([rod(0.1, 0.1, 0.05, PALE, { turn: [Math.PI / 2, 0, 0], move: [0, 1.0, 0.09] }, 12), ...flowers([[-1.05, 0.06, 0.4], [1.0, 0.06, 0.42], [0.1, 0.12, 0.5]], 0.06)])], lights: [],
  };
};
const lanterns = (): Shape => {
  const corners: V3[] = [[-1.05, 1.75, -0.8], [1.05, 1.75, -0.8], [1.05, 1.75, 0.8], [-1.05, 1.75, 0.8]], hung: V3[] = [], cord: Piece[] = [];
  corners.forEach((a, i) => { const b = corners[(i + 1) % 4]; for (let k = 0; k < 6; k++) { const t = k / 6, u = (k + 1) / 6, at = (s: number): V3 => [a[0] + (b[0] - a[0]) * s, a[1] - Math.sin(Math.PI * s) * 0.24, a[2] + (b[2] - a[2]) * s], p = at(t), q = at(u), long = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); const g = rod(0.008, 0.008, long, ROPE, {}, 3); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize())).translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); cord.push(g); if (k === 1 || k === 3 || k === 5) hung.push(at(t + 0.08)); } });
  const glow = ['#ffffff', '#ffd9a8', '#ffc9b0'];
  return {
    tall: 2, pieces: [join(corners.map(([x, , z]) => stone(stream(x * 3 + z + 9), [0.16, 0.1, 0.16], 9).translate(x, 0.04, z))), join(corners.map(([x, y, z]) => rod(0.045, 0.06, y + 0.1, DARK, { move: [x, y / 2, z] }, 7))), join(cord), join([box(1.1, 0.07, 0.3, OAK, { move: [0, 0.36, 0.1] }), box(1.1, 0.32, 0.05, OAK, { move: [0, 0.62, -0.08] }), ...[-0.42, 0.42].map(x => box(0.07, 0.36, 0.28, DARK, { move: [x, 0.18, 0.1] }))]), join(hung.map(([x, y, z]) => rod(0.035, 0.035, 0.04, DARK, { move: [x, y - 0.03, z] }, 6))), join(flowers([[-0.75, 0.06, 0.5], [0.75, 0.06, 0.5], [-0.8, 0.05, -0.4], [0.85, 0.05, -0.35]], 0.07))],
    glass: join(hung.map(([x, y, z], i) => ball(0.1, glow[i % 3], { move: [x, y - 0.14, z], scale: [1, 1.15, 1], foot: 0 }, 1))), lights: [[0, 1.4, 0.4, 5.4]],
  };
};
/** What goes up on a building that is raised a level. It stands on the first level, which stays as it was. */
const raised: Partial<Record<Kind, (n: number) => Shape>> = {
  // A gabled room over the front door, with a balcony.
  cottage: n => {
    const side = n % 2 ? 1 : -1, x = -0.5 * side, floor = 1.22, { walls, posts, top } = house(1.5, 1.12, 1.12, 0.86, pick(['#dfe0cf', '#ecd2bd', CREAM, '#e6cfae'], n), DARK, 0), front = 0.76, set = (g: Piece) => g.rotateY(Math.PI / 2).translate(x, floor, 0), a = windowAt(x, floor + 0.56, front, 0.42), attic = windowAt(x, floor + 1.28, front - 0.02, 0.2);
    return {
      tall: 3.6, pieces: [set(walls), set(posts), join([...a.frame, ...attic.frame, ...[-0.3, 0.3].map(d => box(0.16, 0.46, 0.05, pick(DOORS, n + 1), { move: [x + d * 1.08, floor + 0.56, front] }))]), set(join(roof(1.78, 0.92, 0.86, top + 0.68, pick(ROOFS, n)))),
        join([box(1.24, 0.07, 0.36, OAK, { move: [x, floor + 0.1, front + 0.2] }), box(1.24, 0.05, 0.05, PALE, { move: [x, floor + 0.4, front + 0.36] }), ...Array.from({ length: 7 }, (_, i) => box(0.04, 0.3, 0.04, PALE, { move: [x - 0.58 + i * 0.193, floor + 0.25, front + 0.36] })), ...[-0.5, 0.5].map(d => rod(0.035, 0.035, 0.5, OAK, { turn: [-0.7, 0, 0], move: [x + d, floor - 0.1, front + 0.14] }, 5)), ...flowers([[x - 0.42, floor + 0.44, front + 0.38], [x - 0.14, floor + 0.45, front + 0.38], [x + 0.16, floor + 0.44, front + 0.38], [x + 0.44, floor + 0.45, front + 0.38]], 0.06)])],
      glass: join([a.pane, attic.pane]), lights: [[x, 2.0, 1.4, 3]],
    };
  },
  // Beans up a long arbour at the back, and sunflowers down the side.
  garden: n => {
    const r = stream(n + 300), fruit = pick(['#c0405a', '#e0803a', '#8e5aa8', '#e6c04a'], n), posts = [-1.2, -0.4, 0.4, 1.2];
    return {
      tall: 2.4, pieces: [join(posts.flatMap(x => [-1.02, -0.52].map(z => rod(0.035, 0.045, 1.7, OAK, { move: [x, 0.85, z] }, 6)))), join([...posts.map(x => ring(0.25, 0.03, OAK, { turn: [0, Math.PI / 2, 0], move: [x, 1.68, -0.77] }, Math.PI)), ...[-1.02, -0.52].map(z => box(2.5, 0.04, 0.04, PALE, { move: [0, 1.68, z] })), box(2.5, 0.04, 0.04, PALE, { move: [0, 1.93, -0.77] })]),
        join([...Array.from({ length: 26 }, (_, i) => { const a = r.next() * Math.PI, x = -1.2 + (i % 13) * 0.2; return ball(r.between(0.13, 0.21), r.pick([GREEN, '#6d9a3f', '#4f7d3a']), { move: [x, 1.68 + Math.sin(a) * 0.27, -0.77 + Math.cos(a) * 0.29], scale: [1.15, 0.8, 1] }, 1); }), ...posts.flatMap(x => Array.from({ length: 4 }, (_, i) => ball(0.11, r.pick([GREEN, '#6d9a3f']), { move: [x + r.between(-0.06, 0.06), 0.4 + i * 0.32, (i % 2 ? -1.02 : -0.52) + r.between(-0.05, 0.05)] }, 1))), ...Array.from({ length: 11 }, (_, i) => ball(0.075, fruit, { move: [-1.1 + i * 0.22, 1.52 + r.between(-0.12, 0.1), i % 2 ? -1.06 : -0.48], scale: [1, 1.25, 1] }, 1))]),
        join([0, 1, 2, 3].flatMap(i => { const z = -0.75 + i * 0.52, high = 1.25 + (i % 2) * 0.22, x = -1.72; return [rod(0.022, 0.028, high, '#5f8a3a', { move: [x, high / 2, z] }, 5), rod(0.19, 0.19, 0.03, '#f2bd3a', { turn: [1.2, 0, 0], move: [x, high, z] }, 12), rod(0.09, 0.09, 0.05, '#6b4326', { turn: [1.2, 0, 0], move: [x, high + 0.004, z + 0.012] }, 10), ball(0.09, GREEN, { move: [x + 0.09, high * 0.45, z], scale: [1.4, 0.3, 0.8] }, 1), ball(0.09, GREEN, { move: [x - 0.09, high * 0.62, z], scale: [1.4, 0.3, 0.8] }, 1)]; }))], lights: [],
    };
  },
  // A tall timber loft over the second stack.
  woodlot: n => {
    const r = stream(n + 320), hex = ['#8a5a34', '#9b6a3d', '#7b4d2c'];
    return {
      tall: 3, pieces: [join([[0.52, -1.12], [1.62, -1.12], [0.52, -0.06], [1.62, -0.06]].map(([x, z]) => box(0.12, 2.1, 0.12, DARK, { move: [x, 1.05, z] }))), join([...Array.from({ length: 6 }, (_, i) => box(0.2, 0.06, 1.24, i % 2 ? PALE : OAK, { move: [0.56 + i * 0.205, 1.1, -0.59] })), ...[-1.12, -0.06].map(z => box(1.24, 0.1, 0.08, OAK, { move: [1.07, 2.08, z] }))]),
        join(Array.from({ length: 12 }, (_, i) => box(0.2, 0.09, 1.1, i % 3 ? '#d9b27c' : '#c79a62', { turn: [0, r.between(-0.03, 0.03), 0], move: [0.72 + (i % 4) * 0.23, 1.18 + Math.floor(i / 4) * 0.1, -0.59] }))), join(roof(1.62, 0.92, 0.7, 2.72, hex)).translate(1.07, 0, -0.59),
        join([...[0, 1, 2, 3, 4].map(i => box(0.34, 0.03, 0.05, PALE, { move: [0.4, 0.22 + i * 0.22, 0.02] })), ...[0.24, 0.56].map(x => rod(0.025, 0.025, 1.2, OAK, { move: [x, 0.58, 0.02] }, 5)), rod(0.03, 0.03, 0.5, OAK, { turn: [Math.PI / 2, 0, 0], move: [1.07, 2.3, 0.2] }, 6), ring(0.09, 0.02, IRON, { turn: [0, Math.PI / 2, 0], move: [1.07, 2.18, 0.38] }), rod(0.01, 0.01, 0.8, ROPE, { move: [1.07, 1.72, 0.38] }, 4)])], lights: [],
    };
  },
  // Dressed stone: a sample arch, and blocks stacked to go.
  yard: n => {
    const r = stream(n + 340), hex = ['#c9c2b2', '#b9b4a8', '#d8d1c0', '#a8a69e'], cut = (x: number, y: number, z: number, w = 0.34) => box(w, 0.25, 0.32, r.pick(hex), { turn: [0, r.between(-0.03, 0.03), 0], move: [x, y, z] });
    return {
      tall: 2.8, pieces: [join([-1.55, -0.45].flatMap(x => [0, 1, 2].map(i => cut(x, 0.13 + i * 0.26, 1.0)))), join([-1.55, -0.45].flatMap(x => [3, 4].map(i => cut(x, 0.13 + i * 0.26, 1.0)))), join(Array.from({ length: 9 }, (_, i) => { const a = (i + 0.5) / 9 * Math.PI; return box(0.2, 0.3, 0.32, i === 4 ? '#e2d9c5' : r.pick(hex), { turn: [0, 0, a - Math.PI / 2], move: [-1 + Math.cos(a) * 0.55, 1.32 + Math.sin(a) * 0.55, 1.0] }); })),
        join([0, 1, 2, 3].flatMap(row => Array.from({ length: 4 - row }, (_, i) => cut(0.86 + i * 0.38 + row * 0.19 - 0.3, 0.13 + row * 0.26, -1.25, 0.36)))), join([box(1.7, 0.07, 0.42, OAK, { move: [-1, 2.02, 1.0] }), ...[-1.1, -0.9].map(x => rod(0.06, 0.06, 0.16, x < -1 ? '#b9654a' : '#7fa3a8', { move: [x, 2.13, 1.0] }, 8)), tinted(new THREE.ConeGeometry(0.12, 0.42, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.12), '#3f7d78', { move: [-0.06, 2.62, 1.0] }), rod(0.02, 0.025, 0.75, DARK, { move: [-0.26, 2.4, 1.0] }, 5)])], lights: [],
    };
  },
};
export const raisedShape = (kind: Kind, n: number): Shape => raised[kind]!(n);

/** An open forge under a tall chimney, with an anvil on a stump. */
const smithy = (): Shape => {
  const r = stream(180), front = 0.62;
  return {
    tall: 3, pieces: [box(2.7, 0.14, 1.9, SLATE, { move: [0, 0.07, 0] }), join([box(1.1, 1.0, 0.9, '#8a8f98', { move: [-0.72, 0.6, -0.35] }), ...Array.from({ length: 18 }, (_, i) => stone(r, [0.19, 0.12, 0.1], 8).translate(-1.18 + (i % 6) * 0.18, 0.28 + Math.floor(i / 6) * 0.27, 0.1)), box(1.2, 0.1, 1.0, '#a2a5a8', { move: [-0.72, 1.12, -0.35] })]), chimney(-0.72, 1.12, -0.55, 1.75, 0.5),
      join([[1.2, -0.8], [1.2, 0.8], [-1.25, 0.8]].map(([x, z]) => box(0.13, z < 0 ? 1.9 : 1.6, 0.13, DARK, { move: [x, z < 0 ? 0.95 : 0.8, z] }))), join([...Array.from({ length: 9 }, (_, i) => box(0.31, 0.06, 2.15, pick(['#5f7487', '#6c8296', '#54687b'], i), { turn: [0.19, 0, 0], move: [-1.24 + i * 0.31, 1.86, 0] })), box(2.7, 0.1, 0.1, DARK, { move: [0, 1.62, 0.82] })]),
      join([rod(0.2, 0.24, 0.42, '#8a5f38', { move: [0.42, 0.35, front - 0.1] }, 10), box(0.5, 0.12, 0.2, IRON, { move: [0.42, 0.72, front - 0.1] }), box(0.2, 0.14, 0.14, IRON, { move: [0.42, 0.6, front - 0.1] }), tinted(new THREE.ConeGeometry(0.09, 0.3, 8).rotateZ(Math.PI / 2), IRON, { move: [0.78, 0.72, front - 0.1] })]),
      join([box(0.9, 0.06, 0.1, OAK, { move: [0.7, 1.2, -0.82] }), ...[0.4, 0.62, 0.84, 1.02].map((x, i) => box(0.05, 0.42 - i * 0.05, 0.03, i % 2 ? '#c9ced6' : '#d6a24a', { move: [x, 0.98, -0.78] })), ...barrel(1.1, 0.35, '#4f93a8'), ring(0.24, 0.05, '#c98b4a', { move: [1.34, 0.95, 0.1], turn: [0, Math.PI / 2, 0] })])],
    glass: join([tinted(new THREE.BoxGeometry(0.62, 0.34, 0.06), '#ff9a4a', { move: [-0.72, 0.62, 0.13], foot: 0 }), tinted(new THREE.BoxGeometry(0.7, 0.05, 0.5), '#ff8a3a', { move: [-0.72, 1.19, -0.3], foot: 0 })]), lights: [[-0.6, 0.9, 0.9, 5]], smoke: [-0.72, 3.1, -0.55],
  };
};
/** The bell's own frame at each of its three sizes. at: where the bell hangs, and how big it is. */
export const BELLS: { at: number; size: number; shape: () => Shape }[] = [
  { at: 1.72, size: 0.62, shape: () => ({ tall: 2.4, lights: [[0, 1.4, 0.9, 5]], pieces: [join([-0.62, 0.62].map((x, i) => stone(stream(i + 200), [0.26, 0.16, 0.26]).translate(x, 0.05, 0))), join([-0.62, 0.62].map(x => rod(0.075, 0.1, 2.0, DARK, { move: [x, 1, 0] }))), join([box(1.6, 0.12, 0.14, OAK, { move: [0, 1.98, 0] }), ...[-1, 1].map(s => rod(0.035, 0.035, 0.5, OAK, { turn: [0, 0, s * 0.8], move: [s * 0.44, 1.82, 0] }, 6))]), join(roof(1.8, 0.5, 0.6, 2.4, ROOFS[2]))] }) },
  { at: 4.0, size: 1, shape: () => {
    const lean = 0.055, leg = (x: number, z: number, y0: number, y1: number) => { const at = (y: number) => 1.02 - y * lean * 1.9; const a = new THREE.Vector3(x * at(y0), y0, z * at(y0)), b = new THREE.Vector3(x * at(y1), y1, z * at(y1)), g = box(0.17, a.distanceTo(b), 0.17, DARK); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
    const legs = (y0: number, y1: number) => join([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => leg(x, z, y0, y1)));
    const brace = (y0: number, y1: number) => join([0, 1, 2, 3].flatMap(i => [-1, 1].map(s => { const w0 = 1.02 - y0 * lean * 1.9, w1 = 1.02 - y1 * lean * 1.9, a = new THREE.Vector3(-s * w0, y0, w0), b = new THREE.Vector3(s * w1, y1, w1), g = box(0.08, a.distanceTo(b), 0.05, OAK); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2 + 0.02).rotateY(i * Math.PI / 2); })));
    const deck = (y: number, w: number) => join([...Array.from({ length: 7 }, (_, i) => box(w / 7 - 0.01, 0.07, w, i % 2 ? PALE : OAK, { move: [-w / 2 + (i + 0.5) * w / 7, y, 0] })), ...[0, 1, 2, 3].map(i => box(w + 0.12, 0.12, 0.09, DARK, { move: [0, y - 0.05, w / 2] }).rotateY(i * Math.PI / 2))]);
    const cap = (y: number, w: number) => join([0, 1, 2, 3].flatMap(side => Array.from({ length: 5 }, (_, j) => { const t = j / 5, wide = w * (1 - t * 0.94); return box(wide, 0.05, 0.34, ROOFS[1][(j + side) % 4], { turn: [0.86, 0, 0], move: [0, y + t * 1.02, (w / 2) * (1 - t * 0.94) - 0.08] }).rotateY(side * Math.PI / 2); })));
    return { tall: 6, lights: [[0, 3.4, 1.4, 7], [0, 1.2, 1.6, 5]], pieces: [join([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z], i) => stone(stream(i + 210), [0.34, 0.2, 0.34]).translate(x * 1.02, 0.06, z * 1.02))), legs(0, 1.6), brace(0.25, 1.55), legs(1.6, 3), brace(1.65, 2.95), deck(3.02, 1.7), join([legs(3, 4.75), ...[0, 1, 2, 3].map(i => box(1.3, 0.05, 0.05, OAK, { move: [0, 3.42, 0.68] }).rotateY(i * Math.PI / 2)), box(1.1, 0.12, 0.12, OAK, { move: [0, 4.5, 0] })]), cap(4.78, 1.75), join([rod(0.03, 0.04, 0.6, IRON, { move: [0, 6.0, 0] }, 6), ball(0.1, BRASS, { move: [0, 6.32, 0] }), tinted(new THREE.ConeGeometry(0.1, 0.5, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.12), '#d2553c', { move: [0.28, 6.18, 0] })])] };
  } },
  { at: 6.5, size: 1.6, shape: () => {
    const tiers = 8, high = 0.66, wide = (i: number) => 2.12 - i * 0.055, r = stream(230);
    const course = (i: number) => { const w = wide(i), y = 0.2 + i * high; return join([box(w, high, w, i % 2 ? '#cfc4ad' : '#d8ceb8', { move: [0, y + high / 2, 0], foot: 0.1 }), ...[-1, 1].flatMap(x => [-1, 1].flatMap(z => [0, 1].map(k => box(k ? 0.42 : 0.26, high / 2 - 0.02, k ? 0.26 : 0.42, k ? '#aba18e' : '#b8ad98', { move: [x * (w / 2 - (k ? 0.17 : 0.09)), y + high * (k ? 0.75 : 0.25), z * (w / 2 - (k ? 0.09 : 0.17))] })))), ...Array.from({ length: 5 }, () => { const s = Math.floor(r.next() * 4); return box(r.between(0.2, 0.34), 0.13, 0.03, r.pick(['#bfb39b', '#e2d9c5', '#b1a68f']), { move: [r.between(-0.6, 0.6), y + r.between(0.12, 0.52), w / 2 + 0.004] }).rotateY(s * Math.PI / 2); })]); };
    const base = 0.2 + tiers * high, W = wide(tiers) + 0.22, arch = [0, 1, 2, 3].flatMap(i => [box(0.34, 1.5, 0.34, '#d8ceb8', { move: [-W / 2 + 0.2, base + 0.95, W / 2 - 0.2] }).rotateY(i * Math.PI / 2), ring(W / 2 - 0.36, 0.09, '#e2d9c5', { move: [0, base + 1.24, W / 2 - 0.2] }, Math.PI).rotateY(i * Math.PI / 2)]);
    const spire = (from: number, to: number) => join([0, 1, 2, 3].flatMap(side => Array.from({ length: to - from }, (_, k) => { const j = from + k, t = j / 9, w = (W + 0.34) * (1 - t * 0.96); return box(w, 0.06, 0.42, ['#3f5f8c', '#4b6d9c', '#38557f', '#5679a8'][(j + side) % 4], { turn: [1.06, 0, 0], move: [0, base + 1.98 + t * 2.5, w / 2 - 0.09] }).rotateY(side * Math.PI / 2); })));
    const lit = [2, 4].map(i => { const w = wide(i), y = 0.2 + i * high + 0.35; return { frame: [0, 1, 2, 3].flatMap(s => [box(0.44, 0.07, 0.08, '#aba18e', { move: [0, y - 0.32, w / 2 + 0.02] }), ring(0.2, 0.045, '#aba18e', { move: [0, y + 0.12, w / 2 + 0.01] }, Math.PI)].map(g => g.rotateY(s * Math.PI / 2))), pane: [0, 1, 2, 3].map(s => tinted(new THREE.PlaneGeometry(0.34, 0.56), '#ffffff', { move: [0, y, w / 2 + 0.012], foot: 0 }).rotateY(s * Math.PI / 2)) }; });
    return { tall: 10.5, lights: [[0, 6.4, 1.4, 9], [0, 1.4, 1.9, 6]], glass: join(lit.flatMap(l => l.pane)), pieces: [box(2.7, 0.2, 2.7, '#a59b88', { move: [0, 0.1, 0] }), ...Array.from({ length: tiers }, (_, i) => course(i)), join([...lit.flatMap(l => l.frame), box(0.62, 1.05, 0.08, '#7a4a2c', { move: [0, 0.72, 1.06] }), ring(0.34, 0.07, '#aba18e', { move: [0, 1.22, 1.06] }, Math.PI), ...[-0.36, 0.36].map(x => box(0.12, 1.05, 0.12, '#aba18e', { move: [x, 0.72, 1.06] }))]), box(W + 0.16, 0.16, W + 0.16, '#aba18e', { move: [0, base + 0.08, 0] }), join(arch), join([box(W + 0.2, 0.18, W + 0.2, '#aba18e', { move: [0, base + 1.78, 0] }), box(W - 0.4, 0.14, 0.14, DARK, { move: [0, base + 1.58, 0] })]), spire(0, 5), spire(5, 9), join([rod(0.04, 0.05, 0.7, BRASS, { move: [0, base + 4.6, 0] }, 8), ball(0.16, BRASS, { move: [0, base + 5.0, 0] }), tinted(new THREE.OctahedronGeometry(0.13), BRASS, { move: [0, base + 5.3, 0] })])] };
  } },
];
/** The bell itself, hung by its crown so it can swing. */
export const bellShape = () => {
  const profile = [[0.0, 0.0], [0.13, -0.02], [0.2, -0.1], [0.23, -0.28], [0.27, -0.46], [0.36, -0.6], [0.42, -0.68], [0.4, -0.71], [0.33, -0.68]].map(([x, y]) => new THREE.Vector2(x, y));
  return join([tinted(new THREE.LatheGeometry(profile, 28), BRASS, { foot: 0.1 }, 0.03), ring(0.4, 0.028, '#f2c661', { turn: [Math.PI / 2, 0, 0], move: [0, -0.64, 0] }), ring(0.07, 0.022, BRASS, { move: [0, 0.05, 0] }), rod(0.016, 0.02, 0.5, IRON, { move: [0, -0.45, 0] }, 6), ball(0.075, IRON, { move: [0, -0.72, 0] }, 1)]);
};

export const VARIETY: Partial<Record<Kind, number>> = { cottage: 4, garden: 4, woodlot: 2, yard: 2 };
export function shapeOf(kind: Kind, n: number, bell = 1): Shape {
  switch (kind) {
    case 'cottage': return cottage(n); case 'garden': return garden(n); case 'woodlot': return woodlot(n); case 'yard': return yard(n);
    case 'kitchen': return kitchen(n); case 'chime': return chime(); case 'lanterns': return lanterns(); case 'smithy': return smithy(); case 'tower': return BELLS[Math.min(2, bell)].shape();
  }
}

/** The store beside the bell. Its piles rise and fall with what is in it. */
export function storeShapes() {
  const r = stream(240), base = join([box(3.3, 0.12, 1.3, OAK, { move: [0, 0.06, 0] }), ...[-1.55, -0.52, 0.52, 1.55].flatMap(x => [rod(0.05, 0.06, 1.7, DARK, { move: [x, 0.85, -0.55] }, 7)]), box(3.3, 0.08, 0.08, OAK, { move: [0, 1.7, -0.55] }), ...Array.from({ length: 15 }, (_, i) => box(0.222, 0.035, 0.95, i % 2 ? '#f1e2c2' : '#d98a4a', { turn: [0.34, 0, 0], move: [-1.55 + i * 0.222, 1.56, -0.12] }))]);
  const wood = Array.from({ length: 12 }, (_, i) => { const row = i < 5 ? 0 : i < 9 ? 1 : 2, k = i - [0, 5, 9][row]; return join(log(-1.04, 0.22 + row * 0.17, -0.4 + k * 0.2 + row * 0.1, 0.9, 0.095, r.between(-0.03, 0.03))); });
  const stones = Array.from({ length: 12 }, (_, i) => { const row = Math.floor(i / 6), k = i % 6; return box(0.28, 0.18, 0.3, r.pick(['#b9b4a8', '#a8a69e', '#c9c2b2']), { turn: [0, r.between(-0.08, 0.08), 0], move: [-0.3 + (k % 3) * 0.31, 0.21 + row * 0.19, -0.2 + Math.floor(k / 3) * 0.36] }); });
  const food = Array.from({ length: 9 }, (_, i) => { const x = 0.78 + (i % 3) * 0.33, z = -0.35 + Math.floor(i / 3) * 0.36; return join([rod(0.16, 0.12, 0.18, '#c79a52', { move: [x, 0.21, z] }, 10), ...Array.from({ length: 5 }, (_, k) => ball(0.06, r.pick(['#e58a2e', '#d23b55', '#8e4fa0', '#7fa03c', '#e8cf94']), { move: [x + Math.cos(k * 1.3) * 0.07, 0.32, z + Math.sin(k * 1.3) * 0.07] }, 1))]); });
  return { base, wood, stone: stones, food };
}
/** Paving round the bell. */
export function greenShape() {
  const r = stream(250), parts: Piece[] = [];
  for (let k = 0; k < 7; k++) { const far = 0.5 + k * 0.4, n = Math.round(far * 13); for (let i = 0; i < n; i++) { const a = (i + (k % 2) * 0.5) / n * 6.283 + r.between(-0.03, 0.03); parts.push(tinted(new THREE.CylinderGeometry(0.18, 0.2, 0.09, 6), r.pick(['#a39d92', '#b3ab9c', '#958f86', '#bdb4a2']), { scale: [r.between(0.95, 1.12), 1, r.between(0.8, 0.95)], turn: [0, -a, 0], move: [Math.cos(a) * far, 0.015 + r.next() * 0.02, Math.sin(a) * far] }, 0.12)); } }
  return join(parts);
}
