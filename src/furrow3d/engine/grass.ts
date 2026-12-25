// The meadow: blades that bend in the wind and part around the farmer, and flowers that open as spring arrives.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bumps, layered, stream } from './noise';
import { MEADOW, ground, height, lushness, sampled } from './land';
import { shape } from './quality';
import { paint } from './shared';

/** Bends a stalk: gusts roll across the meadow, and the farmer pushes what they walk through. */
export const BEND = /* glsl */`
vec2 bendAt(vec2 p, float loose) {
  float gust = texture2D(uPaint, p * .021 - vec2(uTime * .035, uTime * .011)).r, flick = texture2D(uPaint, p * .19 - uTime * .11).g - .5;
  vec2 lean = vec2(.75, .28) * ((gust - .36) * 1.25 + flick * .28) * uWind * loose;
  vec2 away = p - uHero.xz; float gap = length(away);
  return lean + away / max(gap, .05) * smoothstep(.85, .1, gap) * .75;
}`;

const CHUNK = 7;

function blade() {
  const position: number[] = [], index: number[] = [], rows = shape.coarse ? 2 : 4;
  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 0.25), w = (1 - t * 0.55) * (r === rows - 1 ? 0.62 : 1);
    position.push(-w, t, 0, w, t, 0);
    if (r) { const i = r * 2; index.push(i - 2, i - 1, i, i - 1, i + 1, i); }
  }
  position.push(0, 1, 0);
  const last = rows * 2;
  index.push(last - 2, last - 1, last);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setIndex(index);
  return geometry;
}

export function createGrass(perTile: number) {
  const group = new THREE.Group();
  const material = paint(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: 'grass', soft: true,
    vertexHead: `attribute vec4 aSpot; attribute vec4 aKind; varying float vTip; varying float vHue; ${BEND}`,
    normal: 'objectNormal = normalize(vec3((aKind.y - .5) * .5, 1., (aKind.z - .5) * .5));',
    vertex: /* glsl */`
      vec2 spot = aSpot.xz; float s = springAt(spot), snow = snowAt(spot, 1.);
      float tall = aKind.x * mix(.42, 1., smoothstep(.05, .75, s)) * (1. - snow) * (1. - smoothstep(.12, .5, trodAt(spot)));
      float turn = aSpot.w, wide = .021 + .012 * aKind.w; float t = position.y;
      vec2 side = vec2(cos(turn), sin(turn));
      vec2 lean = (vec2(-side.y, side.x) * (aKind.y - .35) * .8 + bendAt(spot, .8)) ;
      float droop = t * t;
      vec3 q = vec3(position.x * wide * side.x, 0., position.x * wide * side.y);
      q.xz += lean * droop * tall; q.y = tall * (t - .22 * droop * min(dot(lean, lean), 1.6));
      transformed = q + aSpot.xyz; vTip = t; vHue = aKind.z;`,
    head: `varying float vTip; varying float vHue; ${MEADOW}`,
    colour: /* glsl */`
      vec3 base = meadow(vWorld.xz); float s = springAt(vWorld.xz);
      vec3 tip = base * mix(vec3(1.5, 1.4, 1.15), vec3(1.62, 1.5, .95), s) + vec3(.035, .04, .0);
      diffuseColor.rgb = mix(base * .42, tip, pow(vTip, .85)) * (.84 + .32 * vHue);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.52, .47, .24) * (.6 + .6 * vTip), step(.93, vHue) * .7);`,
    light: /* glsl */`
      // Low sun shines through the blades.
      vec3 ray = normalize(vWorld - cameraPosition);
      float through = pow(max(dot(ray, uSun), 0.), 3.) * vTip * vTip;
      outgoingLight += diffuseColor.rgb * sun * through * 1.7 + diffuseColor.rgb * uSunColour * through * .16;
      outgoingLight += stirred(vWorld.xz) * (.3 + .7 * vTip);`,
  });
  const chunks: { mesh: THREE.Mesh; all: number; x: number; z: number }[] = [];
  const AREA = ground.meadow, base = blade(), r = stream(11), grown = sampled(lushness, AREA.x0, AREA.z0, AREA.x1 + CHUNK, AREA.z1 + CHUNK), level = sampled(height, AREA.x0, AREA.z0, AREA.x1 + CHUNK, AREA.z1 + CHUNK);
  for (let cz = AREA.z0; cz < AREA.z1; cz += CHUNK) for (let cx = AREA.x0; cx < AREA.x1; cx += CHUNK) {
    const spots: number[] = [], kinds: number[] = [];
    // Closer to the farm the meadow is thicker; the far edges need fewer blades.
    const mid = Math.hypot(Math.max(0, Math.abs(cx + CHUNK / 2 - 17) - 17), Math.max(0, Math.abs(cz + CHUNK / 2 - 7) - 8));
    const tries = Math.round(CHUNK * CHUNK * perTile / (1 + mid * 0.09));
    for (let i = 0; i < tries; i++) {
      const x = cx + r.next() * CHUNK, z = cz + r.next() * CHUNK, lush = grown(x, z);
      if (r.next() > lush * 1.08) continue;
      const clump = layered(x * 0.45, z * 0.45, 2, 61);
      spots.push(x, level(x, z) - 0.015, z, r.next() * Math.PI * 2);
      kinds.push((0.16 + clump * 0.36 + r.next() * 0.12) * (0.45 + lush * 0.55), r.next(), r.next(), r.next());
    }
    if (!spots.length) continue;
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = base.index; geometry.attributes.position = base.attributes.position; geometry.attributes.normal = base.attributes.normal;
    geometry.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spots), 4));
    geometry.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(kinds), 4));
    geometry.instanceCount = spots.length / 4;
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx + CHUNK / 2, height(cx + CHUNK / 2, cz + CHUNK / 2), cz + CHUNK / 2), CHUNK * 0.95);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.layers.set(1);
    group.add(mesh);
    chunks.push({ mesh, all: spots.length / 4, x: cx + CHUNK / 2, z: cz + CHUNK / 2 });
  }
  /** Far off, fewer blades will do. share thins the whole meadow on slower machines. */
  function update(eye: THREE.Vector3, share: number) {
    for (const { mesh, all, x, z } of chunks) {
      const far = Math.hypot(x - eye.x, z - eye.z);
      (mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.ceil(all * share * THREE.MathUtils.clamp(1.45 - far / 34, 0.22, 1));
    }
  }
  return { group, update };
}

/* ---------- Flowers ---------- */
/** A stalk with an open face. The colour of the petals comes from the instance. */
function flowerShape(petals: number, long: number, cup: number) {
  const parts: THREE.BufferGeometry[] = [];
  const shade = (geometry: THREE.BufferGeometry, petal: number, eye = 0) => {
    const n = geometry.attributes.position.count;
    geometry.setAttribute('aPart', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [petal, eye]).flat(), 2));
    geometry.deleteAttribute('uv');
    return geometry.index ? geometry.toNonIndexed() : geometry;
  };
  parts.push(shade(new THREE.CylinderGeometry(0.008, 0.012, 1, 3, 2, true).translate(0, 0.5, 0), 0));
  for (let i = 0; i < 2; i++) parts.push(shade(new THREE.PlaneGeometry(0.05, 0.4, 1, 2).translate(0, 0.2, 0).rotateX(0.6).rotateY(i * 3 + 0.6), 0));
  for (let i = 0; i < petals; i++) {
    const petal = new THREE.PlaneGeometry(long * (4.6 / petals), long, shape.coarse ? 1 : 2, shape.coarse ? 1 : 2), p = petal.attributes.position;
    for (let v = 0; v < p.count; v++) { const t = p.getY(v) / long + 0.5; p.setX(v, p.getX(v) * Math.sin(Math.PI * (0.2 + t * 0.66))); p.setZ(v, Math.sin(t * Math.PI) * -0.012); }
    petal.translate(0, long / 2 + 0.008, 0).rotateX(-Math.PI / 2 + cup).rotateY((i / petals) * Math.PI * 2).translate(0, 1, 0);
    petal.computeVertexNormals();
    parts.push(shade(petal, 1));
  }
  parts.push(shade(new THREE.SphereGeometry(long * 0.3, 6, 4).scale(1, 0.6, 1).translate(0, 1.012, 0), 1, 1));
  return mergeGeometries(parts.map(part => { part.deleteAttribute('uv'); return part; }))!;
}
const FLOWERS = [
  { petals: 7, long: 0.075, cup: 0.15, colours: ['#fffaf0', '#fff4dc'], eye: '#f3b01c' },
  { petals: 5, long: 0.07, cup: 0.75, colours: ['#f6c62c', '#ffd84d'], eye: '#d98a12' },
  { petals: 5, long: 0.08, cup: 0.4, colours: ['#f08fb4', '#f7b3cb', '#e86f9c'], eye: '#fbe38a' },
  { petals: 6, long: 0.066, cup: 0.9, colours: ['#8d7bea', '#a995f5', '#6f8df0'], eye: '#ffe9a0' },
] as const;

function flowerMaterial(eye: string, live: boolean) {
  return paint(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: live ? 'flower-live' : 'flower', soft: true,
    uniforms: { uEye: { value: new THREE.Color(eye) } },
    vertexHead: `attribute vec2 aPart; attribute vec4 aSpot; attribute vec4 aTint; varying vec3 vPart; varying vec3 vTint; ${BEND}`,
    normal: 'objectNormal = normalize(mix(vec3(0., 1., 0.), objectNormal, .35));',
    // Each opens at its own moment as spring passes over it; the ones the farmer leaves behind open when they are planted.
    vertex: /* glsl */`
      ${live ? 'float open = aTint.w < 0. ? 0. : smoothstep(0., 1., (uTime - aTint.w) * 1.8); open += sin(open * 3.1416) * .35;'
    : 'float s = springAt(aSpot.xz); float open = smoothstep(aTint.w, aTint.w + .09, s); open += sin(open * 3.1416) * .3;'}
      open *= 1. - smoothstep(.1, .35, trodAt(aSpot.xz)); float tall = (.2 + .22 * fract(aSpot.w * 7.3)) * open; float a = aSpot.w * 6.283;
      vec3 q = position; float head = step(.98, q.y); q.xz *= mix(1., open * 1.25, head) ;
      q.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * q.xz;
      q.y = q.y > .98 ? tall + (q.y - 1.) * open : q.y * tall;
      vec2 lean = bendAt(aSpot.xz, .62); q.xz += lean * tall * pow(clamp(position.y, 0., 1.), 1.6);
      transformed = open < .01 ? vec3(0., -9., 0.) : q + aSpot.xyz; vPart = vec3(aPart, position.y); vTint = aTint.rgb;`,
    head: 'varying vec3 vPart; varying vec3 vTint; uniform vec3 uEye;',
    colour: 'diffuseColor.rgb = mix(vec3(.13, .26, .05) * (.5 + .7 * vPart.z), mix(vTint, uEye, vPart.y), vPart.x);',
    light: 'outgoingLight += diffuseColor.rgb * uSunColour * pow(max(dot(normalize(vWorld - cameraPosition), uSun), 0.), 3.) * .35 * vPart.x;',
  });
}
const LIVE = 260;

export function createFlowers(count: number) {
  const AREA = ground.meadow, group = new THREE.Group(), r = stream(23), colour = new THREE.Color();
  const spots = FLOWERS.map((): number[] => []), tints = FLOWERS.map((): number[] => []);
  for (let tries = 0, made = 0; tries < count * 14 && made < count; tries++) {
    const x = AREA.x0 + 3 + r.next() * (AREA.x1 - AREA.x0 - 6), z = AREA.z0 + 2 + r.next() * (AREA.z1 - AREA.z0 - 7);
    // They grow in drifts, each drift mostly one kind.
    const drift = bumps(x * 0.33, z * 0.33, 71), lush = lushness(x, z);
    if (lush < 0.35 || r.next() > (drift - 0.38) * 2.4) continue;
    const kind = r.next() < 0.22 ? Math.floor(r.next() * 4) : Math.floor(bumps(x * 0.12, z * 0.12, 90) * 3.999);
    colour.set(r.pick(FLOWERS[kind].colours));
    spots[kind].push(x, height(x, z) - 0.01, z, r.next());
    tints[kind].push(colour.r, colour.g, colour.b, 0.2 + 0.72 * r.next() ** 0.8);
    made++;
  }
  const live: { spot: THREE.InstancedBufferAttribute; tint: THREE.InstancedBufferAttribute; next: number; mesh: THREE.Mesh }[] = [];
  FLOWERS.forEach((kind, i) => {
    const shape = flowerShape(kind.petals, kind.long, kind.cup);
    for (const planted of [false, true]) {
      const geometry = new THREE.InstancedBufferGeometry();
      geometry.attributes = { ...shape.attributes };
      const spot = new THREE.InstancedBufferAttribute(planted ? new Float32Array(LIVE * 4) : new Float32Array(spots[i]), 4);
      const tint = new THREE.InstancedBufferAttribute(planted ? new Float32Array(LIVE * 4).fill(-1) : new Float32Array(tints[i]), 4);
      geometry.setAttribute('aSpot', spot); geometry.setAttribute('aTint', tint);
      geometry.instanceCount = spot.count;
      const mesh = new THREE.Mesh(geometry, flowerMaterial(kind.eye, planted));
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.layers.set(1);
      group.add(mesh);
      if (planted) { mesh.visible = false; live.push({ spot, tint, next: 0, mesh }); }
    }
  });
  /** Flowers a strong streak leaves along the way. */
  function plant(x: number, z: number, n: number, spread: number, now: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, far = Math.sqrt(Math.random()) * spread, px = x + Math.cos(a) * far, pz = z + Math.sin(a) * far;
      if (lushness(px, pz) < 0.25) continue;
      const kind = Math.floor(Math.random() * 4), to = live[kind], at = to.next++ % LIVE;
      colour.set(FLOWERS[kind].colours[Math.floor(Math.random() * FLOWERS[kind].colours.length)]);
      to.spot.setXYZW(at, px, height(px, pz) - 0.01, pz, Math.random());
      to.tint.setXYZW(at, colour.r, colour.g, colour.b, now + far * 0.25 + Math.random() * 0.2);
      to.spot.needsUpdate = to.tint.needsUpdate = true;
      to.mesh.visible = true;
    }
  }
  return { group, plant };
}
