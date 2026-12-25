// The houses where a town looks after itself: tavern, tailor, workshop, school, clinic, guild hall and training green.
import * as THREE from 'three';
import { flowers, roof } from '../../furrow3d/engine/buildings';
import { ball, box, join, ring, rod, stone, tinted } from '../../furrow3d/engine/craft';
import { stream } from '../../furrow3d/engine/noise';
import type { House } from '../rules/data';
import { BRASS, CREAM, DARK, GREEN, IRON, OAK, PALE, ROPE, SLATE, barrel, chimney, door, fence, house, windowAt, type Piece, type Shape } from './joinery';

const PLUM = ['#7d3a56', '#8c4563', '#6c314a', '#99506f'], TEAL = ['#3f7d78', '#4b8c86', '#356b67', '#5a9a93'], NIGHT = ['#3f5f8c', '#4b6d9c', '#365379', '#5a7cab'], MOSS = ['#5d8a5a', '#6b9966', '#507a4e', '#7aa874'], GOLD = ['#b98b48', '#a77a3c', '#c99a55', '#946a33'];
/** The two slopes over a house of this depth, its ridge sitting on the gables. */
const over = (w: number, d: number, pitch: number, top: number, hues: string[]) => join(roof(w + 0.34, (d / 2 + 0.3) / Math.cos(pitch), pitch, top + d / 2 * Math.tan(pitch) + 0.09, hues));
const disc = (r: number, hex: string, x: number, y: number, z: number, deep = 0.05) => rod(r, r, deep, hex, { turn: [Math.PI / 2, 0, 0], move: [x, y, z], foot: 0 }, 18);
/** A board hung from a bracket, with something on it. */
const sign = (x: number, y: number, z: number, hex: string, on: Piece[]) => [box(0.06, 0.06, 0.62, DARK, { move: [x, y + 0.36, z + 0.26] }), ...[0.1, 0.42].map(d => rod(0.01, 0.01, 0.14, IRON, { move: [x, y + 0.28, z + d] }, 4)), box(0.07, 0.44, 0.46, hex, { move: [x, y, z + 0.26] }), ...on.map(piece => piece.rotateY(Math.PI / 2).translate(x + 0.05, y, z + 0.26))];
const heart = (s: number, hex: string) => { const a = new THREE.Shape(); a.moveTo(0, -s); a.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.9, s * 1.1, 0, s * 0.45); a.bezierCurveTo(s * 0.9, s * 1.1, s * 1.5, -s * 0.1, 0, -s); return tinted(new THREE.ExtrudeGeometry(a, { depth: 0.05, bevelEnabled: false, curveSegments: 8 }), hex, { foot: 0.1 }); };
const flag = (x: number, y: number, z: number, hex: string, long = 0.6) => tinted(new THREE.ConeGeometry(0.15, long, 3), hex, { turn: [0, 0, -Math.PI / 2], scale: [1, 1, 0.16], move: [x + long / 2, y, z], foot: 0 });
const bench = (x: number, z: number, long = 0.8) => [box(long, 0.06, 0.2, PALE, { move: [x, 0.27, z] }), ...[-1, 1].map(s => box(0.07, 0.25, 0.18, OAK, { move: [x + s * (long / 2 - 0.08), 0.13, z] }))];

/** Two floors, the upper one leaning out over the door, and tables in front. */
const tavern = (): Shape => {
  const low = house(2.3, 1.0, 1.6, 0.1, '#cfa676', DARK, 0.16), up = house(2.55, 0.95, 1.86, 0.86, CREAM, DARK, low.top - 0.08), front = 0.8, high = 0.93, a = windowAt(0.66, 0.72, front, 0.38), upper = [-0.78, 0, 0.78].map(x => windowAt(x, up.top - 0.46, high, 0.3));
  const beams = [-0.4, 0.4].map(x => box(0.07, 0.8, 0.05, DARK, { turn: [0, 0, x > 0 ? 0.62 : -0.62], move: [x, up.top - 0.5, high - 0.01] }));
  return {
    tall: 3.9, pieces: [low.footing, low.walls, low.posts, join([door(-0.55, front, '#8a3b4c'), ...a.frame]), join([up.walls, up.posts, ...beams, ...upper.flatMap(w => w.frame)]), over(2.55, 1.86, 0.86, up.top, PLUM), chimney(0.8, up.top + 0.1, -0.35, 1.05, 0.34),
      join([...sign(-1.22, 1.62, 0.9, '#7b4d2c', [rod(0.1, 0.11, 0.2, BRASS, {}, 10), ring(0.07, 0.02, BRASS, { move: [0.13, 0, 0] }), ball(0.1, '#fff6e2', { move: [0, 0.12, 0], scale: [1, 0.6, 1] }, 1)]), ...barrel(1.38, 0.62), ...barrel(1.42, 0.24), ...barrel(1.4, 0.98, '#7b4d2c'),
        rod(0.4, 0.4, 0.06, PALE, { move: [0.5, 0.5, 1.5], foot: 0 }, 14), rod(0.06, 0.1, 0.5, DARK, { move: [0.5, 0.24, 1.5] }, 8), ...[[-0.08, 1.5], [1.08, 1.5]].map(([x, z]) => rod(0.14, 0.12, 0.28, OAK, { move: [x, 0.14, z] }, 9)), ...[[0.38, 1.42], [0.62, 1.58]].map(([x, z]) => rod(0.05, 0.05, 0.13, BRASS, { move: [x, 0.59, z] }, 8))])],
    glass: join([a.pane, ...upper.map(w => w.pane)]), lights: [[0.3, 0.9, 1.7, 5.2], [0, 1.9, 1.5, 3]], smoke: [0.8, up.top + 1.5, -0.35],
  };
};
/** A striped awning, a great spool on the roof, and the washing out to dry. */
const tailor = (): Shape => {
  const { footing, walls, posts, top } = house(1.8, 1.15, 1.5, 0.78, '#e8d6c6', '#6b4a30'), front = 0.75, a = windowAt(0.42, 0.78, front, 0.46), line = 1.32, hung: [number, string, number][] = [[-0.72, '#d8565a', 0.34], [-0.3, '#f0c04a', 0.28], [0.1, '#4f8fc0', 0.38], [0.52, '#8a62b8', 0.3]];
  const g = (piece: Piece) => piece.translate(-0.2, 0, 1.55);
  return {
    tall: 3, pieces: [footing, walls, posts, join([door(-0.5, front, '#c4692e'), ...a.frame]), over(1.8, 1.5, 0.78, top, TEAL),
      join([rod(0.24, 0.24, 0.06, PALE, { turn: [0, 0, Math.PI / 2], move: [-0.27, 0, 0] }, 14), rod(0.24, 0.24, 0.06, PALE, { turn: [0, 0, Math.PI / 2], move: [0.27, 0, 0] }, 14), rod(0.19, 0.19, 0.48, '#d8565a', { turn: [0, 0, Math.PI / 2], foot: 0 }, 14)]).translate(0, top + 1.02, 0),
      join(Array.from({ length: 6 }, (_, i) => box(0.19, 0.03, 0.5, i % 2 ? '#fff3e0' : '#3f7d78', { turn: [0.45, 0, 0], move: [-0.05 + i * 0.19, 1.26, front + 0.22] }))),
      join([...[-1.05, 0.95].map(x => g(rod(0.035, 0.045, 1.45, OAK, { move: [x, 0.72, 0] }, 6))), g(rod(0.01, 0.01, 2, ROPE, { turn: [0, 0, Math.PI / 2], move: [-0.05, line, 0] }, 4)), ...hung.flatMap(([x, hex, h]) => [g(box(0.28, h, 0.03, hex, { move: [x, line - h / 2 - 0.02, 0], foot: 0.08 })), ...[-1, 1].map(s => g(box(0.1, 0.12, 0.028, hex, { turn: [0, 0, s * 0.5], move: [x + s * 0.17, line - 0.09, 0], foot: 0 })))]), rod(0.2, 0.15, 0.2, '#c79a52', { move: [1.2, 0.1, 1.2] }, 12), ball(0.11, '#8a62b8', { move: [1.16, 0.24, 1.2] }, 1), ball(0.1, '#f0c04a', { move: [1.28, 0.23, 1.26] }, 1)])],
    glass: join([a.pane]), lights: [[0.3, 0.9, 1.5, 3.8]],
  };
};
/** An open shed under a sawtooth roof, with the great wheel that drives the lathe. */
const workshop = (): Shape => {
  const teeth = 12, wheel = join([ring(0.52, 0.07, OAK, {}), disc(0.12, IRON, 0, 0, 0, 0.16), ...Array.from({ length: 4 }, (_, i) => box(1.0, 0.07, 0.06, OAK, { turn: [0, 0, i * Math.PI / 4] })), ...Array.from({ length: teeth }, (_, i) => { const a = i / teeth * 6.283; return box(0.13, 0.12, 0.11, DARK, { turn: [0, 0, a], move: [Math.cos(a) * 0.63, Math.sin(a) * 0.63, 0] }); })]);
  const saw = (z: number) => [box(2.5, 0.07, 0.86, GOLD[1], { turn: [0.5, 0, 0], move: [0, 1.88, z] }), box(2.5, 0.05, 0.05, DARK, { move: [0, 1.66, z + 0.37] })], pane = (z: number) => tinted(new THREE.PlaneGeometry(2.3, 0.38), '#ffffff', { move: [0, 1.88, z - 0.36], foot: 0 });
  return {
    tall: 2.6, pieces: [box(2.6, 0.12, 1.9, SLATE, { move: [0, 0.06, 0] }), join([-1.18, 0, 1.18].flatMap(x => [-0.84, 0.84].map(z => box(0.13, 1.6, 0.13, DARK, { move: [x, 0.8, z] })))), join([box(2.36, 1.42, 0.08, '#b98b5c', { move: [0, 0.8, -0.84] }), box(0.08, 1.42, 1.6, '#b98b5c', { move: [-1.18, 0.8, 0] }), ...Array.from({ length: 7 }, (_, i) => box(0.03, 1.4, 0.03, DARK, { move: [-1.02 + i * 0.34, 0.8, -0.79] }))]),
      join([...saw(-0.44), ...saw(0.42), box(2.5, 0.09, 0.1, DARK, { move: [0, 1.6, 0.86] })]), wheel.translate(1.36, 0.82, 0.25).rotateY(0),
      join([box(1.3, 0.08, 0.48, PALE, { move: [-0.35, 0.68, 0.4] }), ...[-0.92, 0.2].map(x => box(0.09, 0.6, 0.4, OAK, { move: [x, 0.36, 0.4] })), box(0.4, 0.06, 0.09, IRON, { move: [-0.6, 0.75, 0.42] }), rod(0.05, 0.05, 0.3, '#d9b27c', { turn: [0, 0, 1.57], move: [-0.1, 0.77, 0.36] }, 7), ...[-0.7, -0.4, -0.1, 0.2].map((x, i) => box(0.05, 0.36 - i * 0.04, 0.03, i % 2 ? IRON : '#c9ced6', { move: [x, 1.2, -0.77] }))]),
      join([...Array.from({ length: 6 }, (_, i) => box(1.3, 0.06, 0.15, i % 2 ? PALE : '#d9b27c', { move: [0.25, 0.05 + Math.floor(i / 3) * 0.07, 1.22 + (i % 3) * 0.17] })), ...barrel(-1.3, 1.15, '#4f93a8')])],
    glass: join([pane(-0.44), pane(0.42)]), lights: [[-0.2, 1.1, 0.8, 4.2]],
  };
};
/** White boards, a blue roof and a little belfry of its own. */
const school = (): Shape => {
  const { footing, walls, posts, top } = house(2.2, 1.15, 1.6, 0.8, '#f3ecdc', '#8794a8'), front = 0.8, w = [-0.74, 0.74].map(x => windowAt(x, 0.82, front, 0.4)), ridge = top + 0.8 * Math.tan(0.8);
  return {
    tall: 3.7, pieces: [footing, walls, posts, join([door(0, front, '#4a5fa0'), ...w.flatMap(x => x.frame), box(0.86, 0.06, 0.4, NIGHT[0], { turn: [0.3, 0, 0], move: [0, 1.18, front + 0.16] })]), over(2.2, 1.6, 0.8, top, NIGHT),
      join([box(0.62, 0.5, 0.62, '#f3ecdc', { move: [0, ridge + 0.12, 0] }), ...[-1, 1].flatMap(x => [-1, 1].map(z => box(0.08, 0.46, 0.08, '#8794a8', { move: [x * 0.25, ridge + 0.58, z * 0.25] }))), tinted(new THREE.ConeGeometry(0.54, 0.62, 4).rotateY(Math.PI / 4), NIGHT[1], { move: [0, ridge + 1.1, 0] }), ball(0.06, BRASS, { move: [0, ridge + 1.46, 0] }, 1), tinted(new THREE.ConeGeometry(0.13, 0.2, 10), BRASS, { move: [0, ridge + 0.6, 0] })]),
      join([box(0.86, 0.58, 0.05, '#2f4a42', { turn: [-0.16, 0, 0], move: [1.0, 0.62, 1.35] }), box(0.94, 0.05, 0.07, OAK, { turn: [-0.16, 0, 0], move: [1.0, 0.92, 1.3] }), box(0.94, 0.05, 0.07, OAK, { turn: [-0.16, 0, 0], move: [1.0, 0.33, 1.4] }), ...[0.6, 1.4].map(x => rod(0.03, 0.03, 0.95, OAK, { turn: [-0.16, 0, 0], move: [x, 0.46, 1.36] }, 5)), ...[[0.8, 0.7, 0.3], [0.95, 0.58, 0.42]].map(([x, y, l]) => box(l, 0.03, 0.02, '#eef3ea', { move: [x + 0.05, y, 1.36 + (0.62 - y) * 0.16 + 0.02], foot: 0 })), ...bench(-0.9, 1.5, 0.9), ball(0.09, '#d8565a', { move: [-1.1, 0.36, 1.5] }, 1), ...flowers([[-1.25, 0.08, 0.95], [-1.05, 0.06, 1.05]], 0.06)])],
    glass: join(w.map(x => x.pane)), lights: [[0, 0.9, 1.7, 4]],
  };
};
/** Pale walls, a heart over the door, and rows of herbs. */
const clinic = (): Shape => {
  const { footing, walls, posts, top } = house(2.2, 1.15, 1.5, 0.7, '#eef2e4', '#7f9a7a'), front = 0.75, w = [-0.72, 0.74].map(x => windowAt(x, 0.8, front, 0.36)), porch = 1.3, r = stream(640), herb = ['#7fa85a', '#9ab86a', '#b59ad0', '#8fc0a0'];
  return {
    tall: 2.7, pieces: [footing, walls, posts, join([door(0, front, '#6b9966'), ...w.flatMap(x => x.frame)]), over(2.2, 1.5, 0.7, top, MOSS),
      join([...[-0.45, 0.45].map(x => rod(0.05, 0.05, 1.18, '#f3ecdc', { move: [x, 0.59, porch] }, 8)), ...[-1, 1].map(s => box(0.68, 0.06, 0.72, MOSS[1], { turn: [0, 0, -s * 0.62], move: [s * 0.27, 1.38, porch - 0.24] })), disc(0.2, '#fffaf0', 0, 1.36, porch + 0.1), heart(0.12, '#d8565a').translate(0, 1.36, porch + 0.13)]),
      join([-1.05, 1.05].flatMap(x => [box(0.7, 0.2, 0.36, OAK, { move: [x, 0.1, 1.22] }), ...Array.from({ length: 9 }, (_, i) => ball(r.between(0.07, 0.11), herb[i % 4], { move: [x - 0.24 + (i % 3) * 0.24, 0.25 + r.between(0, 0.06), 1.12 + Math.floor(i / 3) * 0.1] }, 1))])),
      join([box(0.4, 0.1, 0.9, '#fffaf0', { move: [1.42, 0.36, -0.1] }), ...[-0.42, 0.26].map(z => box(0.4, 0.3, 0.06, OAK, { move: [1.42, 0.16, z] })), box(0.36, 0.09, 0.22, '#8fb8d0', { move: [1.42, 0.44, -0.38] }), ...barrel(-1.38, 0.2, '#5a9a93')])],
    glass: join(w.map(x => x.pane)), lights: [[0, 1, 1.9, 4.2]],
  };
};
/** A great roof that comes nearly to the ground, banners, and the map everyone gathers at. */
const guild = (): Shape => {
  const pitch = 1.02, w = 2.5, d = 1.9, { footing, walls, posts, top } = house(w, 0.72, d, pitch, '#a87848', DARK, 0.18), front = d / 2, gable = house(1.0, 1.35, 0.7, 0.1, '#c79a62', DARK, 0.18), a = [-0.95, 0.95].map(x => windowAt(x, 0.6, front, 0.26)), ridge = top + d / 2 * Math.tan(pitch);
  return {
    tall: 4, pieces: [footing, walls, posts, over(w, d, pitch, top, GOLD),
      join([gable.walls.translate(0, 0, 0.82), gable.posts.translate(0, 0, 0.82), door(0, 1.18, '#8a3b2c', 0.18), ...a.flatMap(x => x.frame), ...[-1, 1].map(s => box(0.86, 0.07, 1.0, GOLD[2], { turn: [0, 0, -s * 0.72], move: [s * 0.3, 1.82, 0.86] }))]),
      join([-1, 1].flatMap(s => [box(0.09, 0.8, 0.09, DARK, { turn: [0, 0, s * 0.5], move: [s * (w / 2 + 0.12), ridge + 0.3, s * 0.02] }), rod(0.03, 0.035, 2.1, OAK, { move: [s * 1.35, 1.05, 1.35] }, 6), box(0.4, 0.8, 0.03, s > 0 ? '#3f5f8c' : '#b5452f', { move: [s * 1.35, 1.55, 1.38], foot: 0.05 }), tinted(new THREE.ConeGeometry(0.2, 0.2, 3), s > 0 ? '#3f5f8c' : '#b5452f', { turn: [0, 0, Math.PI], scale: [1, 1, 0.1], move: [s * 1.35, 1.06, 1.38], foot: 0 }), disc(0.1, BRASS, s * 1.35, 1.62, 1.4, 0.03), ball(0.05, BRASS, { move: [s * 1.35, 2.12, 1.35] }, 1)])),
      join([box(0.9, 0.62, 0.05, '#ecd9ae', { turn: [-0.2, 0, 0], move: [0.55, 0.62, 1.72] }), ...[0.18, 0.92].map(x => rod(0.035, 0.035, 0.95, OAK, { turn: [-0.2, 0, 0], move: [x, 0.44, 1.7] }, 5)), box(0.28, 0.02, 0.02, '#b5452f', { turn: [0, 0, 0.5], move: [0.45, 0.66, 1.76], foot: 0 }), box(0.22, 0.02, 0.02, '#4f7d3a', { turn: [0, 0, -0.3], move: [0.7, 0.56, 1.78], foot: 0 }), disc(0.04, '#b5452f', 0.82, 0.72, 1.75, 0.03), ...barrel(-0.75, 1.5)])],
    glass: join(a.map(x => x.pane)), lights: [[0, 1.2, 2, 5]],
  };
};
/** A ring of turf with straw figures, a target and a rack of practice blades. */
const drill = (): Shape => {
  const straw = '#dfbd6c', figure = (x: number, z: number, hex: string) => [rod(0.045, 0.055, 1.2, DARK, { move: [x, 0.6, z] }, 6), rod(0.035, 0.035, 0.8, DARK, { turn: [0, 0, Math.PI / 2], move: [x, 0.86, z] }, 6), rod(0.19, 0.15, 0.52, straw, { move: [x, 0.76, z] }, 9), rod(0.2, 0.2, 0.07, hex, { move: [x, 0.74, z] }, 9), ball(0.15, straw, { move: [x, 1.18, z] }, 1), ...[-1, 1].map(s => rod(0.075, 0.06, 0.24, straw, { turn: [0, 0, Math.PI / 2], move: [x + s * 0.32, 0.86, z] }, 7))];
  return {
    tall: 2.2, pieces: [rod(1.5, 1.56, 0.07, '#b99a66', { move: [0, 0.035, 0], foot: 0 }, 26), join(fence([[-1.5, 0.7], [-1.5, -1.2], [1.5, -1.2], [1.5, 0.7]])), join([...figure(-0.72, -0.35, '#b5452f'), ...figure(0.1, -0.72, '#3f5f8c')]),
      join([...[-1, 1].map(s => rod(0.035, 0.035, 1.2, OAK, { turn: [-0.2, 0, s * 0.24], move: [0.98 + s * 0.2, 0.55, -0.38] }, 6)), ...[[0.4, '#f3ead2'], [0.29, '#c4453a'], [0.18, '#f3ead2'], [0.08, '#c4453a']].map(([r, hex], i) => rod(r as number, r as number, 0.07, hex as string, { turn: [Math.PI / 2 - 0.2, 0, 0], move: [0.98, 0.84, -0.28 + i * 0.022], foot: 0 }, 18))]),
      join([box(1.1, 0.07, 0.09, OAK, { move: [0.35, 0.62, 1.05] }), ...[-0.15, 0.85].map(x => box(0.08, 0.68, 0.09, OAK, { move: [x, 0.33, 1.05] })), ...[0, 0.22, 0.44, 0.66].flatMap((x, i) => [box(0.055, 0.62, 0.025, i % 2 ? '#c9ced6' : '#d6b98a', { turn: [-0.22, 0, 0], move: [x, 0.5, 1.14] }), box(0.17, 0.045, 0.045, BRASS, { turn: [-0.22, 0, 0], move: [x, 0.68, 1.1] })]), disc(0.23, '#3f5f8c', -0.6, 0.27, 1.12, 0.06), disc(0.07, BRASS, -0.6, 0.27, 1.16, 0.05)]),
      join([rod(0.035, 0.045, 2.2, OAK, { move: [-1.3, 1.1, 0.95] }, 6), flag(-1.28, 1.98, 0.95, '#c4453a', 0.7), ball(0.055, BRASS, { move: [-1.3, 2.24, 0.95] }, 1), ...Array.from({ length: 7 }, (_, i) => stone(stream(660 + i), [0.1, 0.06, 0.09], 7).translate(Math.sin(i * 0.9) * 1.55, 0.03, Math.cos(i * 0.9) * 1.55)), tinted(new THREE.ConeGeometry(0.05, 0.14, 4), GREEN, { move: [1.25, 0.06, 1.15] })])],
    lights: [],
  };
};
const HOUSES: Record<House, () => Shape> = { tavern, tailor, workshop, school, clinic, guild, drill };
export const houseShape = (kind: House): Shape => HOUSES[kind]();
