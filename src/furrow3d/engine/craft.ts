// Carpentry and masonry: small shapes with their colours baked in, joined into the pieces a building goes up in.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { layered, stream, type Stream } from './noise';
import { shape as cut } from './quality';
import { SHOWN, paint } from './shared';

const colour = new THREE.Color(), tone = new THREE.Color();
type V3 = [number, number, number];
export interface Set { move?: V3; turn?: V3; scale?: V3 | number; /** Darkens toward the foot. */ foot?: number }

/** Give a shape one colour, a little uneven, and put it in place. */
export function tinted(geometry: THREE.BufferGeometry, hex: string, set: Set = {}, uneven = 0.08): THREE.BufferGeometry {
  let g = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  if (set.scale) g = Array.isArray(set.scale) ? g.scale(...set.scale) : g.scale(set.scale, set.scale, set.scale);
  g.computeBoundingBox();
  const p = g.attributes.position, box = g.boundingBox!, colours = new Float32Array(p.count * 3);
  colour.set(hex);
  for (let i = 0; i < p.count; i += 3) {
    const n = 1 + (layered(p.getX(i) * 3 + i * 0.07, p.getY(i) * 3 + p.getZ(i) * 2, 2, 7) - 0.5) * 2 * uneven;
    for (let k = 0; k < 3; k++) {
      const t = (p.getY(i + k) - box.min.y) / Math.max(0.001, box.max.y - box.min.y);
      tone.copy(colour).multiplyScalar(n * (1 - (set.foot ?? 0.22) * (1 - t)));
      tone.toArray(colours, (i + k) * 3);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  if (set.turn) g.rotateX(set.turn[0]).rotateY(set.turn[1]).rotateZ(set.turn[2]);
  if (set.move) g.translate(...set.move);
  return g;
}
export const box = (w: number, h: number, d: number, hex: string, set?: Set) => {
  if (cut.coarse) return tinted(new THREE.BoxGeometry(w, h, d), hex, set);
  // A small bevel catches the light along every edge.
  const e = Math.min(w, h, d) * 0.14, shape = new THREE.Shape();
  shape.moveTo(-w / 2 + e, -h / 2 + e); shape.lineTo(w / 2 - e, -h / 2 + e); shape.lineTo(w / 2 - e, h / 2 - e); shape.lineTo(-w / 2 + e, h / 2 - e);
  return tinted(new THREE.ExtrudeGeometry(shape, { depth: d - e * 2, bevelSize: e, bevelThickness: e, bevelSegments: 1, steps: 1 }).translate(0, 0, -d / 2 + e), hex, set);
};
export const rod = (top: number, foot: number, h: number, hex: string, set?: Set, sides = 8) => tinted(new THREE.CylinderGeometry(top, foot, h, sides), hex, set);
export const ball = (r: number, hex: string, set?: Set, detail = 2) => tinted(new THREE.IcosahedronGeometry(r, detail), hex, set);
export const ring = (r: number, thick: number, hex: string, set?: Set, arc = Math.PI * 2) => tinted(new THREE.TorusGeometry(r, thick, 6, 22, arc), hex, set);
export const join = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts)!;

/** A chiselled stone: a ball cut by flat faces with worn, rounded edges. */
export function stone(r: Stream, size: V3, cuts = 13, tones: string[] = ['#7f8794', '#8f939c', '#a19a8d', '#6f7888']): THREE.BufferGeometry {
  const ball = new THREE.IcosahedronGeometry(1, cut.coarse ? (Math.max(...size) > 0.6 ? 4 : 2) : Math.max(...size) > 0.6 ? 7 : 4);
  ball.deleteAttribute('uv'); ball.deleteAttribute('normal');
  const g = mergeVertices(ball, 1e-4), p = g.attributes.position, v = new THREE.Vector3(), sharp = 15;
  const faces = Array.from({ length: cuts }, () => ({ n: new THREE.Vector3(r.between(-1, 1), r.between(-1, 1), r.between(-1, 1)).normalize(), d: r.between(0.62, 0.9), hue: new THREE.Color(r.pick(tones)).multiplyScalar(r.between(0.84, 1.12)) }));
  const colours = new Float32Array(p.count * 3), base = new THREE.Color(tones[0]);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let sum = 1;
    tone.copy(base);
    for (const { n, d, hue } of faces) { const c = v.dot(n) / d; if (c > 0) { const w = c ** sharp; sum += w; tone.r += hue.r * w; tone.g += hue.g * w; tone.b += hue.b * w; } }
    tone.multiplyScalar(1 / sum).toArray(colours, i * 3);
    v.multiplyScalar(sum ** (-1 / sharp) * (1.04 + (layered(v.x * 2.6 + 9, v.y * 2.6 + v.z * 1.7, 3, 4) - 0.5) * 0.13));
    p.setXYZ(i, v.x * size[0], v.y * size[1], v.z * size[2]);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/** Everything built or quarried wears this. moss: how readily green creeps over it. */
export function craftMaterial(moss = 0) {
  return paint(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    key: `craft${moss}`, thin: true, vertexHead: 'varying vec3 vUp;',
    placed: `vUp = mat3(modelMatrix) * objectNormal;`, head: 'varying vec3 vUp;',
    colour: /* glsl */`
      vec3 up3 = normalize(vUp); vec2 side = vec2(vWorld.x + vWorld.z * .8, vWorld.y);
      float strokes = texture2D(uPaint, side * vec2(.42, .9)).b, wash = texture2D(uPaint, (vWorld.xz + vWorld.y * .6) * .35).g;
      diffuseColor.rgb *= .74 + .34 * strokes + .22 * wash;
      float green = ${moss.toFixed(2)} * smoothstep(.2, .8, up3.y) * smoothstep(.38, .62, wash + texture2D(uPaint, vWorld.xz * .09).r * .5 - .22);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.24, .25, .09), vec3(.17, .27, .06), springAt(vWorld.xz)) * (.7 + .6 * strokes), green);
      diffuseColor.rgb *= 1. - .22 * uWet;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.76, .82, .92), snowAt(vWorld.xz * 1.4 + vWorld.y, up3.y) * ${moss ? '.95' : 'smoothstep(.24, .1, springAt(vWorld.xz)) * .95'});`,
    light: /* glsl */`
      float edge = pow(1. - max(dot(normalize(cameraPosition - vWorld), normalize(vUp)), 0.), 3.);
      outgoingLight += edge * uSunColour * diffuseColor.rgb * .22 * (.4 + .6 * max(normalize(vUp).y, 0.));`,
  });
}
/** Windows, lamps and flames: dark glass by day, lit after dusk. */
export function lampMaterial(hex: string, day = 0.12) {
  const glow = { value: day };
  const material = paint(new THREE.MeshLambertMaterial({ color: hex }), { key: 'lamp', uniforms: { uLit: glow }, head: 'uniform float uLit;', light: 'outgoingLight = diffuseColor.rgb * (uLit * (1. + .06 * sin(uTime * 7. + vWorld.x * 9.)) + .3 * sun);' });
  return { material, glow, day };
}

/** The home cliff: boulders heaped round a dark cave mouth. */
export function createDen(material: THREE.Material, height: (x: number, z: number) => number) {
  const group = new THREE.Group(), r = stream(17), parts: THREE.BufferGeometry[] = [];
  const cool = ['#79859a', '#8b95a6', '#a09f9c', '#b3a48c', '#68748a'];
  const put = (x: number, y: number, z: number, size: V3, cuts = 13) => parts.push(stone(r, size, cuts, cool).rotateY(r.next() * 6).translate(x, y, z));
  // Shoulders either side, a lintel over the top, and rubble down the slopes.
  put(8.7, 0.9, 2.1, [1.25, 1.5, 1.15]); put(13.3, 0.9, 2.05, [1.35, 1.45, 1.15]); put(7.6, 0.45, 2.7, [0.8, 0.8, 0.7]); put(14.4, 0.4, 2.7, [0.75, 0.7, 0.7]);
  put(9.65, 1.0, 1.75, [0.75, 1.35, 0.95]); put(12.35, 1.0, 1.75, [0.75, 1.3, 0.95]);
  put(11, 2.35, 1.7, [1.75, 0.72, 1.05], 11); put(9.4, 2.25, 1.2, [1.2, 0.85, 1.1]); put(12.7, 2.2, 1.15, [1.25, 0.85, 1.1]);
  put(7.2, 1.0, 1.1, [1.2, 1.1, 1.0]); put(14.9, 1.0, 1.0, [1.3, 1.2, 1.0]); put(16.3, 0.7, 0.3, [0.9, 0.8, 0.8]); put(5.7, 0.8, 0.3, [0.9, 0.8, 0.8]);
  put(10.1, 0.14, 3.05, [0.32, 0.22, 0.28]); put(12.2, 0.12, 3.0, [0.26, 0.2, 0.24]); put(14.0, 0.12, 3.35, [0.24, 0.18, 0.2]); put(8.2, 0.12, 3.4, [0.3, 0.2, 0.24]);
  const rocks = new THREE.Mesh(join(parts), material);
  rocks.castShadow = rocks.receiveShadow = true;
  const cave = new THREE.Mesh(new THREE.SphereGeometry(1.25, 20, 12).scale(0.92, 1.35, 0.9).translate(11, 0.55, 1.75), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { uWarm: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vP; uniform float uWarm; void main() { float deep = smoothstep(2.4, .9, vP.z), low = smoothstep(1.6, -.2, vP.y); vec3 c = mix(vec3(.10, .075, .07), vec3(.012, .010, .016), deep); c += vec3(1., .46, .15) * uWarm * (low * .55 + .12) * (.5 + deep); gl_FragColor = vec4(c, 1.);' + SHOWN + '}',
  }));
  const straw = new THREE.Mesh(join(Array.from({ length: 46 }, () => rod(0.012, 0.012, r.between(0.4, 0.8), r.pick(['#d9b45c', '#c79a45', '#e8cc80']), { turn: [Math.PI / 2 + r.between(-0.12, 0.12), r.next() * 6, 0], move: [11 + r.between(-0.62, 0.62), 0.06 + r.next() * 0.12, 2.5 + r.between(-0.34, 0.34)] }, 3))), material);
  straw.receiveShadow = true;
  group.add(rocks, cave, straw);
  group.position.y = height(11, 3.6);
  return { group, warm: (cave.material as THREE.ShaderMaterial).uniforms.uWarm as { value: number } };
}

/** Cliffs over the quarry, and boulders lying about the hills. */
export function createCrags(material: THREE.Material, height: (x: number, z: number) => number) {
  const r = stream(29), parts: THREE.BufferGeometry[] = [];
  const put = (x: number, z: number, size: V3, sink = 0.3) => parts.push(stone(r, size, 12).rotateY(r.next() * 6).translate(x, height(x, z) + size[1] * (1 - sink) * 0.6, z));
  // The quarry wall: slabs stand on its floor and lean back against the hill, with taller ones behind.
  const slab = (x: number, z: number, foot: number, size: V3) => parts.push(stone(r, size, 16).rotateY(r.next() * 6).rotateX(-0.12).translate(x, height(x, foot) + size[1] * 0.62, z));
  for (let i = 0; i < 15; i++) slab(23.3 + i * 0.92 + r.between(-0.2, 0.2), 0.35 - r.next() * 0.5, 0.9, [r.between(0.7, 1.05), r.between(0.8, 1.7), r.between(0.6, 0.85)]);
  for (let i = 0; i < 12; i++) slab(23.5 + i * 1.16 + r.between(-0.3, 0.3), -0.85 - r.next() * 0.5, 0.3, [r.between(0.9, 1.4), r.between(1.7, 2.6), r.between(0.8, 1.1)]);
  for (let i = 0; i < 8; i++) slab(24 + i * 1.8, -2.4 - r.next() * 0.8, -1.2, [r.between(1.2, 1.8), r.between(1.6, 2.7), r.between(1.1, 1.6)]);
  for (let i = 0; i < 16; i++) { const s = r.between(0.12, 0.34); put(23.6 + r.next() * 11.4, r.between(0.85, 1.4), [s * 1.2, s, s], 0.5); }
  for (let i = 0; i < 8; i++) put(38.2 + r.between(-0.5, 1.2), 1.4 + i * 0.95, [r.between(0.7, 1.2), r.between(0.9, 1.7), r.between(0.7, 1.1)]);
  // Stones round the pond and along the lanes.
  for (const [x, z, s] of [[22.7, 8.1, 0.3], [23.1, 10.4, 0.42], [24.3, 11.5, 0.3], [31.9, 11.2, 0.5], [32.6, 10.2, 0.34], [31.8, 7.0, 0.42], [28.4, 12.1, 0.26], [6.6, 9.6, 0.24], [16.9, 5.6, 0.18], [20.9, 5.2, 0.2], [0.4, 6.3, 0.5], [33.2, 4.6, 0.4], [16.6, 9.9, 0.2], [8, 10, 0.16]] as V3[]) put(x, z, [s * 1.2, s, s], 0.55);
  for (let i = 0; i < 26; i++) { const x = r.between(-14, 48), z = r.between(-14, 18); if (x > -3 && x < 36 && z > -1.5) continue; const s = r.between(0.4, 1.3); put(x, z, [s * 1.2, s, s], 0.5); }
  const mesh = new THREE.Mesh(join(parts), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
