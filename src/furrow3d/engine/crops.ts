// The field: beds, weeds, and four crops from seed to harvest. Also the pond's reeds, eggs and wild flowers to find.
import * as THREE from 'three';
import { COOP_AT, CROP, PLOTS } from '../../furrow/rules/data';
import { isRipe, type Farm, type Plot } from '../../furrow/rules/farm';
import { ball, join, ring, rod, tinted } from './craft';
import { BEND } from './grass';
import { WATER, height } from './land';
import { stream } from './noise';
import { paint } from './shared';

type Look = 'bed' | 'weeds' | 'sprout' | 'turnip0' | 'turnip' | 'berry0' | 'berry' | 'pumpkin0' | 'pumpkin' | 'starbloom0' | 'starbloom';
const leafy = (n: number, long: number, wide: number, lean: number, hexes: string[], y = 0, seed = 1) => {
  const r = stream(seed);
  return Array.from({ length: n }, (_, i) => {
    const g = new THREE.PlaneGeometry(wide, long, 2, 4), p = g.attributes.position;
    for (let v = 0; v < p.count; v++) { const t = p.getY(v) / long + 0.5; p.setXYZ(v, p.getX(v) * Math.sin(Math.PI * (0.12 + t * 0.84)) * (1 + Math.sin(t * 14) * 0.08), t * long, Math.sin(t * Math.PI * 0.8) * -0.06 * long + Math.abs(p.getX(v)) * 0.35); }
    g.computeVertexNormals();
    return tinted(g, hexes[i % hexes.length], { turn: [lean + r.between(-0.16, 0.16), 0, 0], foot: 0.35 }).rotateY((i / n) * 6.283 + r.between(-0.2, 0.2)).translate(0, y, 0);
  });
};
const GREENS = ['#6f9a35', '#86ab42', '#5b8a34'];
const SHAPES: Record<Look, () => THREE.BufferGeometry> = {
  bed: () => {
    const g = new THREE.BoxGeometry(0.94, 0.16, 0.86, 18, 1, 16), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), edge = Math.max(Math.abs(x) / 0.47, Math.abs(z) / 0.43);
      if (p.getY(i) > 0) p.setY(i, 0.115 * (1 - edge ** 6) + Math.cos(z * 21.9) * 0.028 * (1 - edge ** 8) + Math.sin(x * 37 + z * 13) * 0.007);
      p.setX(i, x * (1 - 0.03 * Math.sin(z * 17)));
    }
    g.computeVertexNormals();
    return tinted(g, '#7a5136', { foot: 0.1 }, 0.16);
  },
  weeds: () => join([...leafy(7, 0.34, 0.05, 0.5, ['#8f9a45', '#a4a552', '#7d8d3f'], 0, 4), ...leafy(5, 0.24, 0.07, 0.9, ['#7d8d3f', '#93984a'], 0, 9), ...[0, 1, 2].map(i => ball(0.05, '#8d8577', { move: [Math.cos(i * 2.2) * 0.32, 0.01, Math.sin(i * 2.2) * 0.3], scale: [1.3, 0.8, 1] }, 1))]),
  sprout: () => join([rod(0.012, 0.016, 0.12, '#8fbf4c', { move: [0, 0.06, 0] }, 5), ...leafy(2, 0.15, 0.09, 0.95, ['#9ccc55', '#86ba48'], 0.1, 3)]),
  turnip0: () => join(leafy(7, 0.34, 0.13, 0.62, GREENS, 0.02, 5)),
  turnip: () => join([ball(0.17, '#a45bb0', { move: [0, 0.13, 0], scale: [1, 0.88, 1] }), ball(0.15, '#f4e6ea', { move: [0, 0.075, 0], scale: [1.05, 0.8, 1.05] }), ...leafy(8, 0.4, 0.14, 0.55, GREENS, 0.25, 6)]),
  berry0: () => join([rod(0.02, 0.03, 0.3, '#6b4527', { move: [0, 0.14, 0] }, 5), ...leafy(10, 0.3, 0.13, 0.8, GREENS, 0.06, 7), ...leafy(8, 0.24, 0.12, 0.7, GREENS, 0.22, 8)]),
  berry: () => { const r = stream(5); return join([rod(0.02, 0.035, 0.34, '#6b4527', { move: [0, 0.16, 0] }, 5), ...leafy(12, 0.34, 0.15, 0.95, GREENS, 0.06, 7), ...leafy(11, 0.3, 0.14, 0.8, GREENS, 0.24, 8), ...Array.from({ length: 17 }, () => { const a = r.next() * 6.28, y = r.between(0.14, 0.5), out = 0.3 - Math.abs(y - 0.3) * 0.45; return ball(0.042, r.pick(['#d3294b', '#e8405c', '#b91f45']), { move: [Math.cos(a) * out, y, Math.sin(a) * out], foot: 0.1 }, 1); })]); },
  pumpkin0: () => join([...leafy(6, 0.3, 0.26, 0.85, ['#6f9a35', '#5b8a34'], 0.05, 12), ...[0, 1, 2].map(i => ring(0.16, 0.012, '#7ea43f', { turn: [Math.PI / 2, 0, 0], move: [Math.cos(i * 2.1) * 0.2, 0.04, Math.sin(i * 2.1) * 0.18] }, 3.6))]),
  pumpkin: () => {
    const g = new THREE.SphereGeometry(0.29, 28, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), rib = 0.88 + 0.12 * Math.abs(Math.cos(a * 4.5)), dip = 1 - 0.18 * Math.exp(-(((p.getX(i) ** 2 + p.getZ(i) ** 2) / 0.006))); p.setXYZ(i, p.getX(i) * rib, p.getY(i) * 0.78 * dip, p.getZ(i) * rib); }
    g.computeVertexNormals();
    return join([tinted(g, '#ec8128', { move: [0, 0.22, 0], foot: 0.4 }), rod(0.025, 0.045, 0.14, '#6d8234', { turn: [0.2, 0, 0.15], move: [0, 0.46, 0] }, 6), ...leafy(6, 0.32, 0.27, 1.15, ['#6f9a35', '#5b8a34'], 0.05, 12)]);
  },
  starbloom0: () => join([rod(0.014, 0.02, 0.42, '#6fa06a', { move: [0, 0.21, 0] }, 5), ...leafy(4, 0.24, 0.07, 0.8, ['#6fa06a', '#83b57a'], 0.04, 14), ball(0.055, '#b9a6f5', { move: [0, 0.45, 0], scale: [1, 1.5, 1] }, 1)]),
  starbloom: () => join([rod(0.014, 0.022, 0.5, '#6fa06a', { move: [0, 0.25, 0] }, 5), ...leafy(5, 0.28, 0.07, 0.8, ['#6fa06a', '#83b57a'], 0.04, 14)]),
};
function starHead() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 - Math.PI / 2, r = i % 2 ? 0.085 : 0.23; if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelSize: 0.02, bevelThickness: 0.035, bevelSegments: 2 }).rotateX(-0.75).translate(0, 0.55, 0);
}

const lookOf = (plot: Plot): Look | null => {
  if (!plot.crop) return null;
  if (isRipe(plot)) return plot.crop;
  const grown = plot.age / CROP[plot.crop].nights;
  return !plot.age || grown < 0.3 ? 'sprout' : `${plot.crop}0` as Look;
};
/** How big a plant stands at its age, so every night shows. */
const sizeOf = (plot: Plot) => (isRipe(plot) ? 1 : plot.age ? 0.72 + 0.4 * (plot.age / CROP[plot.crop!].nights) : 0.78);

export function createCrops() {
  const group = new THREE.Group();
  const leaf = paint(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
    key: 'crop', vertexHead: BEND, vertex: /* glsl */`
      #ifdef USE_INSTANCING
        vec2 spot = instanceMatrix[3].xz; transformed.xz += bendAt(spot, .5) * transformed.y * transformed.y * .55;
      #endif`,
    colour: 'diffuseColor.rgb *= .8 + .4 * texture2D(uPaint, vWorld.xz * 1.9 + vWorld.y).g;',
    light: 'outgoingLight += diffuseColor.rgb * uSunColour * pow(max(dot(normalize(vWorld - cameraPosition), uSun), 0.), 3.) * .35;',
  });
  const wet = new THREE.InstancedBufferAttribute(new Float32Array(PLOTS.length), 1);
  const soil = paint(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    key: 'soil', vertexHead: 'attribute float aWet; varying float vWet; varying vec3 vUp;', vertex: 'vWet = aWet;', placed: 'vUp = normal;', head: 'varying float vWet; varying vec3 vUp;',
    colour: /* glsl */`float crumb = texture2D(uPaint, vWorld.xz * .9).g; diffuseColor.rgb *= .62 + .62 * crumb; float damp = max(vWet, uWet * .8);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.44, .40, .43), damp);`,
    light: /* glsl */`float damp2 = max(vWet, uWet * .8); vec3 eye = normalize(cameraPosition - vWorld), n = normalize(vUp + vec3(0., .4, 0.) + (texture2D(uPaint, vWorld.xz * 2.3).rgb - .5) * .5);
      outgoingLight += damp2 * uSunColour * (1. - .85 * uNight) * pow(max(dot(reflect(-uSun, n), eye), 0.), 22.) * .22 + damp2 * skyAt(reflect(-eye, n)) * .10 * pow(1. - max(eye.y, 0.), 1.5);`,
  });
  const meshes = {} as Record<Look, THREE.InstancedMesh>;
  for (const look of Object.keys(SHAPES) as Look[]) {
    const mesh = new THREE.InstancedMesh(SHAPES[look](), look === 'bed' ? soil : leaf, PLOTS.length);
    mesh.castShadow = look !== 'bed'; mesh.receiveShadow = true; mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (look === 'bed') mesh.geometry.setAttribute('aWet', wet);
    group.add(mesh);
    meshes[look] = mesh;
  }
  // Starblooms hold a little light of their own.
  const star = paint(new THREE.MeshLambertMaterial({ color: '#d9ccff' }), { key: 'star', light: 'outgoingLight = outgoingLight * .8 + diffuseColor.rgb * vec3(.75, .7, 1.25) * (.25 + uNight * (1.1 + .25 * sin(uTime * 2. + vWorld.x * 5.)));' });
  const stars = new THREE.InstancedMesh(starHead(), star, PLOTS.length);
  stars.castShadow = true; stars.frustumCulled = false;
  group.add(stars);

  const ground = PLOTS.map(([x, z]) => height(x, z));
  interface Shown { look: Look | null; size: number; want: number; bed: number; wet: number; tilled: boolean; watered: boolean; pop: number }
  const shown: Shown[] = PLOTS.map(() => ({ look: null, size: 0, want: 0, bed: 0, wet: 0, tilled: false, watered: false, pop: 0 }));
  const at = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
  let settled = false;
  function sync(farm: Farm, fresh: boolean) {
    settled = false;
    farm.plots.forEach((plot, i) => {
      const o = shown[i], look = lookOf(plot);
      if (look !== o.look) { o.look = look; o.pop = fresh ? 1 : 0; if (look && fresh) o.size = Math.min(o.size, 0.3); }
      o.want = look ? sizeOf(plot) : 0; o.tilled = plot.tilled; o.watered = plot.wet;
      if (!fresh) { o.size = o.want; o.bed = +plot.tilled; o.wet = +plot.wet; }
    });
  }
  function update(dt: number) {
    if (settled) return;
    settled = true;
    const counts = Object.fromEntries((Object.keys(SHAPES) as Look[]).map(look => [look, 0])) as Record<Look, number>;
    let bright = 0;
    const put = (look: Look, i: number, scale: number, y: number, tall = 1) => meshes[look].setMatrixAt(counts[look]++, m.compose(at.set(PLOTS[i][0], ground[i] + y, PLOTS[i][1]), q.setFromAxisAngle(up, look === 'bed' ? 0 : i * 2.4), s.set(scale, scale * tall, scale)));
    shown.forEach((o, i) => {
      const step = (from: number, to: number, speed: number) => { if (Math.abs(to - from) < 0.004) return to; settled = false; return from + (to - from) * Math.min(1, dt * speed); };
      o.bed = step(o.bed, +o.tilled, 9); o.wet = step(o.wet, +o.watered, 3); o.size = step(o.size, o.want, 5); o.pop = step(o.pop, 0, 4);
      // Beds that are still wild stay under the grass.
      wet.setX(counts.bed, o.wet);
      put('bed', i, 1, -0.03 + (o.bed - 1) * 0.2);
      if (o.bed < 0.98) put('weeds', i, 1 - o.bed, 0);
      if (o.look && o.size > 0.02) {
        const jelly = 1 + Math.sin(o.pop * Math.PI * 3) * o.pop * 0.22;
        put(o.look, i, o.size, 0.075, jelly);
        if (o.look === 'starbloom') stars.setMatrixAt(bright++, m);
      }
    });
    wet.needsUpdate = true;
    for (const look of Object.keys(SHAPES) as Look[]) { meshes[look].count = counts[look]; meshes[look].instanceMatrix.needsUpdate = true; }
    stars.count = bright; stars.instanceMatrix.needsUpdate = true;
  }

  /* Things lying about: wild flowers to pick, eggs in the yard, and what grows in the water. */
  const loose = new THREE.Group();
  const posy = join([...leafy(6, 0.3, 0.07, 0.6, GREENS, 0, 21), ...[[0, 0.44, 0], [0.13, 0.36, 0.06], [-0.12, 0.38, 0.05]].flatMap(([x, y, z]) => [rod(0.01, 0.012, y, '#7ea43f', { move: [x * 0.6, y / 2, z * 0.6] }, 4), ...Array.from({ length: 5 }, (_, k) => ball(0.045, '#a78cf5', { move: [x + Math.cos(k * 1.257) * 0.06, y, z + Math.sin(k * 1.257) * 0.06], scale: [1, 0.5, 1], foot: 0 }, 1)), ball(0.035, '#ffd84d', { move: [x, y + 0.012, z], foot: 0 }, 1)])]);
  const egg = tinted(new THREE.SphereGeometry(0.075, 10, 8).scale(1, 1.25, 1), '#fff3e2', { foot: 0.12 }, 0.02);
  const water = new THREE.Mesh(join([
    ...([[23.9, 11.0], [24.4, 11.35], [24.8, 11.5], [31.2, 10.9], [30.7, 11.3], [31.6, 10.5], [24.0, 7.5], [30.9, 7.3]] as const).flatMap(([x, z], i) => { const r = stream(i + 70); return Array.from({ length: 9 }, () => { const dx = r.between(-0.28, 0.28), dz = r.between(-0.2, 0.2), h = r.between(0.7, 1.35), y = Math.max(height(x + dx, z + dz), WATER - 0.3); return [rod(0.008, 0.014, h, '#7d9446', { turn: [r.between(-0.12, 0.12), 0, r.between(-0.12, 0.12)], move: [x + dx, y + h / 2, z + dz] }, 4), ...(r.next() < 0.5 ? [rod(0.028, 0.028, 0.2, '#6f4524', { move: [x + dx, y + h, z + dz] }, 6)] : [])]; }).flat(); }),
    ...([[25.6, 10.6], [26.2, 10.9], [29.9, 10.3], [30.4, 9.9], [29.6, 10.8], [25.2, 8.0]] as const).flatMap(([x, z], i) => [tinted(new THREE.CircleGeometry(0.24 + (i % 3) * 0.05, 16, 0.4, 5.6).rotateX(-Math.PI / 2), ['#4f8a45', '#5f9a4c'][i % 2], { move: [x, WATER + 0.02, z], turn: [0, i, 0] }), ...(i % 2 ? [] : Array.from({ length: 7 }, (_, k) => tinted(new THREE.ConeGeometry(0.035, 0.15, 4), '#ffd0df', { turn: [0.6, k * 0.9, 0], move: [x + Math.sin(k * 0.9) * 0.05, WATER + 0.08, z + Math.cos(k * 0.9) * 0.05] })))]),
  ]), leaf);
  water.castShadow = true; water.receiveShadow = true;
  group.add(loose, water);
  let key = '';
  function lay(farm: Farm) {
    const want = `${farm.finds.join('|')}/${farm.eggs}`;
    if (want === key) return;
    key = want;
    loose.clear();
    for (const [x, z] of farm.finds) { const mesh = new THREE.Mesh(posy, leaf); mesh.position.set(x, height(x, z), z); mesh.rotation.y = x * 3; mesh.castShadow = true; loose.add(mesh); }
    for (let i = 0; i < farm.eggs; i++) { const mesh = new THREE.Mesh(egg, leaf), x = COOP_AT[0] - 0.55 + (i % 3) * 0.3, z = COOP_AT[1] + 0.3 + Math.floor(i / 3) * 0.25; mesh.position.set(x, height(x, z) + 0.07, z); mesh.rotation.z = i * 0.4; mesh.castShadow = true; loose.add(mesh); }
  }
  return { group, sync: (farm: Farm, fresh: boolean) => { sync(farm, fresh); lay(farm); }, update };
}
