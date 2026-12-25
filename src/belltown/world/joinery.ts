// Belltown's joinery: walls, doors, windows and the small things that stand beside them, shared by every building.
import * as THREE from 'three';
import { ball, box, join, ring, rod, tinted } from '../../furrow3d/engine/craft';

export const OAK = '#9a6a3c', DARK = '#5f3d24', PALE = '#c79a62', SLATE = '#7d8794', CREAM = '#efe1c2', BRASS = '#e6ad3e', GREEN = '#5f8a3a', ROPE = '#d9c08c', IRON = '#565b66', SOIL = '#5a3b28';
export type Piece = THREE.BufferGeometry;
export type V3 = [number, number, number];
export interface Shape { pieces: Piece[]; /** Lit from inside after dark. */ glass?: Piece; lights: [x: number, y: number, z: number, reach: number][]; smoke?: V3; /** Grows and is picked. */ crops?: Piece; tall: number }

export const ROOFS = [['#b5533a', '#c4623f', '#a34a34', '#cd7048'], ['#5f7487', '#6c8296', '#54687b', '#7a8ea0'], ['#a77a3c', '#b98b48', '#946a33', '#c99a55'], ['#5d7d56', '#6c8d62', '#50704b', '#7b9b70']];
export const DOORS = ['#3f7d78', '#c4692e', '#b5452f', '#4a5fa0'];
export const pick = <T,>(list: T[], n: number) => list[((n % list.length) + list.length) % list.length];
/** Walls under a roof whose ridge runs east to west: panels, corner posts, and boarded gables. */
export const house = (w: number, h: number, d: number, pitch: number, wall: string, post: string, foot = 0.16) => {
  const boards = 6, y = foot + h;
  return {
    footing: box(w + 0.16, foot, d + 0.16, SLATE, { move: [0, foot / 2, 0] }),
    walls: join([box(w - 0.08, h, d - 0.08, wall, { move: [0, foot + h / 2, 0], foot: 0.16 }), ...[-1, 1].flatMap(side => Array.from({ length: boards }, (_, i) => { const z = (i + 0.5) / boards * d - d / 2, up = (d / 2 - Math.abs(z)) * Math.tan(pitch); return box(0.07, up, d / boards - 0.01, i % 2 ? wall : PALE, { move: [side * (w / 2 - 0.06), y + up / 2, z] }); }))]),
    posts: join([...[-1, 1].flatMap(x => [-1, 1].map(z => box(0.12, h, 0.12, post, { move: [x * (w / 2 - 0.04), foot + h / 2, z * (d / 2 - 0.04)] }))), box(w, 0.11, 0.1, post, { move: [0, y - 0.04, d / 2 - 0.02] }), box(w, 0.11, 0.1, post, { move: [0, y - 0.04, -d / 2 + 0.02] }), box(0.1, 0.11, d, post, { move: [-w / 2 + 0.02, y - 0.04, 0] }), box(0.1, 0.11, d, post, { move: [w / 2 - 0.02, y - 0.04, 0] })]),
    top: y,
  };
};
export const door = (x: number, z: number, hex: string, foot = 0.16) => join([box(0.5, 0.84, 0.06, hex, { move: [x, foot + 0.42, z] }), box(0.07, 0.92, 0.09, DARK, { move: [x - 0.28, foot + 0.44, z] }), box(0.07, 0.92, 0.09, DARK, { move: [x + 0.28, foot + 0.44, z] }), box(0.66, 0.08, 0.11, DARK, { move: [x, foot + 0.9, z] }), ball(0.035, BRASS, { move: [x + 0.16, foot + 0.42, z + 0.05] }, 1), box(0.6, 0.08, 0.3, '#8f97a3', { move: [x, 0.05, z + 0.2] })]);
export const windowAt = (x: number, y: number, z: number, s = 0.34) => ({
  frame: [box(s + 0.1, 0.06, 0.08, DARK, { move: [x, y + s / 2 + 0.02, z] }), box(s + 0.1, 0.06, 0.08, DARK, { move: [x, y - s / 2 - 0.02, z] }), box(0.06, s, 0.08, DARK, { move: [x - s / 2 - 0.02, y, z] }), box(0.06, s, 0.08, DARK, { move: [x + s / 2 + 0.02, y, z] }), box(0.03, s, 0.05, DARK, { move: [x, y, z] }), box(s, 0.03, 0.05, DARK, { move: [x, y, z] })],
  pane: tinted(new THREE.PlaneGeometry(s, s), '#ffffff', { move: [x, y, z + 0.005], foot: 0 }),
});
export const chimney = (x: number, y: number, z: number, h: number, wide = 0.3) => join([box(wide, h, wide, '#8a8f98', { move: [x, y + h / 2, z] }), box(wide + 0.1, 0.08, wide + 0.1, '#a2a5a8', { move: [x, y + h, z] }), rod(0.07, 0.085, 0.14, '#b9654a', { move: [x, y + h + 0.1, z] }, 7)]);
export const barrel = (x: number, z: number, hex = OAK) => [rod(0.13, 0.13, 0.36, hex, { move: [x, 0.18, z] }, 10), ring(0.135, 0.014, IRON, { turn: [Math.PI / 2, 0, 0], move: [x, 0.27, z] }), ring(0.135, 0.014, IRON, { turn: [Math.PI / 2, 0, 0], move: [x, 0.1, z] })];
export const log = (x: number, y: number, z: number, long: number, thick = 0.1, turn = 0) => [rod(thick, thick, long, '#7d5230', { turn: [0, 0, Math.PI / 2], move: [0, 0, 0] }, 8).rotateY(turn).translate(x, y, z), ...[-1, 1].map(s => rod(thick * 0.86, thick * 0.86, 0.012, '#dcb27a', { turn: [0, 0, Math.PI / 2], move: [s * (long / 2 + 0.003), 0, 0], foot: 0 }, 8).rotateY(turn).translate(x, y, z))];
export const fence = (points: [number, number][]) => points.slice(1).flatMap(([x, z], i) => {
  const [px, pz] = points[i], long = Math.hypot(x - px, z - pz), n = Math.max(1, Math.round(long / 0.62)), turn = -Math.atan2(z - pz, x - px);
  return [...Array.from({ length: n + 1 }, (_, k) => box(0.08, 0.44, 0.08, PALE, { move: [px + (x - px) * k / n, 0.2, pz + (z - pz) * k / n] })), ...[0.18, 0.34].map(y => box(long, 0.05, 0.04, PALE, { turn: [0, turn, 0], move: [(x + px) / 2, y, (z + pz) / 2] }))];
});
