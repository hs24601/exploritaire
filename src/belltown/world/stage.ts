// Belltown in the round: builds the place once, then keeps it in step with the town and draws it.
import * as THREE from 'three';
import { craftMaterial, join, lampMaterial, rod, box, stone } from '../../furrow3d/engine/craft';
import { createFinish, createPlainFinish } from '../../furrow3d/engine/finish';
import { createFlowers, createGrass } from '../../furrow3d/engine/grass';
import { cutout, facing } from '../../furrow3d/engine/kin';
import { createLand, height, setGround } from '../../furrow3d/engine/land';
import { clamp, stream } from '../../furrow3d/engine/noise';
import { buildFor, createPace, report, type Level } from '../../furrow3d/engine/quality';
import { U, readyPaint } from '../../furrow3d/engine/shared';
import { createSky } from '../../furrow3d/engine/sky';
import { createFlame, createSparks } from '../../furrow3d/engine/sparks';
import { createTrees } from '../../furrow3d/engine/trees';
import { createWater } from '../../furrow3d/engine/water';
import { CENTRE, FEW, GOODS, LAND, LOTS, NEIGHBOURS, PLANS, RING_FAR, type Good, type Kind, type Tile } from '../rules/data';
import { BELL, hears, holds, lotsFor, placeAt, spotOf, standing, young, type Place, type Ring, type Town } from '../rules/town';
import type { Beat, Trip } from '../rules/trip';
import type { Arm } from '../rules/wilds';
import { STORE_AT, createCrowd, turnOf } from './crowd';
import { TOWN, WOODS, createBoulders, createPaths } from './place';
import { BELLS, VARIETY, bellShape, greenShape, raisedShape, shapeOf, storeShapes, tentShape, wildShape, type Shape } from './shapes';
import { CAT, DOG } from './kin';
import { createTrail, type Noise, type Trail } from './trail';
import { createView } from './view';

export interface Pictures { hero: THREE.Texture; banks: THREE.Texture; mochi: THREE.Texture; meadow: THREE.Texture; dirt: THREE.Texture; stone: THREE.Texture }
export async function loadPictures(base: string): Promise<Pictures> {
  const loader = new THREE.TextureLoader();
  const get = async (path: string, tile = false) => {
    const texture = await loader.loadAsync(`${base}${path}.webp`);
    texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
    if (tile) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  };
  const kin = async (url: string) => { const texture = await loader.loadAsync(url); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; return texture; };
  const [hero, banks, mochi, meadow, dirt, stoneTile] = await Promise.all([kin(DOG.picture), kin(CAT.picture), get('furrow/v1/mochi-sit'), get('furrow3d/v1/meadow', true), get('furrow3d/v1/dirt', true), get('furrow3d/v1/stone', true)]);
  return { hero, banks, mochi, meadow, dirt, stone: stoneTile };
}

const reachOf = (town: Town) => town.bell + +town.relics.includes('root');
/** How far spring has come. Everyone who joins Hero brings some of it, and every roof after that. */
export const springOf = (town: Town) => clamp(0.36 - 0.075 * Math.max(0, FEW - town.folk.length) + (town.places.filter(p => p.done).length - 2) * 0.026 + (town.bell - 1) * 0.1);
const TONES = ['#ffe9c4', '#ffe9c4', '#d4e6ff', '#ffc24a', '#ff9ad8'], RAINBOW = ['#ff7eb8', '#ffb35c', '#ffe66b', '#8df09a', '#7fc8ff', '#c79bff'];
/** How fast the bell's voice crosses the grass, in tiles a second, and how long one swing there and back takes. */
const VOICE = 9, SWING = 1.7;
const LUMP: Record<Good, string[]> = { food: ['#e58a2e', '#d23b55', '#7fa03c', '#ffd35a'], wood: ['#e0b678', '#c9955a', '#8a5f38'], stone: ['#c9c2b2', '#9aa3b0', '#77808f'] };
const v = new THREE.Vector3();
export interface Pin { el: HTMLElement; at: [x: number, z: number]; up: number }

export function createStage(canvas: HTMLCanvasElement, pictures: Pictures, level: Level, calm: boolean) {
  setGround(TOWN);
  const spec = buildFor(level), pace = createPace(level === 'high', spec.direct ? 1 : 0);
  readyPaint();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: spec.direct, powerPreference: 'high-performance', stencil: false, depth: spec.direct });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), view = createView(calm), finish = spec.direct ? createPlainFinish(renderer) : createFinish(renderer, spec.samples, spec.corners);

  const sky = createSky(spec.shadows), stonework = craftMaterial(0.85), timber = craftMaterial(0), glass = lampMaterial('#ffc067', 0.16);
  const land = createLand({ meadow: pictures.meadow, dirt: pictures.dirt, stone: pictures.stone });
  // Seen from above, the meadow needs fewer blades than it does from among them.
  const grass = createGrass(Math.round(spec.blades * 0.66)), flowers = createFlowers(spec.flowers), trees = createTrees(spec.forest, WOODS), water = createWater(spec.mirror, spec.direct), sparks = createSparks(), flame = createFlame();
  const paths = createPaths(); U.uTrod.value = paths.texture; U.uTrodAt.value.copy(paths.at);
  const solid = (geometry: THREE.BufferGeometry, material: THREE.Material = timber) => { const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; return mesh; };
  scene.add(sky.group, land.group, grass.group, flowers.group, trees.group, water.group, sparks.group, flame, createBoulders(stonework));

  /* ---------- The green: paving, the bell, the store, and Mochi, who rings it ---------- */
  const base = height(...CENTRE), paving = new THREE.Mesh(greenShape(), timber);
  paving.position.set(CENTRE[0], base, CENTRE[1]); paving.receiveShadow = true;
  const heart = new THREE.Group(), bell = solid(bellShape()), hearth = solid(join([...Array.from({ length: 9 }, (_, i) => stone(stream(i + 300), [0.16, 0.12, 0.13], 8).translate(Math.sin(i * 0.698) * 0.46, 0.05, Math.cos(i * 0.698) * 0.46)), ...[0, 1, 2].map(i => rod(0.055, 0.06, 0.8, '#5f3d24', { turn: [1.2, i * 2.1, 0], move: [Math.sin(i * 2.1) * 0.12, 0.14, Math.cos(i * 2.1) * 0.12] }, 7))]));
  heart.position.set(CENTRE[0], base, CENTRE[1]); hearth.position.set(CENTRE[0], height(CENTRE[0], CENTRE[1] + 2) + 0.02, CENTRE[1] + 2); flame.position.copy(hearth.position).setY(hearth.position.y + 0.08);
  const stock = storeShapes(), store = new THREE.Group(); store.position.set(STORE_AT[0], height(...STORE_AT), STORE_AT[1]); store.add(solid(stock.base));
  const piles = Object.fromEntries((['food', 'wood', 'stone'] as Good[]).map(good => [good, stock[good].map(shape => { const mesh = solid(shape); mesh.visible = false; store.add(mesh); return { mesh, shown: 0 }; })])) as Record<Good, { mesh: THREE.Mesh; shown: number }[]>;
  const mochi = cutout(pictures.mochi, [1.75, 1.2], 'mochi'); mochi.mesh.position.set(CENTRE[0] + 1.75, height(CENTRE[0] + 1.75, CENTRE[1] + 0.75), CENTRE[1] + 0.75);
  scene.add(paving, heart, hearth, store, mochi.mesh);
  /* Hero's camp, and what can be gathered by hand until there is a place to work it. */
  const tent = solid(tentShape()), wilds = GOODS.map(good => { const [x, z] = spotOf(LAND[good]), mesh = solid(wildShape(good), good === 'stone' ? stonework : timber); mesh.position.set(x, height(x, z) - 0.02, z); mesh.rotation.y = good === 'wood' ? 0.5 : 0; return { good, mesh }; }), camp = [CENTRE[0] - 2.6, CENTRE[1] + 1.9] as const;
  tent.position.set(camp[0], height(...camp), camp[1]); tent.rotation.y = 0.5; scene.add(tent, ...wilds.map(w => w.mesh));
  /** The camp is struck once there is a roof, and what lies about is cleared when its trade has a place. */
  function pitch(now: Town, fresh: boolean) {
    const gone = (mesh: THREE.Mesh, show: boolean, [x, z]: Tile) => { if (mesh.visible && !show && fresh) sparks.burst('dust', x, height(x, z) + 0.2, z, { n: 16, colours: ['#e0cfa8', '#cdb58a'], size: [0.4, 0.8], speed: 1.4, up: 0.7, spread: 0.8, fall: 0.3, life: [0.6, 1.1] }); mesh.visible = show; };
    gone(tent, !now.places.some(p => p.done || Math.hypot(spotOf(p.lot)[0] - camp[0], spotOf(p.lot)[1] - camp[1]) < 2.5), [...camp]);
    for (const { good, mesh } of wilds) gone(mesh, !now.places.some(p => PLANS[p.kind].makes === good && standing(p) > 0), spotOf(LAND[good]));
  }
  let frame3d: THREE.Mesh | null = null, tower = 0, bellLights: Shape['lights'] = [];
  function hang(level3: number) {
    if (tower === level3) return;
    tower = level3;
    if (frame3d) heart.remove(frame3d);
    const { at, size, shape } = BELLS[level3 - 1], made = shape();
    bellLights = made.lights; frame3d = solid(join(made.pieces)); heart.add(frame3d);
    heart.children.filter(c => c.userData.pane).forEach(c => heart.remove(c));
    if (made.glass) { const pane = new THREE.Mesh(made.glass, glass.material); pane.userData.pane = true; heart.add(pane); }
    bell.position.y = at; bell.scale.setScalar(size); heart.add(bell);
  }

  /* ---------- Everything that has been built, or is being ---------- */
  interface Stood { place: Place; shapes: Shape[]; root: THREE.Group; parts: { mesh: THREE.Mesh; shown: number; want: number }[]; extra: THREE.Object3D[]; heap: THREE.Mesh | null; crops: THREE.Mesh | null; bounce: number; grown: number }
  const built = new Map<number, Stood>(), shapes = new Map<string, Shape>(), wholes = new Map<string, THREE.BufferGeometry>();
  const keyOf = (kind: Kind, lot: number, bellNow: number, level: number) => `${kind}${kind === 'tower' ? bellNow : lot % (VARIETY[kind] ?? 1)}-${level}`;
  /** What one level adds: the building itself, then what goes up on it. */
  const shapeFor = (kind: Kind, lot: number, bellNow: number, level = 1) => { const key = keyOf(kind, lot, bellNow, level), n = lot % (VARIETY[kind] ?? 1); let shape = shapes.get(key); if (!shape) shapes.set(key, shape = level > 1 ? raisedShape(kind, n) : shapeOf(kind, n, bellNow)); return shape; };
  const wholeOf = (kind: Kind, lot: number, bellNow: number, level = 1) => { const key = keyOf(kind, lot, bellNow, level); let g = wholes.get(key); if (!g) wholes.set(key, g = join(shapeFor(kind, lot, bellNow, level).pieces)); return g; };
  const stakes = join([...[[-1.25, -1], [1.25, -1], [1.25, 1], [-1.25, 1]].map(([x, z]) => rod(0.035, 0.045, 0.56, '#c79a62', { move: [x, 0.24, z] }, 5)), ...[-1, 1].flatMap(s => [box(2.5, 0.02, 0.02, '#fff3dc', { move: [0, 0.42, s] }), box(0.02, 0.02, 2, '#fff3dc', { move: [s * 1.25, 0.42, 0] })])]);
  const heapShape = join([...[[-0.12, 0.08, 0], [0.12, 0.08, 0], [0, 0.23, 0]].map(([z, y]) => rod(0.08, 0.08, 0.8, '#8a5a34', { turn: [0, 0, Math.PI / 2], move: [-0.3, y, z] }, 7)), box(0.36, 0.22, 0.28, '#bdb6a8', { move: [0.42, 0.11, 0] }), box(0.3, 0.2, 0.26, '#a8a69e', { turn: [0, 0.3, 0], move: [0.44, 0.32, 0.02] })]);
  const scaffold = join([...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => rod(0.03, 0.035, 1, '#b98d58', { move: [x, 0.5, z] }, 5)), ...[0.42, 0.86].flatMap(y => [box(2.1, 0.02, 0.22, '#c79a62', { move: [0, y, 1] }), box(0.22, 0.02, 2.1, '#c79a62', { move: [y > 0.5 ? 1 : -1, y, 0] })])]);
  function raise(place: Place, bellNow: number): Stood {
    const root = new THREE.Group(), [x, z] = spotOf(place.lot);
    root.position.set(x, height(x, z) + 0.01, z); root.rotation.y = turnOf(place.lot);
    const stood: Stood = { place, shapes: [], root, parts: [], extra: [], heap: null, crops: null, bounce: 0, grown: 1 };
    stand(stood, bellNow);
    if (!place.done) {
      const shape = shapeFor(place.kind, place.lot, bellNow, place.level);
      stood.parts = shape.pieces.map(g => { const mesh = solid(g); mesh.visible = false; root.add(mesh); return { mesh, shown: 0, want: 0 }; });
      if (place.kind !== 'tower' && place.level < 2) stood.extra.push(solid(stakes));
      if (shape.tall > 2.2) { const poles = solid(scaffold), wide = place.kind === 'tower' ? 1.5 : 1.42; poles.scale.set(wide, shape.tall * 0.8, place.kind === 'tower' ? 1.5 : 1.15); stood.extra.push(poles); }
      stood.heap = solid(heapShape); stood.heap.position.set(place.kind === 'tower' ? 2.3 : 1.55, 0, place.kind === 'tower' ? -0.5 : 1.1); stood.heap.rotation.y = 0.5;
      root.add(...stood.extra, stood.heap);
    }
    scene.add(root); built.set(place.lot, stood);
    return stood;
  }
  /** The pieces become one, so a finished town costs little to draw. */
  function stand(stood: Stood, bellNow: number) {
    const { root, place } = stood;
    root.clear(); stood.parts = []; stood.extra = []; stood.heap = null; stood.shapes = [];
    for (let level = 1; level <= standing(place); level++) {
      const shape = shapeFor(place.kind, place.lot, bellNow, level);
      stood.shapes.push(shape); root.add(solid(wholeOf(place.kind, place.lot, bellNow, level)));
      if (shape.glass) root.add(new THREE.Mesh(shape.glass, glass.material));
      if (shape.crops) { stood.crops = solid(shape.crops); root.add(stood.crops); }
    }
  }

  /* ---------- Light after dark: a pool under every lamp, drawn on the grass ---------- */
  const poolGlow = { value: 0 }, pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uGlow: poolGlow }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2. - 1.; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vUv; uniform float uGlow; void main() { float d = length(vUv), a = pow(max(1. - d, 0.), 2.) * uGlow; if (a < .004) discard; gl_FragColor = vec4(vec3(1., .55, .2) * a, 1.); }',
  }), 60);
  pools.count = 0; pools.renderOrder = 3; pools.frustumCulled = false; pools.layers.set(1); scene.add(pools);
  const lamps = Array.from({ length: spec.lamps }, () => { const light = new THREE.PointLight('#ffb35c', 0, 9, 1.6); scene.add(light); return light; });
  let lit: { at: THREE.Vector3; reach: number }[] = [], smokes: THREE.Vector3[] = [];
  const setLights = () => {
    lit = [{ at: v.copy(flame.position).setY(flame.position.y + 0.7).clone(), reach: 6 }, ...bellLights.map(([x, y, z, reach]) => ({ at: new THREE.Vector3(CENTRE[0] + x, base + y, CENTRE[1] + z), reach }))];
    smokes = [];
    for (const { shapes, root } of built.values()) for (const shape of shapes) {
      root.updateMatrixWorld();
      for (const [x, y, z, reach] of shape.lights) lit.push({ at: root.localToWorld(new THREE.Vector3(x, y, z)), reach });
      if (shape.smoke) smokes.push(root.localToWorld(new THREE.Vector3(...shape.smoke)));
    }
    const m = new THREE.Matrix4(); pools.count = Math.min(60, lit.length);
    lit.slice(0, 60).forEach(({ at, reach }, i) => { const r = reach * 0.62; pools.setMatrixAt(i, m.makeScale(r, 1, r).setPosition(at.x, height(at.x, at.z) + 0.12, at.z)); });
    pools.instanceMatrix.needsUpdate = true;
  };

  /* ---------- Lots shown while a plan is in hand ---------- */
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.5, 3.5).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 aHue; varying vec4 vHue; varying vec2 vUv; void main() { vHue = aHue; vUv = uv * 2. - 1.; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec4 vHue; varying vec2 vUv; uniform float uTime; void main() { float d = length(vUv), edge = smoothstep(.70, .76, d) * smoothstep(.88, .82, d), a = edge * .95 + smoothstep(.76, .70, d) * (.16 + .34 * vHue.a); float dash = smoothstep(.0, .25, sin(atan(vUv.y, vUv.x) * 12. + uTime * vHue.a * 3.) + .7); gl_FragColor = vec4(vHue.rgb, a * mix(1., dash, edge * (1. - vHue.a * .0))); }',
  }), LOTS.length + 1);
  const markHue = new THREE.InstancedBufferAttribute(new Float32Array((LOTS.length + 1) * 4), 4); marks.geometry.setAttribute('aHue', markHue);
  marks.visible = false; marks.frustumCulled = false; marks.layers.set(1); marks.renderOrder = 4; scene.add(marks);
  const ghostly = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.72, emissive: '#fff1cc', emissiveIntensity: 0.12 }), ghost = new THREE.Mesh(new THREE.BufferGeometry(), ghostly); ghost.visible = false; scene.add(ghost);
  let planning: Kind | null = null, over = -1;
  const LOTHUE = ['#fff6df', '#fff6df', '#cfe2ff', '#ffc845'];
  function plan(kind: Kind | null, lot = -1) {
    if (planning === kind && over === lot) return;
    planning = kind; over = lot;
    marks.visible = !!kind; ghost.visible = false;
    if (!kind || !town) return;
    const free = lotsFor(town, kind), m = new THREE.Matrix4(), hue = new THREE.Color();
    free.forEach((n, i) => {
      const [x, z] = spotOf(n), needs = hears(town!, n) ? 1 : 2, near = lot >= 0 && lot !== BELL && kind === 'chime' && NEIGHBOURS[lot].includes(n), scale = n === BELL ? 1.5 : placeAt(town!, n) ? 1.32 : 1;
      hue.set(LOTHUE[needs]); marks.setMatrixAt(i, m.makeScale(scale, 1, scale).setPosition(x, height(x, z) + 0.14, z)); markHue.setXYZW(i, hue.r, hue.g, hue.b, n === lot ? 1 : near ? 0.5 : 0);
    });
    marks.count = free.length; marks.instanceMatrix.needsUpdate = markHue.needsUpdate = true;
    if (lot >= 0 && free.includes(lot)) { const [x, z] = spotOf(lot); ghost.geometry = wholeOf(kind, lot, town.bell, (placeAt(town, lot)?.level ?? 0) + 1); ghost.position.set(x, height(x, z) + 0.03, z); ghost.rotation.y = turnOf(lot); ghost.visible = true; }
  }
  /** Where the plan in hand would go under a point of the page. */
  function lotAt(x: number, y: number): number {
    const at = town && view.ground(x, y);
    if (!at) return -1;
    if (planning === 'tower') return Math.hypot(at.x - CENTRE[0], at.z - CENTRE[1]) < 6 ? BELL : -1;
    let best = -1, gap = 2.6;
    for (const n of planning ? lotsFor(town!, planning) : []) { const [lx, lz] = LOTS[n].at, d = Math.hypot(lx - at.x, lz - at.z); if (d < gap) { gap = d; best = n; } }
    return best;
  }

  /* ---------- What happens where work lands ---------- */
  const crowd = createCrowd(pictures, timber, (deed, x, z, good, n) => {
    const y = height(x, z);
    if (deed === 'hammer') sparks.burst('chip', x, y + 0.9, z, { n: 5, colours: LUMP.wood, size: [0.06, 0.12], speed: 1.4, up: 2, spread: 0.3 });
    else if (deed === 'work') { sparks.burst('chip', x, y + 0.4, z, { n: 5, colours: good ? (good === 'food' ? ['#7a4f33', '#94643f', '#8aa545'] : LUMP[good]) : LUMP.wood, size: [0.05, 0.11], speed: 1.4, up: 2.2, spread: 0.2 }); if (good === 'stone') sparks.burst('spark', x, y + 0.5, z, { n: 3, colours: ['#ffd27a'], size: [0.1, 0.2], speed: 2, up: 1.6, life: [0.2, 0.4] }); }
    else if (deed === 'haul' && good) { sparks.burst('spark', x, y + 0.8, z, { n: 4 + (n ?? 0), colours: ['#ffd35a', '#fff0b0'], size: [0.12, 0.26], speed: 0.9, up: 2.2, spread: 0.5, fall: 3, life: [0.5, 0.9] }); if (town) fill(town, true); }
    else if (deed === 'fetch') sparks.burst('dust', x, y + 0.15, z, { n: 3, colours: ['#d8c6a0', '#c4ab80'], size: [0.3, 0.55], speed: 0.7, up: 0.4, spread: 0.5, fall: 0.3, life: [0.5, 0.9] });
  });
  scene.add(crowd.group);
  /* ---------- The road out of town ---------- */
  // Built the first time anyone sets out.
  let trail: Trail | null = null, floats: HTMLElement | null = null, heard: (what: Noise) => void = () => {};
  const road = () => { if (!trail) { trail = createTrail({ pictures, sky, trees, timber, stonework, lamps, spec, calm }); trail.speak(floats); trail.heed(what => heard(what)); if (wide > 2) trail.frame(wide, tall, hidden, brow); } return trail; };
  /** Which of the two is on show. The other one keeps still. */
  function follow(on: boolean) {
    if (on === !!trail?.on) return;
    if (on) { road().enter(true); return; }
    trail!.enter(false); setGround(TOWN); scene.add(sky.group, ...lamps); lamps.forEach(light => light.color.set('#ffb35c')); view.cut(); opened = 0.25; if (town) sync(town, null);
  }

  let town: Town | null = null, clock = 0, power = 1, glow = 0, reach = 1, last = 0, frame = 0, alive = true, wide = 2, tall = 2, hidden = 0, puff = 0, dream = 0, party = 0, opened = 0, drawn = 0, held = false, size = 6;
  const wave = { on: false, to: 0.3 }, waiting: { t: number; run: () => void }[] = [], later = (t: number, run: () => void) => { waiting.push({ t, run }); };
  const minuteOf = (t: Town) => t.day * 1440 + (t.night ? 22.4 * 60 : t.minute);
  /** The store's piles follow what is in it. */
  function fill(now: Town, fresh: boolean) {
    for (const good of ['food', 'wood', 'stone'] as Good[]) { const many = Math.ceil(now.store[good] / holds(now) * piles[good].length); piles[good].forEach((p, i) => { const on = i < many; if (on && !p.mesh.visible) p.shown = fresh ? 0 : 1; p.mesh.visible = on; }); }
  }
  function fireworks(n: number) {
    for (let i = 0; i < n; i++) later(0.7 + i * 0.36 + Math.random() * 0.2, () => {
      const x = CENTRE[0] + (((i * 7) % 11) / 10 - 0.5) * 20, y = 11 + Math.random() * 4, z = -5 - Math.random() * 5, hue = RAINBOW[i % 6];
      sparks.burst('spark', x, y, z, { round: true, n: 80, colours: [hue, hue, '#ffffff'], size: [0.4, 0.75], speed: 5, spread: 0, fall: 1.5, life: [1, 1.9], glow: 1.6 });
      sparks.burst('spark', x, y, z, { round: true, n: 30, colours: ['#fff2c8'], size: [0.3, 0.5], speed: 2.4, spread: 0, fall: 1.3, life: [0.8, 1.4], glow: 1.5 });
    });
  }
  let voice = 0;
  const limits = [0, 0, 0], from = [1, 1, 1];
  /** How far back a streak has drawn the bell. Let go, it swings from there: goal is how wide, sway catches up with it, and it dies away. tone and crew: how strong the best streak was, and who it is for. */
  const pull = { cards: 0, held: 0 }, toll = { sway: 0, goal: 0, phase: 0, strokes: 0, tone: 1, crew: [] as number[] };
  /** One stroke of the bell: a wave over the grass as far as it is heard. The first is the one that sets everyone going. */
  function stroke() {
    const i = voice++ % 3, first = !toll.strokes++;
    from[i] = first ? 0.75 + toll.tone * 0.12 : clamp(toll.sway / 0.6) * 0.5; limits[i] = RING_FAR[Math.min(3, reach) as 1];
    U.uPulse.value[i].set(CENTRE[0], CENTRE[1], 0.6, from[i]); U.uPulseColour.value[i].set(TONES[toll.tone]);
    if (first) {
      const { tone } = toll, y = base + BELLS[tower - 1].at;
      crowd.rouse(toll.crew, VOICE, 1 + (tone - 1) * 0.12); view.nudge();
      sparks.burst('spark', CENTRE[0], y, CENTRE[1], { n: 12 + tone * 14, colours: tone > 3 ? RAINBOW : [TONES[tone], '#ffffff'], size: [0.18, 0.42], speed: 2.8, up: 2.2, spread: 0.3, fall: 2.2, life: [0.7, 1.4] });
      if (tone > 2) for (let k = 0; k < tone * 2; k++) { const a = Math.random() * 6.28, far = 3 + Math.random() * 9; flowers.plant(CENTRE[0] + Math.sin(a) * far, CENTRE[1] + Math.cos(a) * far, tone > 3 ? 6 : 3, 1.3, U.uTime.value + far / VOICE); }
    }
    for (const { place } of built.values()) if (place.kind === 'chime' && place.done) {
      const [x, z] = spotOf(place.lot), d = Math.hypot(x - CENTRE[0], z - CENTRE[1]);
      if (d < limits[i] + 1) later(d / VOICE, () => sparks.burst('spark', x, height(x, z) + 1.7, z, { n: 4, colours: ['#ffe08a', '#fff6d8'], size: [0.1, 0.2], speed: 0.6, up: 0.7, spread: 0.5, fall: 0.5, life: [0.6, 1.1] }));
    }
  }

  /** Each card of a shift draws the bell back a little further, and the line gets ready. now: how strong the streak is. */
  function wind(line: number[], cards: number, now: number) { pull.cards = cards; power = now; crowd.lineUp(line, drawn01(cards)); }
  const drawn01 = (cards: number) => (cards ? 1 - Math.exp(-cards / 14) : 0);
  /** The shift is over: let go. */
  function strike(now: number, crew: number[]) {
    if (!town) return;
    const from = pull.held + toll.sway * Math.cos(toll.phase);
    Object.assign(toll, { sway: from, goal: Math.max(0.3, pull.held) + now * 0.1, phase: 0, strokes: 0, tone: now, crew }); pull.held = pull.cards = 0;
  }
  /** Bring the picture in line with the town. Without a ring it is simply set out as it stands; quiet means the town changed and nobody has done anything. */
  function sync(next: Town, ring: Ring | 'quiet' | null) {
    const before = town, fresh = !!ring && !!before && next.seed === before.seed && Math.abs(minuteOf(next) - minuteOf(before)) < 1500;
    town = next;
    const taller = !!before && fresh && next.bell > before.bell;
    if (!fresh && tower !== next.bell || taller) hang(next.bell);
    for (const [lot, stood] of built) { const now = placeAt(next, lot); if (!now || now.kind !== stood.place.kind || (stood.place.done && !now.done) || (now.level !== stood.place.level && !(now.done && stood.place.done))) { scene.remove(stood.root); built.delete(lot); } }
    for (const place of next.places) {
      const known = built.get(place.lot), stood = known ?? raise(place, next.bell), was = stood.place.done;
      stood.place = place;
      if (place.done) { if (!was || stood.shapes.length < place.level) stand(stood, next.bell); if (!was && fresh) stood.bounce = 1; }
      else {
        const share = place.work / place.need.work, all = place.need.wood + place.need.stone;
        stood.parts.forEach((part, i) => { part.want = share > 0 && share * stood.parts.length >= i ? 1 : 0; if (!fresh) part.shown = part.want; });
        const spare = clamp((place.wood + place.stone) / all - share); stood.heap!.visible = spare > 0.02; stood.heap!.scale.setScalar(0.55 + spare * 0.9);
      }
    }
    pitch(next, fresh);
    size = !next.places.length && young(next) ? 0 : next.places.reduce((most, { lot }) => (lot === BELL ? most : Math.max(most, Math.hypot(LOTS[lot].at[0] - CENTRE[0], LOTS[lot].at[1] - CENTRE[1]))), 4.8);
    paths.draw(next.places.filter(p => p.lot !== BELL).map(({ lot, done }) => ({ at: spotOf(lot), worn: done ? 1 : 0 })));
    crowd.sync(next, fresh); fill(next, fresh); setLights();
    if (!fresh) {
      clock = minuteOf(next); U.uSpring.value = U.uNext.value = wave.to = springOf(next); wave.on = false; U.uWave.value.z = -10; U.uWaveGlow.value = 0;
      waiting.length = 0; reach = reachOf(next); toll.sway = toll.goal = 0; view.cut();
      return;
    }
    reach = reachOf(next);
    // A step of the shift gives people more to do; what they are at already goes on.
    if (ring !== 'quiet') for (const act of ring.acts) {
      crowd.act(act);
      if (act.deed === 'haul' && act.good === 'food') { const stood = built.get(act.lot); if (stood) stood.grown = Math.min(stood.grown, 0.7); }
    }
    // Someone has found what they love, or has something new to wear, or a new friend: a little light where they stand.
    if (ring !== 'quiet') ring.life.forEach(({ who, kind, n }, i) => later(0.25 + i * 0.22, () => {
      const colours = kind === 'pal' ? ['#ff9ab8', '#ffd0dc', '#fff3dc'] : kind === 'skill' ? ['#ffd76a', '#fff6d8'] : RAINBOW;
      for (const id of kind === 'pal' ? [who, n] : [who]) { const at = crowd.where(id); if (!at) continue; crowd.hop(id); sparks.burst('spark', at.x, at.y + 1.5, at.z, { n: kind === 'love' ? 18 : 9, colours, size: [0.12, 0.28], speed: 1.1, up: 1.7, spread: 0.35, fall: 1.4, life: [0.7, 1.4] }); }
    }));
    // Someone has joined Hero. The others look up, and spring comes up the road with them.
    if (young(before!) && next.folk.length > before!.folk.length) {
      swell([17.2, 14], 5); later(1.5, () => crowd.cheer()); if (!view.busy) view.show({ x: CENTRE[0], z: CENTRE[1] + 3.2, turn: 0.12, tilt: 0.36, far: 14.5, lift: 0.9 }, 2.6, 0.03);
      for (let i = 0; i < 7; i++) later(0.1 + i * 0.14, () => sparks.burst('petal', 17.3, 1.5, 16.5 - i * 0.9, { n: 4, colours: ['#ffd7e0', '#fff1ee', '#ffe9a8'], size: [0.1, 0.16], speed: 0.9, up: 1, spread: 1.1, life: [1.2, 2.2] }));
    }
    const opening = next.places.filter(p => p.done && before!.places.some(o => o.lot === p.lot && !o.done));
    for (const { lot } of opening) {
      const [x, z] = spotOf(lot), y = height(x, z);
      sparks.burst('spark', x, y + 1.3, z, { n: 46, colours: RAINBOW, size: [0.18, 0.4], speed: 2.8, up: 3.8, spread: 0.7, fall: 3, life: [0.8, 1.6] });
      sparks.burst('dust', x, y + 0.1, z, { n: 20, colours: ['#e0cfa8', '#cdb58a'], size: [0.4, 0.9], speed: 2, up: 0.6, spread: 1.1, fall: 0.3, life: [0.7, 1.2] });
      flowers.plant(x, z, 14, 3, U.uTime.value + 0.3); swell([x, z], 4);
      if (!taller && !view.busy) view.show({ x: CENTRE[0] + (x - CENTRE[0]) * 0.55, z: CENTRE[1] + (z - CENTRE[1]) * 0.55 + 0.6, turn: clamp((CENTRE[0] - x) * 0.03, -0.25, 0.25), tilt: 0.42, far: 15.5, lift: 1 }, 2.2, 0.05);
    }
    if (taller) {
      swell(CENTRE, 6); Object.assign(toll, { goal: 0.7, strokes: Math.max(1, toll.strokes), tone: 4 }); crowd.cheer(); fireworks(next.bell === 3 ? 18 : 6); party = next.bell === 3 ? 7 : 2.5;
      sparks.burst('spark', CENTRE[0], base + BELLS[next.bell - 1].at, CENTRE[1], { n: 120, colours: RAINBOW, size: [0.22, 0.5], speed: 5, up: 3, spread: 1, fall: 3, life: [1, 2] });
      sparks.burst('dust', CENTRE[0], base + 0.1, CENTRE[1], { n: 50, colours: ['#e0cfa8', '#cdb58a'], size: [0.5, 1.2], speed: 3.4, up: 0.8, spread: 1.4, fall: 0.3, life: [0.9, 1.6] });
      view.show({ x: CENTRE[0], z: CENTRE[1], turn: -0.5, tilt: next.bell === 3 ? 0.1 : 0.17, far: next.bell === 3 ? 21 : 15, lift: next.bell === 3 ? 4.6 : 3 }, next.bell === 3 ? 7 : 3.6, 0.14);
    } else if (!wave.on && !opening.length && springOf(next) !== U.uNext.value) U.uSpring.value = U.uNext.value = springOf(next);
    if (before!.night && !next.night && next.folk.length > before!.folk.length) for (let i = 0; i < 8; i++) later(0.2 + i * 0.1, () => sparks.burst('petal', 17.4, 1.8, 18 - i * 0.7, { n: 3, colours: ['#ffd7e0', '#fff1ee', '#ffe9a8'], size: [0.1, 0.16], speed: 0.8, up: 1, spread: 1.2, life: [1.2, 2.2] }));
    if (next.night && !before!.night) sparks.burst('spark', flame.position.x, flame.position.y + 0.4, flame.position.z, { n: 30, colours: ['#ffb347', '#ff7a2a', '#ffe08a'], size: [0.08, 0.18], speed: 0.9, up: 2.6, spread: 0.2, fall: -0.4, life: [0.9, 1.8] });
  }
  /** A wave of spring runs out from here. */
  function swell([x, z]: Tile, soft: number) { wave.on = true; wave.to = springOf(town!); U.uSpring.value = U.uNext.value; U.uNext.value = wave.to; U.uWave.value.set(x, z, 0, soft); }

  function update(dt: number) {
    if (!town) return;
    if (trail?.on) { waiting.length = 0; trail.update(dt, U.uTime.value += dt); return; }
    const time = U.uTime.value += dt, ease = (k: number) => Math.min(1, dt * k);
    for (let i = waiting.length - 1; i >= 0; i--) if ((waiting[i].t -= dt) <= 0) waiting.splice(i, 1)[0].run();
    const want = minuteOf(town);
    clock += (want - clock) * (1 - Math.exp(-dt * 2.1)); if (Math.abs(want - clock) < 0.3) clock = want;
    const hour = ((clock % 1440) + 1440) % 1440 / 60;
    glow += ((power - 1) / 3 - glow) * ease(2.4);
    U.uStreak.value = glow; U.uStreakColour.value.set(TONES[power]); U.uWet.value = 0;
    U.uWind.value = 0.8 + glow * 0.5 + Math.sin(time * 0.21) * 0.18;
    if (wave.on) { const w = U.uWave.value; w.z += dt * (4.5 + w.z * 0.55); U.uWaveGlow.value = clamp(1.4 - w.z / 30); if (w.z > 62) { wave.on = false; U.uSpring.value = U.uNext.value = wave.to; w.z = -10; U.uWaveGlow.value = 0; } }
    U.uPulse.value.forEach((p, i) => { if (p.w > 0) { p.z += dt * VOICE; p.w = p.z > limits[i] + 1 ? 0 : from[i] * clamp((limits[i] + 1 - p.z) / 3.2); } });
    // A faint ring on the grass shows how far the bell carries.
    const line = U.uLine.value, far = RING_FAR[Math.min(3, reach) as 1]; line.x = CENTRE[0]; line.y = CENTRE[1]; line.z += (far - line.z) * ease(3.2); line.w += ((town.night ? 0 : 0.2 + glow * 0.22) - line.w) * ease(2);
    U.uHero.value.set(CENTRE[0], base, CENTRE[1]);

    /* The bell swings on its beam. */
    // A streak draws it back while the last ring dies away; let go, it swings through and is heard at the bottom of each swing.
    toll.goal *= Math.exp(-dt / 2.1); if (toll.goal < 0.025) toll.goal = 0;
    toll.sway += (toll.goal - toll.sway) * ease(9);
    pull.held += ((pull.cards ? 0.1 + 0.52 * drawn01(pull.cards) : 0) * clamp(1 - toll.sway * 4) - pull.held) * ease(4);
    const before = Math.cos(toll.phase); toll.phase += dt * 6.283 / SWING; const now = Math.cos(toll.phase);
    bell.rotation.z = pull.held * (1 + Math.sin(time * 23) * 0.012) + now * toll.sway;
    if (toll.sway > 0.05 && Math.sign(now) !== Math.sign(before)) stroke();
    const heave = Math.min(1, pull.held * 1.7) * 0.13 + (0.5 + 0.5 * now) * Math.min(1, toll.sway * 3) * 0.07, breath = Math.sin(time * 1.6) * 0.012;
    mochi.uniforms.uSize.value.set(1.75 * (1 + heave * 0.6 + breath * 0.4), 1.2 * (1 - heave + breath)); mochi.uniforms.uAura.value = 0;

    view.update(dt, time, size, !!planning, town.night);
    facing.value = view.turn;
    // Nothing here hides the one thing you are following, so nothing thins out.
    U.uFocus.value.copy(view.focus).setY(100);
    sky.update(hour, 0, v.set(CENTRE[0], 0, CENTRE[1] + 1).lerp(view.focus, 0.5), Math.floor(clock / 1440));
    // Drawing back to see the whole town should not bury it in the air between.
    const clear = Math.min(1, 20 / view.camera.position.distanceTo(view.focus));
    U.uAir.value *= clear; U.uMist.value *= clear ** 3;
    const night = sky.state.night, dusk = clamp(night + (hour > 12 ? clamp((hour - 18.4) / 1.4) : clamp((6.7 - hour) / 1.2)) * 0.8);
    glass.glow.value = glass.day + dusk * 3.4; poolGlow.value = dusk * (0.36 + Math.sin(time * 7) * 0.012); pools.visible = dusk > 0.02;
    dream += ((town.night ? 0.7 : 0) - dream) * ease(1.5);

    for (const stood of built.values()) {
      const { parts, root, crops } = stood;
      for (const part of parts) {
        if (part.shown === part.want) { part.mesh.visible = part.want === 1; continue; }
        part.shown = part.want ? Math.min(1, part.shown + dt * 2.8) : 0;
        const k = 1 - (1 - part.shown) ** 3, spring = Math.sin(part.shown * Math.PI) * 0.12;
        part.mesh.visible = part.shown > 0; part.mesh.position.y = (1 - k) * 1.4; part.mesh.scale.set(k + spring, k - spring * 0.6, k + spring);
      }
      if (stood.bounce > 0) { stood.bounce = Math.max(0, stood.bounce - dt * 2.4); const b = Math.sin(stood.bounce * 9) * stood.bounce * 0.12; root.scale.set(1 + b * 0.5, 1 - b, 1 + b * 0.5); }
      if (crops && stood.grown !== crops.scale.y) { stood.grown = Math.min(1, stood.grown + dt * 0.22); crops.scale.set(1, stood.grown, 1); }
    }
    for (const good of ['food', 'wood', 'stone'] as Good[]) for (const p of piles[good]) if (p.shown < 1 && p.mesh.visible) { p.shown = Math.min(1, p.shown + dt * 3); const t = p.shown; p.mesh.position.y = (1 - t) ** 2 * 0.8; p.mesh.scale.y = 1 + Math.sin(t * Math.PI) * 0.2; }
    trees.update(dt, time); crowd.update(dt, time); grass.update(view.camera.position, pace.now.grass);

    puff -= dt;
    if (puff <= 0) {
      puff = 0.2;
      for (const s of smokes) if (Math.random() < 0.3) sparks.burst('smoke', s.x, s.y, s.z, { n: 1, colours: ['#e8e4e0', '#cfcac6'], size: [0.22, 0.38], speed: 0.1, up: 0.75, spread: 0.03, fall: -0.4, life: [2.2, 3.4] });
      if (Math.random() < 0.5) sparks.burst('smoke', water.falls.x, water.falls.y, water.falls.z, { n: 1, colours: ['#f2f8ff'], size: [0.4, 0.8], speed: 0.4, up: 0.5, spread: 0.5, fall: 0.2, life: [1.2, 2] });
      if (dusk > 0.3) sparks.burst('spark', flame.position.x, flame.position.y + 0.6, flame.position.z, { n: 1, colours: ['#ffb347', '#ff7a2a'], size: [0.06, 0.12], speed: 0.35, up: 1.2, spread: 0.14, fall: -0.7, life: [0.8, 1.6] });
      if (Math.random() < 0.12) water.ripple(30.4 + (Math.random() - 0.5) * 5, 0.6 + (Math.random() - 0.5) * 2.6);
    }
    flame.scale.setScalar(0.5 + dusk * 0.75); flame.visible = true;
    sparks.update(dt);
    const near = dusk > 0.02 ? [...lit].sort((a, b) => a.at.distanceToSquared(view.focus) - b.at.distanceToSquared(view.focus)) : [];
    lamps.forEach((light, i) => { const lamp = near[i]; light.intensity = lamp ? dusk * lamp.reach * (2 + Math.sin(time * 9 + i * 3) * 0.12) : 0; if (lamp) { light.position.copy(lamp.at); light.distance = lamp.reach * 2; } });
    party = Math.max(0, party - dt); opened = Math.min(1, opened + dt * 0.9);
  }
  function draw() {
    if (!town) return;
    renderer.info.reset();
    // three.js skips what moved in a crowd on the frame after shadows were drawn, because its own frame count has not turned over yet. Turn it over here.
    renderer.info.render.frame++;
    const { mirror, shade } = pace.now;
    if (trail?.on) { renderer.shadowMap.needsUpdate = drawn++ % shade === 0; finish.render(trail.scene, trail.camera, trail.tone(), spec.corners && pace.now.corners); return; }
    water.reflect(mirror ? Math.min(2, shade) : 0);
    renderer.shadowMap.needsUpdate = drawn++ % shade === 0;
    finish.render(scene, view.camera, { lift: sky.state.lift * (1 + party * 0.015), focus: view.camera.position.distanceTo(view.focus), dream, warm: glow * 0.5, fade: calm ? 1 : opened }, spec.corners && pace.now.corners);
  }
  const pins = new Set<Pin>();
  /** Words never climb behind the head of the page. */
  let brow = 0;
  function pinAll() {
    if (trail?.on) { for (const { el } of pins) el.style.visibility = 'hidden'; return; }
    for (const { el, at, up } of pins) {
      v.set(at[0], height(at[0], at[1]) + up, at[1]).project(view.camera);
      let x = (v.x + 1) / 2 * wide;
      // Words beside the edge of the page slide in just far enough to be read; what is out of sight stays out.
      if (x > 0 && x < wide && (x < 170 || x > wide - 170)) { const half = ((el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0) / 2 + 6; x = clamp(x, half, Math.max(half, wide - half)); }
      el.style.transform = `translate(${x.toFixed(1)}px, ${Math.max((1 - v.y) / 2 * tall, brow).toFixed(1)}px)`; el.style.visibility = v.z < 1 ? 'visible' : 'hidden';
    }
  }
  function resize(w: number, h: number, covered: number) {
    if (w < 2 || h < 2) return;
    wide = w; tall = h; hidden = covered; brow = Math.max(72, h * 0.1) + (w <= 640 ? 34 : 0);
    const ratio = Math.min(devicePixelRatio || 1, spec.sharp) * pace.now.sharp;
    report.wide = Math.round(w * ratio); report.tall = Math.round(h * ratio);
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); finish.resize(report.wide, report.tall);
    view.size(w, h, covered, brow + 40); sparks.resize(h * ratio, view.camera.fov); trail?.frame(w, h, covered, brow);
  }
  /** One frame by hand; tests use this. */
  function step(dt: number) { update(dt); draw(); pinAll(); }
  function tick(at: number) {
    if (!alive) return;
    frame = requestAnimationFrame(tick);
    if (held) { last = at; return; }
    if (last && at - last < 11.5) return;
    const dt = last ? (at - last) / 1000 : 0.016;
    last = at;
    if (pace.frame(dt)) resize(wide, tall, hidden);
    step(Math.min(0.05, dt));
  }
  return {
    sync, wind, strike, nod: crowd.nod, resize, step, update, view, scene, plan, lotAt, plain: spec.direct, follow, road,
    /** What the last beat on the road did, or nothing to set it out as it stands. */
    travel(trip: Trip, now: Town, beats: Beat[] | null) { const way = road(); if (beats) way.play(trip, now, beats); else way.sync(trip, now); },
    lift(arm: Arm, who?: number) { if (town) trail?.nod(arm, town, who); }, horn() { trail?.horn(); }, pinFoe: (el: HTMLElement, at: number, ours = false) => road().pin(el, at, ours), speak(el: HTMLElement | null) { floats = el; trail?.speak(el); },
    /** Told of every sound on the road at the moment it is made. */ heed(to: (what: Noise) => void) { heard = to; },
    /** Turning and closing in goes to whichever of the two is on show. */
    look: { grab(on: boolean) { (trail?.on ? trail.view : view).grab(on); }, drag(dx: number, dy: number) { (trail?.on ? trail.view : view).drag(dx, dy); }, zoom(by: number, x?: number, y?: number) { if (trail?.on) trail.view.zoom(by); else view.zoom(by, x, y); }, home() { (trail?.on ? trail.view : view).home(); } },
    start() { frame = requestAnimationFrame(tick); },
    hold(still: boolean) { held = still; },
    pin(p: Pin) { pins.add(p); pinAll(); return () => { pins.delete(p); }; },
    /** Where on the page a lot is. */
    where(lot: number): [number, number] { const [x, z] = spotOf(lot); v.set(x, height(x, z), z).project(view.camera); return [(v.x + 1) / 2 * wide, (1 - v.y) / 2 * tall]; },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, clock, spring: U.uNext.value }),
    dispose() { alive = false; cancelAnimationFrame(frame); finish.dispose(); renderer.dispose(); },
  };
}
export type Stage = ReturnType<typeof createStage>;
