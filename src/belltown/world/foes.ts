// What lives beyond the town, shaped like everything else here. Each stands on y = 0 and looks along +z.
import * as THREE from 'three';
import { ball, box, join, ring, rod, stone, tinted } from '../../furrow3d/engine/craft';
import { stream } from '../../furrow3d/engine/noise';
import { paint } from '../../furrow3d/engine/shared';
import type { FoeKind } from '../rules/wilds';

type V3 = [number, number, number];
type Piece = THREE.BufferGeometry;
/** body: what squashes and leans. glow: lit from inside. arms: raised before a blow, each turning about its own shoulder. floats: how high it hangs in the air. */
export interface FoeShape { body: Piece; glow?: Piece; hue: string; arms?: { shape: Piece; at: V3 }[]; tall: number; wide: number; floats?: number; bits: string[] }

const dome = (r: number, hex: string, y: number, squash: number, foot = 0.35) => tinted(new THREE.SphereGeometry(r, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hex, { scale: [1, squash, 1], move: [0, y, 0], foot }, 0.05);
const eyes = (y: number, z: number, gap: number, r: number, hex = '#1d1626') => [-1, 1].flatMap(s => [ball(r, '#fff8ec', { scale: [0.86, 1.12, 0.5], move: [s * gap, y, z] }, 2), ball(r * 0.62, hex, { scale: [0.9, 1.15, 0.5], move: [s * gap * 0.94, y - r * 0.06, z + r * 0.36] }, 2), ball(r * 0.2, '#ffffff', { move: [s * gap * 0.94 + r * 0.2, y + r * 0.3, z + r * 0.66] }, 1)]);
const brow = (y: number, z: number, gap: number, r: number, hex: string) => [-1, 1].map(s => box(r * 1.7, r * 0.5, r * 0.5, hex, { turn: [0, 0, s * 0.42], move: [s * gap, y + r * 1.05, z + r * 0.2] }));
const star = (x: number, y: number, z: number, r: number, hex: string) => ball(r, hex, { move: [x, y, z] }, 1);
/** A tube through a few points, for roots and arms. */
const root = (points: V3[], thick: number, thin: number, hex: string, sides = 7) => {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), n = points.length * 5, g = new THREE.TubeGeometry(curve, n, 1, sides), at = g.attributes.position, mid = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { curve.getPointAt(i / n, mid); const r = thick + (thin - thick) * (i / n) ** 0.8; for (let k = 0; k <= sides; k++) { const j = i * (sides + 1) + k; v.fromBufferAttribute(at, j).sub(mid).setLength(r).add(mid); at.setXYZ(j, v.x, v.y, v.z); } }
  g.computeVertexNormals();
  return tinted(g, hex, { foot: 0.25 }, 0.14);
};
export { root };

const slime = (r: number, hex: string, crowned = false): Piece => join([
  dome(r, hex, r * 0.52, 0.9), tinted(new THREE.SphereGeometry(r * 1.12, 26, 8, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.2), hex, { scale: [1, 0.62, 1], move: [0, r * 0.12, 0], foot: 0.3 }, 0.05),
  ball(r * 0.15, '#f3e8ff', { scale: [1.5, 0.8, 0.5], turn: [0, 0, 0.5], move: [-r * 0.42, r * 1.12, r * 0.5] }, 1), ...eyes(r * 0.72, r * 0.86, r * 0.3, r * 0.17), box(r * 0.26, r * 0.045, r * 0.05, '#2a1838', { move: [0, r * 0.47, r * 0.98] }),
  ...(crowned ? [rod(r * 0.34, r * 0.3, r * 0.16, '#f2bd3f', { move: [0, r * 1.45, 0], foot: 0.1 }, 12), ...Array.from({ length: 6 }, (_, i) => tinted(new THREE.ConeGeometry(r * 0.09, r * 0.24, 5), '#ffd465', { move: [Math.sin(i * 1.047) * r * 0.3, r * 1.6, Math.cos(i * 1.047) * r * 0.3], foot: 0 })), ...Array.from({ length: 6 }, (_, i) => ball(r * 0.05, ['#e2495f', '#5fc8ff'][i % 2], { move: [Math.sin(i * 1.047 + 0.52) * r * 0.33, r * 1.46, Math.cos(i * 1.047 + 0.52) * r * 0.33] }, 1)), ...brow(r * 0.72, r * 0.9, r * 0.3, r * 0.17, '#4a2a78')] : []),
]);
const mushroom = (k: number, cap: string, spots: string, old = false): Piece => {
  const r = stream(old ? 9 : 4), hat = 0.52 * k, y = 0.62 * k;
  return join([
    rod(0.2 * k, 0.29 * k, 0.6 * k, '#f0dfc0', { move: [0, 0.32 * k, 0], foot: 0.3 }, 14), ...[-1, 1].map(s => ball(0.11 * k, '#c79a6a', { scale: [1, 0.7, 1.4], move: [s * 0.14 * k, 0.07 * k, 0.1 * k] }, 1)),
    tinted(new THREE.SphereGeometry(hat, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), cap, { scale: [1, 0.78, 1], move: [0, y, 0], foot: 0.25 }, 0.07), rod(hat * 0.98, hat * 0.62, 0.07 * k, '#e8cfa8', { move: [0, y - 0.03 * k, 0], foot: 0.4 }, 22),
    ...Array.from({ length: old ? 13 : 7 }, (_, i) => { const a = i * 2.4, up = 0.28 + ((i * 0.37) % 0.62), flat = Math.sqrt(1 - up * up); return ball(r.between(0.05, 0.1) * k, spots, { scale: [1, 1, 0.5], turn: [-Math.asin(up), a, 0], move: [Math.sin(a) * flat * hat * 0.98, y + up * hat * 0.78, Math.cos(a) * flat * hat * 0.98] }, 1); }),
    ...eyes(0.44 * k, 0.21 * k, 0.095 * k, 0.062 * k), ...brow(0.44 * k, 0.23 * k, 0.095 * k, 0.062 * k, old ? '#fff3dc' : '#8a5a3a'),
    // The old one has let his beard grow, and other things grow on him.
    ...(old ? [...Array.from({ length: 11 }, (_, i) => root([[(i - 5) * 0.042 * k, 0.34 * k, 0.23 * k], [(i - 5) * 0.05 * k, 0.2 * k, 0.32 * k], [(i - 5) * 0.034 * k, (0.02 + Math.abs(i - 5) * 0.022) * k, 0.33 * k]], 0.032 * k, 0.006 * k, i % 2 ? '#dfe8d2' : '#c3d2b4', 5)), ...[[0.36, 0.86, 0.12], [-0.3, 0.95, -0.1], [0.12, 1.06, -0.16]].flatMap(([x, h, z]) => [rod(0.03 * k, 0.04 * k, 0.16 * k, '#f0dfc0', { move: [x * k, (h + 0.02) * k, z * k] }, 7), tinted(new THREE.SphereGeometry(0.1 * k, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#6fd8c4', { move: [x * k, (h + 0.09) * k, z * k], foot: 0.1 })])] : []),
  ]);
};
const flameBody = (r: number, pale: string, deep: string): Piece => join([ball(r, pale, { foot: 0 }, 3), ...[[0, 0.95, -0.1, 0.62], [0.34, 0.75, -0.16, 0.42], [-0.36, 0.7, -0.1, 0.38], [0.06, 1.42, -0.2, 0.3]].map(([x, y, z, s]) => tinted(new THREE.ConeGeometry(r * s, r * s * 2.6, 9), deep, { turn: [-0.15, 0, -x * 0.7], move: [x * r, y * r, z * r], foot: 0 }))]);
const boulders = (seed: number, tones: string[], parts: [V3, V3][]) => { const r = stream(seed); return parts.map(([size, move]) => stone(r, size, 12, tones).rotateY(r.next() * 6).translate(...move)); };
const GREY = ['#8b93a0', '#a3a39e', '#7d8794', '#b0a897'], DEEP = ['#8791a3', '#9da2aa', '#78839a', '#b0a898'];
const golem = (k: number, tones: string[], warden = false): FoeShape => {
  const fist = (seed: number): Piece => join(boulders(seed, tones, [[[0.17 * k, 0.2 * k, 0.17 * k], [0, -0.12 * k, 0.02 * k]], [[0.15 * k, 0.2 * k, 0.15 * k], [0, -0.42 * k, 0.08 * k]], [[0.24 * k, 0.21 * k, 0.24 * k], [0, -0.7 * k, 0.16 * k]]]));
  return {
    body: join([...boulders(warden ? 71 : 61, tones, [[[0.24 * k, 0.24 * k, 0.28 * k], [-0.24 * k, 0.2 * k, 0.05 * k]], [[0.24 * k, 0.24 * k, 0.28 * k], [0.24 * k, 0.2 * k, 0.05 * k]], [[0.52 * k, 0.46 * k, 0.4 * k], [0, 0.72 * k, 0]], [[0.3 * k, 0.25 * k, 0.28 * k], [0, 1.24 * k, 0.1 * k]], [[0.2 * k, 0.17 * k, 0.2 * k], [-0.5 * k, 1.02 * k, 0]], [[0.2 * k, 0.17 * k, 0.2 * k], [0.5 * k, 1.02 * k, 0]]]),
      ...[[-0.3, 1.18, 0.05, 0.13], [0.1, 1.46, 0, 0.12], [0.4, 1.14, 0.02, 0.1]].map(([x, y, z, s]) => ball(s * k, '#6f9a3f', { scale: [1.5, 0.5, 1.2], move: [x * k, y * k, z * k] }, 1)),
      ...(warden ? [...[-1, 1].flatMap(s => [0, 1, 2].map(i => tinted(new THREE.ConeGeometry(0.06 * k, 0.3 * k, 5), '#e6ad3e', { turn: [0, 0, -s * (0.5 + i * 0.28)], move: [s * (0.24 + i * 0.13) * k, (1.44 - i * 0.05) * k, 0], foot: 0.2 }))), ring(0.2 * k, 0.035 * k, '#e6ad3e', { move: [0, 0.76 * k, 0.37 * k] }), box(0.5 * k, 0.07 * k, 0.1 * k, '#e6ad3e', { move: [0, 1.36 * k, 0.24 * k] })] : [])]),
    glow: join([...[-1, 1].map(s => ball(0.05 * k, '#ffffff', { scale: [1.3, 0.8, 0.5], move: [s * 0.11 * k, 1.27 * k, 0.36 * k] }, 1)), ...(warden ? [ball(0.15 * k, '#ffffff', { scale: [1, 1, 0.5], move: [0, 0.76 * k, 0.38 * k] }, 2)] : [])]),
    hue: warden ? '#ffb347' : '#8fe9ff', arms: [{ shape: fist(63), at: [-0.62 * k, 1.0 * k, 0.05 * k] }, { shape: fist(67), at: [0.62 * k, 1.0 * k, 0.05 * k] }], tall: 1.62 * k, wide: 1.5 * k, bits: tones,
  };
};
const BARK = '#54382c', DARK = '#3c2621', THORN = '#d8b98a';
const spikes = (list: [V3, number, number][]) => list.map(([move, lean, k]) => tinted(new THREE.ConeGeometry(0.032 * k, 0.17 * k, 5), THORN, { turn: [0.2, 0, lean], move, foot: 0.2 }));
const khadling = (): FoeShape => {
  const arm = (s: number): Piece => join([root([[0, 0, 0], [s * 0.16, -0.16, 0.08], [s * 0.2, -0.36, 0.2], [s * 0.1, -0.44, 0.34]], 0.062, 0.02, BARK), root([[s * 0.2, -0.34, 0.2], [s * 0.3, -0.42, 0.3]], 0.03, 0.008, DARK, 5), ...spikes([[[s * 0.19, -0.18, 0.1], -s * 1.2, 0.9]])]);
  return {
    body: join([root([[0, 0.05, 0], [0.03, 0.4, 0], [-0.03, 0.75, 0.02], [0, 1.04, 0.05]], 0.23, 0.17, BARK, 9), ball(0.25, BARK, { scale: [1, 0.95, 0.9], move: [0, 0.98, 0.04] }, 2), ...[0, 1, 2, 3, 4].map(i => { const a = i * 1.257 + 0.3; return root([[0, 0.2, 0], [Math.sin(a) * 0.24, 0.1, Math.cos(a) * 0.24], [Math.sin(a) * 0.44, 0.02, Math.cos(a) * 0.44]], 0.085, 0.018, DARK, 6); }),
      ...[-1, 0, 1].map(s => root([[s * 0.1, 1.12, -0.02], [s * 0.18, 1.32, -0.06], [s * 0.32, 1.46 + (s ? 0 : 0.1), -0.02]], 0.05, 0.01, DARK, 5)), ...spikes([[[0.2, 0.6, 0.06], -1.1, 1], [[-0.22, 0.46, 0.08], 1.1, 1], [[0.12, 0.38, 0.2], -0.5, 0.9], [[-0.12, 0.76, 0.18], 0.6, 0.9]]), ball(0.06, '#6fae48', { scale: [1.6, 0.5, 1], move: [0.33, 1.47, -0.02] }, 1)]),
    glow: join([-1, 1].map(s => ball(0.052, '#ffffff', { scale: [1.2, 0.85, 0.5], turn: [0, 0, s * 0.4], move: [s * 0.095, 1.0, 0.255] }, 1))), hue: '#ff6a5a', arms: [{ shape: arm(-1), at: [-0.2, 0.74, 0.04] }, { shape: arm(1), at: [0.2, 0.74, 0.04] }], tall: 1.5, wide: 1.1, bits: [BARK, DARK, '#6fae48'],
  };
};
const oldRoot = (): FoeShape => {
  const arm = (s: number): Piece => join([root([[0, 0, 0], [s * 0.55, 0.12, 0.2], [s * 0.95, -0.3, 0.55], [s * 0.82, -0.95, 0.95]], 0.24, 0.07, BARK, 9), ...[0, 1, 2].map(i => root([[s * 0.84, -0.86, 0.9], [s * (0.72 + i * 0.13), -1.12, 1.05], [s * (0.6 + i * 0.22), -1.3, 1.22]], 0.065, 0.012, DARK, 5)), ...spikes([[[s * 0.6, 0.24, 0.24], -s * 0.4, 2], [[s * 1.0, -0.2, 0.5], -s * 1.3, 2], [[s * 0.95, -0.6, 0.75], -s * 1.5, 1.7]])]);
  return {
    body: join([rod(0.6, 0.98, 2.1, BARK, { move: [0, 1.0, 0], foot: 0.35 }, 14), ball(0.66, BARK, { scale: [1, 0.7, 0.95], move: [0, 2.05, 0] }, 3), ...Array.from({ length: 9 }, (_, i) => { const a = i * 0.698 + 0.2, far = 1.45 + (i % 3) * 0.3; return root([[Math.sin(a) * 0.6, 0.55, Math.cos(a) * 0.6], [Math.sin(a) * 1.05, 0.26, Math.cos(a) * 1.05], [Math.sin(a + 0.2) * far, 0.02, Math.cos(a + 0.2) * far]], 0.24, 0.04, i % 2 ? DARK : BARK, 7); }),
      ...Array.from({ length: 7 }, (_, i) => { const a = i * 0.898, h = 0.75 + (i % 2) * 0.35; return root([[Math.sin(a) * 0.36, 2.2, Math.cos(a) * 0.3], [Math.sin(a) * 0.68, 2.5, Math.cos(a) * 0.5], [Math.sin(a + 0.4) * 1.0, 2.2 + h, Math.cos(a + 0.4) * 0.7]], 0.13, 0.02, i % 2 ? BARK : DARK, 6); }),
      // A split for a mouth, and brows of bark.
      box(0.62, 0.1, 0.1, '#1a0f14', { turn: [0, 0, 0.06], move: [0, 1.12, 0.82] }), ...[-0.2, 0, 0.2].map((x, i) => tinted(new THREE.ConeGeometry(0.05, 0.15, 4), THORN, { turn: [i % 2 ? 0 : Math.PI, 0, 0], move: [x, i % 2 ? 1.1 : 1.16, 0.86], foot: 0 })), ...[-1, 1].map(s => root([[s * 0.5, 1.86, 0.52], [s * 0.3, 1.78, 0.74], [s * 0.08, 1.62, 0.8]], 0.1, 0.05, DARK, 6)), root([[0, 1.62, 0.72], [0.02, 1.42, 0.9], [0, 1.3, 0.84]], 0.09, 0.07, BARK, 6),
      ...spikes([[[0.72, 1.3, 0.3], -1.2, 2], [[-0.74, 1.0, 0.3], 1.2, 2], [[0.8, 0.8, 0.2], -1.3, 1.8]]), ...[[0.9, 3.0, 0.4], [-0.8, 3.1, -0.3], [0.3, 3.2, -0.5]].map(([x, y, z]) => ball(0.15, '#8a5ac8', { scale: [1.6, 0.6, 1.2], move: [x, y, z] }, 1))]),
    glow: join([...[-1, 1].map(s => ball(0.13, '#ffffff', { scale: [1.3, 0.72, 0.5], turn: [0, 0, s * 0.35], move: [s * 0.27, 1.6, 0.74] }, 2)), ...[[0.55, 0.62, 0.72], [-0.6, 0.86, 0.6], [0.2, 0.4, 0.98]].map(([x, y, z]) => ball(0.07, '#ffffff', { scale: [1, 1.5, 0.6], move: [x, y, z] }, 1))]),
    hue: '#c98bff', arms: [{ shape: arm(-1), at: [-0.62, 1.5, 0.1] }, { shape: arm(1), at: [0.62, 1.5, 0.1] }], tall: 3.1, wide: 3, bits: [BARK, DARK, '#8a5ac8'],
  };
};
export const FOE_SHAPES: Record<FoeKind, () => FoeShape> = {
  slime: () => ({ body: slime(0.5, '#8b62d6'), hue: '#c9a8ff', tall: 0.95, wide: 1.1, bits: ['#8b62d6', '#b795f0', '#6a45b0'] }),
  cap: () => ({ body: mushroom(1, '#d1493f', '#fff3dc'), hue: '#ffd27a', tall: 1.05, wide: 1.05, bits: ['#d1493f', '#fff3dc', '#e8cfa8'] }),
  wisp: () => ({ body: join([...eyes(0.02, 0.3, 0.12, 0.085, '#16304a')]), glow: flameBody(0.34, '#f4fdff', '#8fe4ff'), hue: '#7fdcff', tall: 1.0, wide: 0.8, floats: 0.62, bits: ['#7fdcff', '#d6f6ff', '#ffffff'] }),
  golem: () => golem(1, GREY),
  thorn: khadling,
  kingslime: () => ({ body: slime(1.22, '#6b4fc4', true), hue: '#c9a8ff', tall: 2.3, wide: 2.7, bits: ['#6b4fc4', '#9a7fe6', '#f2bd3f'] }),
  oldcap: () => ({ body: mushroom(2.15, '#8a4fb0', '#ffe6a8', true), hue: '#7ff0d8', tall: 2.4, wide: 2.3, bits: ['#8a4fb0', '#ffe6a8', '#6fd8c4'] }),
  moonwisp: () => ({ body: join([...eyes(0.04, 0.72, 0.27, 0.19, '#1b1a4a'), ...brow(0.04, 0.72, 0.27, 0.19, '#5a62c0'), ...Array.from({ length: 7 }, (_, i) => star(Math.sin(i * 0.9) * 1.25, 0.1 + Math.cos(i * 0.9) * 1.2, -0.2, 0.05, '#fff6d8'))]), glow: join([flameBody(0.8, '#f8fbff', '#b6c6ff'), ring(1.22, 0.085, '#fff3c4', { turn: [0, 0, 0.5], move: [0, 0.05, -0.12] }, 4.3)]), hue: '#aab8ff', tall: 2.4, wide: 2.5, floats: 1.25, bits: ['#aab8ff', '#fff3c4', '#ffffff'] }),
  warden: () => golem(1.72, DEEP, true),
  oldroot: oldRoot,
};

/** Skin that can flash when it is struck, and pale while it is reeling. Every foe has its own, and all share one shader. */
export function foeMaterial() {
  const flash = { value: 0 }, pale = { value: 0 };
  const material = paint(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    key: 'foe', uniforms: { uFlash: flash, uPale: pale }, vertexHead: 'varying vec3 vUp;', placed: 'vUp = mat3(modelMatrix) * objectNormal;', head: 'varying vec3 vUp; uniform float uFlash, uPale;',
    colour: 'float strokes = texture2D(uPaint, vec2(vWorld.x + vWorld.z * .6, vWorld.y) * vec2(.6, .9)).b; diffuseColor.rgb *= .8 + .34 * strokes; float grey = dot(diffuseColor.rgb, vec3(.3, .55, .15)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(grey) * vec3(.8, .95, 1.25) + .06, uPale * .6);',
    light: 'float edge = pow(1. - max(dot(normalize(cameraPosition - vWorld), normalize(vUp)), 0.), 2.5); outgoingLight += edge * (uSunColour * .16 + uHorizon * .3) * (diffuseColor.rgb + .12); outgoingLight = mix(outgoingLight, diffuseColor.rgb * 2.2 + vec3(.34, .28, .2), uFlash);',
  });
  return { material, flash, pale };
}
export function foeGlow(hue: string) {
  const lit = { value: 1.5 };
  const material = paint(new THREE.MeshLambertMaterial({ vertexColors: true, color: hue }), { key: 'foe-glow', uniforms: { uLit: lit }, head: 'uniform float uLit;', vertexHead: 'varying vec3 vUp;', placed: 'vUp = mat3(modelMatrix) * objectNormal;', light: 'float face = max(dot(normalize(cameraPosition - vWorld), normalize(cross(dFdx(vWorld), dFdy(vWorld)))), 0.); outgoingLight = diffuseColor.rgb * uLit * (.55 + .75 * face) * (1. + .08 * sin(uTime * 5. + vWorld.x * 4.));' });
  return { material, lit };
}
