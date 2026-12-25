// The five places beyond the town, laid out like a stage: the party comes in from the left, and whatever lives there waits on the right.
// Every room is dressed anew from its number, so no two trips look quite alike.
import * as THREE from 'three';
import { ball, box, join, ring, rod, stone, tinted } from '../../furrow3d/engine/craft';
import type { Ground } from '../../furrow3d/engine/land';
import { clamp, layered, smooth, stream, type Stream } from '../../furrow3d/engine/noise';
import { shape as cut } from '../../furrow3d/engine/quality';
import { COMMON, SHOWN, U, paint } from '../../furrow3d/engine/shared';
import type { PlaceId, RoomKind } from '../rules/wilds';
import { root } from './foes';
import { fence, log } from './joinery';

type V3 = [number, number, number];
type Piece = THREE.BufferGeometry;
type Spot = [x: number, z: number, scale: number];
export interface Look {
  /** Out of doors, the hour of the day. In a cave there is none, and the light is told by hand. */
  hour: number; cave?: { zenith: string; horizon: string; key: string; bright: number; above: string; below: string; fill: number; wall: [string, string]; air: number };
  ground: [string, string]; way: string; tiles: ['meadow' | 'dirt' | 'stone', 'dirt' | 'stone']; glow: string; motes: string[]; water?: boolean;
}
export const LOOKS: Record<PlaceId, Look> = {
  whisper: { hour: 16.4, ground: ['#6f9434', '#93aa44'], way: '#c4a06c', tiles: ['meadow', 'dirt'], glow: '#ffe08a', motes: ['#fff0b8', '#ffd98a'] },
  hill: { hour: 12, cave: { zenith: '#231a26', horizon: '#46343f', key: '#ffe4bd', bright: 2.4, above: '#b3a6c4', below: '#6b5a62', fill: 1.9, wall: ['#86695a', '#51404c'], air: 0.012 }, ground: ['#6f5848', '#86705c'], way: '#b39a7c', tiles: ['dirt', 'dirt'], glow: '#6ff0d0', motes: ['#8ff5dc', '#ffe6a8'] },
  moon: { hour: 22.6, ground: ['#4d7440', '#5f8a55'], way: '#b8a684', tiles: ['meadow', 'dirt'], glow: '#bcd2ff', motes: ['#cfe0ff', '#f4ff9a'], water: true },
  works: { hour: 12, cave: { zenith: '#171c28', horizon: '#363c4c', key: '#ffe2c0', bright: 2.2, above: '#93a4c4', below: '#6a5648', fill: 1.8, wall: ['#6e7686', '#454b59'], air: 0.012 }, ground: ['#7c7d80', '#93908a'], way: '#aaa296', tiles: ['stone', 'stone'], glow: '#ff9a3c', motes: ['#ffb35c', '#ff7a2a'] },
  root: { hour: 12, cave: { zenith: '#170f2a', horizon: '#382552', key: '#d9c2ff', bright: 2.1, above: '#b49fe0', below: '#6a4a70', fill: 2.3, wall: ['#6a5488', '#3a2c56'], air: 0.012 }, ground: ['#4a3658', '#5f4668'], way: '#7a5c74', tiles: ['dirt', 'dirt'], glow: '#c98bff', motes: ['#d6a8ff', '#ff9ad8'] },
};
/** Flat underfoot, so nobody stands in a hill. */
export const TRAIL: Ground = { lanes: [[[-40, 0], [40, 0]]], pond: { x: 900, y: 900, rx: 1, ry: 1 }, brook: [[999, 999], [998, 999]], falls: [999, 0, 999], worn: [0, 0, 0, 0], meadow: { x0: 0, x1: 0, z0: 0, z1: 0 }, rise: () => 0, bare: () => ({ dirt: 0, soil: 0, stone: 0 }) };
/** How the ground lifts away from the path. */
function lie(place: PlaceId, x: number, z: number) {
  const rough = (layered(x * 0.5 + 40, z * 0.5, 3, 12) - 0.5) * smooth(1.4, 3.4, Math.abs(z));
  if (place === 'moon') return rough * 0.3 - smooth(-2.8, -4.6, z + (layered(x * 0.35, 2, 2, 8) - 0.5) * 1.6) * 1.1;
  return rough * 0.7 + smooth(-2.6, -13, z) * (place === 'whisper' ? 3.4 : 0.9);
}

/* ---------- Ground, walls and water ---------- */
export function floor(place: PlaceId, tiles: Record<'meadow' | 'dirt' | 'stone', THREE.Texture>) {
  const step = cut.coarse ? 0.7 : 0.45, wide = 52, deep = 30, g = new THREE.PlaneGeometry(wide, deep, Math.round(wide / step), Math.round(deep / step)).rotateX(-Math.PI / 2).translate(0, 0, -5), at = g.attributes.position, { ground, way, tiles: [base, path] } = LOOKS[place];
  const colours = new Float32Array(at.count * 3), trod = new Float32Array(at.count), a = new THREE.Color(ground[0]), b = new THREE.Color(ground[1]), c = new THREE.Color();
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), z = at.getZ(i), n = layered(x * 0.3, z * 0.3, 3, 21);
    at.setY(i, lie(place, x, z)); c.copy(a).lerp(b, clamp(n * 1.6 - 0.3)).toArray(colours, i * 3);
    trod[i] = smooth(1.9, 0.5, Math.abs(z - 0.1 + (layered(x * 0.4, 5, 2, 3) - 0.5) * 1.4)) + (place === 'moon' ? smooth(-2, -3.2, z) : 0);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3)); g.setAttribute('aTrod', new THREE.BufferAttribute(trod, 1)); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, paint(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    key: 'wild-floor', uniforms: { tBase: { value: tiles[base] }, tWay: { value: tiles[path] }, uWay: { value: new THREE.Color(way) } }, vertexHead: 'attribute float aTrod; varying float vTrod;', vertex: 'vTrod = aTrod;', head: 'varying float vTrod; uniform sampler2D tBase, tWay; uniform vec3 uWay;',
    colour: /* glsl */`vec2 p = vWorld.xz; vec3 grain = texture2D(tBase, p * .17).rgb * .55 + texture2D(tBase, p.yx * .061 + .37).rgb * .45, worn = texture2D(tWay, p * .22).rgb; vec3 lum = vec3(.3, .55, .15);
      vec3 c = diffuseColor.rgb * (.5 + 1.25 * dot(grain, lum)), w = uWay * (.42 + 1.35 * dot(worn, lum));
      diffuseColor.rgb = mix(c, w, smoothstep(.34, .72, vTrod + (texture2D(uPaint, p * .31).g - .5) * .7) * .9);`,
  }));
  mesh.receiveShadow = true;
  return mesh;
}
/** The far side of a cave, leaning over at the top. */
export function wall(place: PlaceId) {
  const cave = LOOKS[place].cave!, across = cut.coarse ? 60 : 96, up = cut.coarse ? 20 : 34, position: number[] = [], colours: number[] = [], index: number[] = [], low = new THREE.Color(cave.wall[0]), high = new THREE.Color(cave.wall[1]), c = new THREE.Color();
  for (let j = 0; j <= up; j++) for (let i = 0; i <= across; i++) {
    const a = (i / across - 0.5) * 2.9, y = j / up * 13 - 0.6, bulge = (layered(a * 4.5 + 9, y * 0.42, 4, 31) - 0.5) * 4.2 + (place === 'works' ? 0 : (layered(a * 14, y * 1.3, 2, 6) - 0.5) * 0.9), far = 14.5 - bulge - (y * 0.13) ** 2 * 4;
    position.push(Math.sin(a) * far * 1.25, y, -Math.cos(a) * far * 0.78 + 3.2); c.copy(low).lerp(high, clamp(y / 9 + (layered(a * 6, y * 0.8, 2, 14) - 0.5) * 0.8)).multiplyScalar(0.9 + bulge * 0.05); colours.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) { const n = j * (across + 1) + i, m = n + across + 1; index.push(n, n + 1, m, n + 1, m + 1, m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
/** Still water, holding the sky and a road of moonlight. */
export function lake() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(190, 120).rotateX(-Math.PI / 2).translate(0, -0.34, -62.6), new THREE.ShaderMaterial({
    uniforms: U, vertexShader: 'varying vec3 vWorld; void main() { vWorld = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.); }',
    fragmentShader: `${COMMON}
      varying vec3 vWorld;
      void main() {
        vec3 eye = normalize(vWorld - cameraPosition); vec2 p = vWorld.xz;
        vec2 wave = vec2(texture2D(uPaint, p * vec2(.09, .22) + uTime * .014).g, texture2D(uPaint, p * vec2(.13, .31) - uTime * .011).r) - .5;
        vec3 n = normalize(vec3(wave.x * .16, 1., wave.y * .3)), up = reflect(eye, n); up.y = abs(up.y);
        vec3 c = mix(vec3(.02, .07, .12), skyAt(up), .42 + .5 * pow(1. - abs(eye.y), 3.));
        vec3 low = normalize(vec3(uSun.x, .16, uSun.z)); float path = pow(max(dot(up, low), 0.), 60.);
        c += uSunColour * (path * .5 + step(.72, texture2D(uPaint, p * vec2(.5, 1.6) + uTime * .03).r + path * .22) * path * 1.6);
        gl_FragColor = vec4(haze(c, vWorld, cameraPosition), 1.);${SHOWN}
      }`,
  }));
  mesh.renderOrder = 1;
  return mesh;
}

/* ---------- What stands about ---------- */
const rock = (r: Stream, x: number, z: number, s: number, y: number, tones?: string[]) => stone(r, [s * 1.2, s, s], 12, tones).rotateY(r.next() * 6).translate(x, y + s * 0.3, z);
const fern = (r: Stream, x: number, z: number, y: number, k: number, hexes: string[]) => Array.from({ length: 7 }, (_, i) => { const a = i * 0.9 + r.next(), lean = r.between(0.5, 1.0); return tinted(new THREE.ConeGeometry(0.05 * k, 0.62 * k, 4).scale(1, 1, 0.35).translate(0, 0.3 * k, 0).rotateX(lean).rotateY(a), r.pick(hexes), { move: [x, y, z], foot: 0.5 }); });
const toadstool = (x: number, y: number, z: number, k: number, lean = 0): { solid: Piece; glow: Piece } => ({ solid: rod(0.05 * k, 0.085 * k, 0.8 * k, '#e6d6bd', { turn: [0, 0, lean], move: [x, y + 0.36 * k, z], foot: 0.35 }, 9), glow: tinted(new THREE.SphereGeometry(0.34 * k, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#ffffff', { scale: [1, 0.7, 1], turn: [0, 0, lean], move: [x - Math.sin(lean) * 0.7 * k, y + 0.72 * k, z], foot: 0.45 }) });
const spike = (r: Stream, x: number, z: number, y: number, h: number, hex: string, down = false) => tinted(new THREE.ConeGeometry(h * 0.2, h, 7), hex, { turn: [down ? Math.PI + r.between(-0.06, 0.06) : r.between(-0.08, 0.08), r.next() * 6, 0], move: [x, y + (down ? -h / 2 : h / 2 - 0.1), z], foot: down ? 0 : 0.4 }, 0.16);
const crystal = (r: Stream, x: number, z: number, y: number, k: number) => Array.from({ length: 4 }, (_, i) => tinted(new THREE.CylinderGeometry(0.02 * k, 0.1 * k, (1 - i * 0.16) * k, 5), '#ffffff', { turn: [r.between(-0.5, 0.5) * (i ? 1 : 0.2), r.next() * 6, r.between(-0.55, 0.55) * (i ? 1 : 0.2)], move: [x + (i ? r.between(-0.14, 0.14) * k : 0), y + 0.36 * k, z], foot: 0.4 }));
const gear = (x: number, y: number, z: number, k: number, hex: string, turn = 0) => join([ring(0.8 * k, 0.16 * k, hex), ring(0.24 * k, 0.1 * k, hex), ...[0, 1, 2].map(i => box(1.5 * k, 0.14 * k, 0.12 * k, hex, { turn: [0, 0, i * 1.047] })), ...Array.from({ length: 12 }, (_, i) => box(0.2 * k, 0.24 * k, 0.24 * k, hex, { move: [0, 0.98 * k, 0] }).rotateZ(i * 0.5236))]).rotateZ(turn).translate(x, y, z);
const pillar = (x: number, z: number, y: number, h: number, broken: boolean) => [box(1.0, 0.24, 1.0, '#8f939c', { move: [x, y + 0.12, z] }), rod(0.36, 0.42, h, '#a3a19a', { move: [x, y + 0.24 + h / 2, z], foot: 0.25 }, 10), ...(broken ? [rod(0.34, 0.38, 0.8, '#97968f', { turn: [0, 0.6, 1.5], move: [x + 1.0, y + 0.34, z + 0.5] }, 10)] : [box(0.95, 0.22, 0.95, '#8f939c', { move: [x, y + 0.34 + h, z] })])];
const lantern = (x: number, z: number, y = 0): { solid: Piece[]; glow: Piece; at: V3 } => ({ solid: [rod(0.035, 0.05, 1.5, '#6b4527', { move: [x, y + 0.75, z] }, 7), box(0.4, 0.05, 0.05, '#6b4527', { move: [x + 0.16, y + 1.46, z] }), rod(0.02, 0.09, 0.08, '#3f3a3a', { move: [x + 0.32, y + 1.36, z] }, 6), rod(0.075, 0.075, 0.03, '#3f3a3a', { move: [x + 0.32, y + 1.12, z] }, 6)], glow: rod(0.06, 0.06, 0.19, '#ffffff', { move: [x + 0.32, y + 1.23, z], foot: 0 }, 7), at: [x + 0.32, y + 1.25, z] });

/** solid: wood, stone and leaves. mossy: rocks that green creeps over. glow: lit from inside. lights: where a lamp should hang. */
export interface Dressed { solid: Piece; mossy: Piece | null; glow: Piece | null; lights: V3[]; pines: Spot[]; broads: Spot[]; height(x: number, z: number): number }
export function dress(place: PlaceId, kind: RoomKind, seed: number): Dressed {
  const r = stream(seed), y = (x: number, z: number) => lie(place, x, z), solid: Piece[] = [], mossy: Piece[] = [], glow: Piece[] = [], lights: V3[] = [], pines: Spot[] = [], broads: Spot[] = [], few = cut.coarse ? 0.6 : 1;
  const behind = (): [number, number] => [r.between(-11, 11), r.between(-7.2, -2.7)], side = () => (r.next() < 0.5 ? -1 : 1), boss = kind === 'boss';
  const each = (n: number, put: (i: number) => void) => { for (let i = 0; i < Math.round(n * few); i++) put(i); };
  const shroom = (x: number, z: number, k: number, lean = 0) => { const t = toadstool(x, y(x, z) - 0.05, z, k, lean); solid.push(t.solid); glow.push(t.glow); };

  if (place === 'whisper') {
    const greens = ['#4f7d3a', '#6d9a3f', '#87a84a', '#3f6a34'];
    for (let i = 0; i < 26; i++) { const x = -15 + i * 1.2 + r.between(-0.5, 0.5), z = -4.6 - r.next() * 8 - (boss ? 1 : 0); if (r.next() < 0.22) broads.push([x, z, r.between(0.95, 1.35)]); else pines.push([x, z, r.between(0.95, 1.6)]); }
    pines.push([-7.6, -2.6, 1.15], [8.4, -2.9, 1.2]);
    each(30, () => { const [x, z] = behind(); solid.push(...fern(r, x, z, y(x, z), r.between(0.7, 1.3), greens)); }); each(12, () => { const x = r.between(-8, 8), z = r.between(2.3, 3.5); solid.push(...fern(r, x, z, y(x, z), r.between(0.45, 0.8), greens)); });
    each(7, () => { const [x, z] = behind(); mossy.push(rock(r, x, z, r.between(0.25, 0.7), y(x, z))); });
    const lx = r.between(-5, -2.5), ly = y(lx, -2.9) + 0.2; solid.push(...log(lx, ly, -2.9, 2.6, 0.26, r.between(-0.3, 0.3))); for (let i = 0; i < 4; i++) shroom(lx - 0.8 + i * 0.5, -2.75, 0.34);
    // The king's court: a ring of old stones.
    if (boss) for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.36, x = 3 + Math.sin(a) * 4.6, z = -0.4 - Math.cos(a) * 3.6; mossy.push(stone(r, [0.42, r.between(0.9, 1.5), 0.36], 10).rotateY(r.next()).translate(x, y(x, z) + 0.8, z)); }
  } else if (place === 'hill') {
    for (let i = 0; i < 9; i++) { const x = -11 + i * 2.7 + r.between(-0.6, 0.6), z = r.between(-6.8, -3.4), k = r.between(0.9, 2.5); shroom(x, z, k, r.between(-0.14, 0.14)); if (k > 1.5) lights.push([x, y(x, z) + 0.6 * k, z + 0.5]); }
    each(12, () => shroom(r.between(-9, 9), r.next() < 0.6 ? r.between(-3, -2.3) : r.between(2.4, 3.2), r.between(0.2, 0.5)));
    each(16, () => { const x = r.between(-13, 13), z = r.between(-9, -5); solid.push(root([[x, 9, z], [x + r.between(-0.8, 0.8), 6.4, z + 0.6], [x + r.between(-1.2, 1.2), r.between(3.4, 5), z + r.between(0, 1)]], 0.16, 0.015, r.pick(['#5a3a28', '#6b4630', '#4a2f22']), 5)); });
    each(9, () => { const [x, z] = behind(); solid.push(rock(r, x, z, r.between(0.25, 0.8), y(x, z), ['#7a6250', '#8f745c', '#665040'])); });
    if (boss) { for (const [x, z, k] of [[1.0, -3.6, 3.3], [5.4, -3.9, 4.0], [7.4, -2.6, 2.4]] as const) { shroom(x, z, k, (x - 3.4) * -0.03); lights.push([x, k * 0.55, z + 0.8]); } }
  } else if (place === 'moon') {
    each(26, () => { const x = r.between(-11, 11), z = -2.7 - r.next() * 1.1, h = r.between(0.7, 1.5); solid.push(rod(0.012, 0.02, h, '#6f8a45', { turn: [r.between(-0.1, 0.1), 0, r.between(-0.12, 0.12)], move: [x, y(x, z) + h / 2 - 0.1, z] }, 4)); if (r.next() < 0.6) solid.push(rod(0.035, 0.035, 0.2, '#6b4630', { move: [x, y(x, z) + h - 0.1, z] }, 6)); });
    each(12, () => { const x = r.between(-10, 10), z = r.between(-10, -5); solid.push(rod(r.between(0.25, 0.5), 0.3, 0.03, r.pick(['#4d7d4a', '#5f9455']), { move: [x, -0.32, z] }, 12)); if (r.next() < 0.4) { glow.push(ball(0.11, '#ffffff', { scale: [1, 0.7, 1], move: [x + 0.05, -0.22, z] }, 1)); } });
    pines.push([-9.4, -2.2, 1.3], [-11.6, -1.4, 1.5], [9.8, -2.0, 1.35], [12.0, -1.0, 1.5], [-13.6, -3, 1.2], [14, -3, 1.3]); broads.push([-7.4, -2.5, 0.95]);
    each(8, () => { const x = r.between(-8, 8), z = r.next() < 0.6 ? r.between(-3.2, -2.4) : r.between(2.4, 3.4); mossy.push(rock(r, x, z, r.between(0.18, 0.42), y(x, z))); });
    each(18, () => { const x = r.between(-8, 8), z = r.between(2.2, 3.5); solid.push(...fern(r, x, z, y(x, z), r.between(0.35, 0.65), ['#5a8a5f', '#47754f', '#6fa06a'])); });
    if (boss) { solid.push(...[-1, 1].flatMap(s => [0, 1, 2, 3].map(i => rod(0.07, 0.08, 1.5, '#6b4a35', { move: [3.2 + s * 0.75, -0.1, -2.4 - i * 1.3] }, 7))), ...Array.from({ length: 12 }, (_, i) => box(1.7, 0.07, 0.36, i % 2 ? '#8a6848' : '#7a5a3e', { move: [3.2, 0.3, -2.2 - i * 0.4] }))); const l = lantern(1.5, -2.9); solid.push(...l.solid); glow.push(l.glow); lights.push(l.at); }
    else { solid.push(...fence([[-6.5, -2.2], [-4.6, -2.35], [-3.4, -2.2]])); }
  } else if (place === 'works') {
    for (let i = 0; i < 7; i++) { const x = -11 + i * 3.6 + r.between(-0.4, 0.4), z = r.between(-5.4, -4.2), broken = r.next() < 0.45; solid.push(...pillar(x, z, y(x, z), broken ? r.between(1.2, 2.4) : 5.4, broken)); }
    each(5, i => { const x = -10 + i * 4.6 + r.between(-1, 1), k = r.between(0.9, 1.9); solid.push(gear(x, r.between(1.8, 4.6), -6.4 - r.next(), k, r.pick(['#8a6a45', '#a5814c', '#6f7683']), r.next())); });
    for (const x of [-6.4 + r.between(-1, 1), boss ? 6.8 : 5.2 + r.between(-1, 1)]) {
      // A forge that never went out.
      const z = -4.0, h = y(x, z); solid.push(box(1.9, 1.7, 1.1, '#6a6f7c', { move: [x, h + 0.85, z] }), box(2.1, 0.22, 1.3, '#7f8490', { move: [x, h + 1.76, z] }), rod(0.32, 0.5, 3.4, '#5f6470', { move: [x, h + 3.5, z - 0.1] }, 8)); glow.push(box(1.0, 0.72, 0.1, '#ffffff', { move: [x, h + 0.62, z + 0.54], foot: 0.5 })); for (let k = 0; k < 4; k++) solid.push(rod(0.03, 0.03, 0.8, '#3f434d', { move: [x - 0.36 + k * 0.24, h + 0.62, z + 0.61] }, 5)); lights.push([x, h + 0.9, z + 1.4]);
    }
    each(12, () => { const x = r.between(-9, 9), z = r.next() < 0.6 ? r.between(-3.4, -2.4) : r.between(2.4, 3.4), s = r.between(0.24, 0.5); solid.push(box(s * 1.5, s, s, r.pick(['#8f939c', '#a19a8d', '#7f8794']), { turn: [0, r.next() * 3, r.between(-0.2, 0.2)], move: [x, y(x, z) + s * 0.4, z] })); });
    if (boss) solid.push(gear(3.2, 3.2, -5.6, 3.1, '#b08a4c', 0.2));
  } else {
    for (let i = 0; i < 11; i++) { const x = -13 + i * 2.6 + r.between(-0.7, 0.7), z = r.between(-7.5, -4), over = r.between(2.5, 5.2) * side(); solid.push(root([[x, -0.4, z], [x + over * 0.2, r.between(1.6, 3), z + 0.4], [x + over * 0.7, r.between(3.6, 5.6), z - 0.2], [x + over, 9.5, z - 0.6]], r.between(0.28, 0.62), 0.14, r.pick(['#4a3450', '#5a4058', '#3a2a44']), 8)); }
    each(10, () => { const [x, z] = behind(), k = r.between(0.5, 1.5); glow.push(...crystal(r, x, z, y(x, z), k)); if (k > 1 && lights.length < 4) lights.push([x, y(x, z) + 0.6, z + 0.6]); });
    each(8, () => glow.push(...crystal(r, r.between(-9, 9), r.between(2.4, 3.3), 0, r.between(0.2, 0.42))));
    each(10, () => { const x = r.between(-12, 12), z = r.between(-8, -4); solid.push(spike(r, x, z, 9, r.between(1.6, 4), '#40305a', true)); }); each(8, () => { const [x, z] = behind(); solid.push(spike(r, x, z, y(x, z), r.between(0.6, 1.7), '#5a4470')); });
    if (boss) for (const s of [-1, 1]) solid.push(root([[3.2 + s * 3.6, -0.3, -2.4], [3.2 + s * 3.3, 2.6, -3.4], [3.2 + s * 1.7, 4.9, -4.2], [3.2 - s * 0.6, 5.7, -4.6]], 0.6, 0.2, '#4a3450', 9));
  }
  if (kind === 'lost') { const l = lantern(3.1, -0.9); solid.push(...l.solid); glow.push(l.glow); lights.unshift(l.at); }
  if (kind === 'shrine') {
    // An old place somebody still sweeps: two uprights, a lintel, candles, and a star that never quite goes out.
    const [x, z] = [2.4, -0.7], h = y(x, z); for (const s of [-1, 1]) mossy.push(stone(r, [0.24, 0.86, 0.26], 10).translate(x + s * 0.78, h + 0.8, z)); mossy.push(stone(r, [1.16, 0.2, 0.34], 10).translate(x, h + 1.72, z), stone(r, [0.62, 0.2, 0.42], 9).translate(x, h + 0.16, z));
    for (const [dx, k] of [[-0.42, 0.26], [-0.22, 0.17], [0.3, 0.22], [0.48, 0.14]] as const) { solid.push(rod(0.045, 0.05, k, '#f5ecd2', { move: [x + dx, h + 0.34 + k / 2, z + 0.24] }, 7)); glow.push(ball(0.035, '#ffffff', { scale: [1, 1.9, 1], move: [x + dx, h + 0.42 + k, z + 0.24] }, 1)); }
    glow.push(ball(0.15, '#ffffff', { move: [x, h + 1.02, z] }, 0), ball(0.15, '#ffffff', { turn: [0.6, 0.8, 0.4], move: [x, h + 1.02, z] }, 0)); lights.unshift([x, h + 1.1, z + 0.6]);
  }
  if (kind === 'spring') {
    for (let i = 0; i < 13; i++) { const a = i * 0.483; mossy.push(stone(r, [0.24, 0.17, 0.2], 9).rotateY(r.next() * 6).translate(2.3 + Math.sin(a) * 1.12, 0.05, -0.55 + Math.cos(a) * 0.72)); }
    glow.push(tinted(new THREE.CircleGeometry(1.06, 28).rotateX(-Math.PI / 2).scale(1, 1, 0.65), '#ffffff', { move: [2.3, 0.07, -0.55], foot: 0 })); lights.unshift([2.3, 0.7, -0.5]);
  }
  return { solid: join(solid), mossy: mossy.length ? join(mossy) : null, glow: glow.length ? join(glow) : null, lights, pines, broads, height: y };
}
/** Where the road forks: a post with a board each way. */
export const forkPost = () => join([rod(0.06, 0.08, 1.9, '#6b4527', { move: [0, 0.95, 0] }, 8), rod(0.09, 0.02, 0.14, '#7d5532', { move: [0, 1.95, 0] }, 8), ...([[1.52, 0.42, '#d9a24a', 0.10], [1.14, -0.4, '#c98a3a', -0.08]] as const).flatMap(([h, x, colour, tip]) => [box(0.96, 0.27, 0.06, colour, { turn: [0, 0, tip], move: [x, h, 0.08] }), box(0.2, 0.2, 0.06, colour, { turn: [0, 0, Math.PI / 4 + tip], move: [x + Math.sign(x) * 0.48, h + tip * 0.48 * Math.sign(x), 0.08] })]), ball(0.24, '#6a7a4a', { scale: [1.5, 0.4, 1], move: [0.1, 0.04, 0.05] }, 1)]);
/** The chest: its box, and a lid that turns about its back edge. */
export const chestShape = () => ({
  box: join([box(0.92, 0.42, 0.6, '#8a5a34', { move: [0, 0.21, 0] }), ...[-0.4, 0.4].map(x => box(0.09, 0.46, 0.64, '#e0a63a', { move: [x, 0.22, 0] })), box(0.18, 0.2, 0.06, '#f2c94c', { move: [0, 0.34, 0.32] }), box(0.78, 0.04, 0.46, '#ffd97a', { move: [0, 0.4, 0], foot: 0 })]),
  lid: join([tinted(new THREE.CylinderGeometry(0.31, 0.31, 0.92, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), '#9a6a3c', { scale: [1, 0.72, 1], move: [0, 0, 0.3], foot: 0.2 }), ...[-0.4, 0.4].map(x => tinted(new THREE.CylinderGeometry(0.325, 0.325, 0.09, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), '#e0a63a', { scale: [1, 0.72, 1], move: [x, 0, 0.3], foot: 0 }))]),
});
