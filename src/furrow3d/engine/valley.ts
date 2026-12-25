// The valley: builds everything once, then keeps it in step with the farm and draws it.
import * as THREE from 'three';
import { BANKS, HOME, PLOTS, POND, PROJECTS, ROCKS, ROCK_HP, TREES, type Power, type Tile } from '../../furrow/rules/data';
import { goal } from '../../furrow/rules/brain';
import { has, type Farm } from '../../furrow/rules/farm';
import type { Beat, Verb } from '../../furrow/rules/work';
import { createBuildings, createStall, type Lamp } from './buildings';
import { createCamera } from './camera';
import { createCrags, createDen, craftMaterial, join, stone } from './craft';
import { createCreatures } from './creatures';
import { createCrops } from './crops';
import { createFinish, createPlainFinish } from './finish';
import { createFlowers, createGrass } from './grass';
import { Walker, createFolk, facing } from './kin';
import { createLand, height } from './land';
import { clamp, stream } from './noise';
import { buildFor, createPace, report, type Level } from './quality';
import { U, readyPaint } from './shared';
import { createSky } from './sky';
import { createFlame, createSparks } from './sparks';
import { createTrees } from './trees';
import { createWater } from './water';

export interface Pictures { hero: THREE.Texture; nap: THREE.Texture; banks: THREE.Texture; folk: THREE.Texture[]; meadow: THREE.Texture; dirt: THREE.Texture; stone: THREE.Texture }
export async function loadPictures(base: string): Promise<Pictures> {
  const loader = new THREE.TextureLoader();
  const get = async (path: string, tile = false) => {
    const texture = await loader.loadAsync(`${base}${path}.webp`);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    if (tile) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  };
  const [hero, nap, banks, mochi, dem, riv, meadow, dirt, stoneTile] = await Promise.all([
    get('furrow/v1/hero-walk'), get('furrow/v1/hero-nap'), get('furrow/v1/banks-walk'), get('furrow/v1/mochi-sit'), get('hollow/v1/dem-stand'), get('hollow/v1/riv-stand'),
    get('furrow3d/v1/meadow', true), get('furrow3d/v1/dirt', true), get('furrow3d/v1/stone', true),
  ]);
  return { hero, nap, banks, folk: [mochi, dem, riv], meadow, dirt, stone: stoneTile };
}

/** How far spring has come: every building brings a good part of it, and each day a little. */
export const springOf = (farm: Farm) => clamp(0.13 + farm.built.length * 0.125 + Math.min(0.06, (farm.day - 1) * 0.004) + (farm.ribbon ? 0.12 : 0));
const STREAK = ['#ffffff', '#ffe9c4', '#cfe4ff', '#ffc24a', '#ff9ad8'];
const RAINBOW = ['#ff7eb8', '#ffb35c', '#ffe66b', '#8df09a', '#7fc8ff', '#c79bff'];
const v = new THREE.Vector3(), tip = new THREE.Vector3(), centre = new THREE.Vector3();

export interface Pin { el: HTMLElement; at: [x: number, z: number]; up: number }

export function createValley(canvas: HTMLCanvasElement, pictures: Pictures, level: Level, calm: boolean) {
  const spec = buildFor(level), pace = createPace(level === 'high', spec.direct ? 1 : 0);
  readyPaint();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: spec.direct, powerPreference: 'high-performance', stencil: false, depth: spec.direct });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  const scene = new THREE.Scene(), view = createCamera(calm), finish = spec.direct ? createPlainFinish(renderer) : createFinish(renderer, spec.samples, spec.corners);

  const sky = createSky(spec.shadows), stonework = craftMaterial(0.85), timber = craftMaterial(0);
  const land = createLand({ meadow: pictures.meadow, dirt: pictures.dirt, stone: pictures.stone });
  const grass = createGrass(spec.blades), flowers = createFlowers(spec.flowers), trees = createTrees(spec.forest), water = createWater(spec.mirror, spec.direct);
  const den = createDen(stonework, height), crags = createCrags(stonework, height), stall = createStall(timber), buildings = createBuildings(timber);
  const crops = createCrops(), creatures = createCreatures(timber), folk = createFolk(pictures.folk), sparks = createSparks(), flame = createFlame();
  const hero = new Walker(pictures.hero, 6, 1.62, 'hero', timber, { map: pictures.nap, size: [1.5, 1.02] }), banks = new Walker(pictures.banks, 5, 1.3, 'banks', timber);
  scene.add(sky.group, land.group, grass.group, flowers.group, trees.group, water.group, den.group, crags, stall, buildings.group, crops.group, creatures.group, folk.group, sparks.group, flame, hero.root, banks.root);

  /* Rocks to break. Each loses a piece with every blow. */
  const quarry = ROCKS.map(([x, z], i) => {
    const r = stream(i + 200), root = new THREE.Group(), shape: [number, number, [number, number, number]][] = [[0, 0, [0.42, 0.44, 0.38]], [0.36, 0.14, [0.27, 0.28, 0.25]], [-0.33, 0.12, [0.25, 0.22, 0.24]]];
    const parts = shape.map(([dx, dz, size]) => { const mesh = new THREE.Mesh(stone(r, size, 12), stonework); mesh.position.set(dx, size[1] * 0.62, dz); mesh.rotation.y = r.next() * 6; mesh.castShadow = mesh.receiveShadow = true; root.add(mesh); return mesh; });
    const rubble = new THREE.Mesh(join(Array.from({ length: 7 }, () => stone(r, [r.between(0.06, 0.13), r.between(0.05, 0.09), r.between(0.06, 0.12)], 8).translate(r.between(-0.42, 0.42), 0.04, r.between(-0.3, 0.3)))), stonework);
    rubble.castShadow = rubble.receiveShadow = true; root.add(rubble);
    root.position.set(x, height(x, z) - 0.02, z);
    scene.add(root);
    return { root, parts, rubble, hp: ROCK_HP, shake: 0 };
  });

  /* The line, its float, and the fish on the end of it. */
  const LINE = 18, line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINE * 3), 3)), new THREE.LineBasicMaterial({ color: '#fff6e0', transparent: true, opacity: 0.75 }));
  line.frustumCulled = false; line.layers.set(1);
  const float = new THREE.Group(), red = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 8, 0, 6.3, 0, 1.6), new THREE.MeshLambertMaterial({ color: '#e2452f' })), white = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 8, 0, 6.3, 1.57, 1.6), new THREE.MeshLambertMaterial({ color: '#fff6e6' }));
  float.add(red, white);
  const FISH: Record<string, string> = { minnow: '#9fb8c9', perch: '#d9a441', moonfish: '#a99bf0' };
  const fish = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8).scale(1.7, 0.85, 0.5), new THREE.MeshLambertMaterial({ color: '#fff' })), tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.3).translate(-0.33, 0, 0), fish.material);
  fish.add(tail); fish.castShadow = true;
  const leap = { t: 1, from: new THREE.Vector3(), to: new THREE.Vector3() };
  let cast = 1; const castFrom = new THREE.Vector3();
  scene.add(line, float, fish);

  const lamps = Array.from({ length: spec.lamps }, () => { const light = new THREE.PointLight('#ffb35c', 0, 7, 1.7); scene.add(light); return light; });
  const carried: Lamp = { at: new THREE.Vector3(), reach: 2.6, colour: '#ffc27a' };
  const denLamp: Lamp = { at: new THREE.Vector3(11, 0.9, 3.2), reach: 4.4, colour: '#ff9a45' };

  let farm: Farm | null = null, clock = 0, glow = 0, power: Power = 1, last = 0, frame = 0, alive = true, wide = 2, tall = 2, hidden = 0, puff = 0, dream = 0, party = 0, opened = 0, drawn = 0, held = false;
  const wave = { on: false, to: 0.2 }, waiting: { t: number; run: () => void }[] = [];
  const later = (t: number, run: () => void) => { waiting.push({ t, run }); };
  const minuteOf = (f: Farm) => f.day * 1440 + f.minute;
  const on = (tile: Tile, up = 0) => v.set(tile[0], height(tile[0], tile[1]) + up, tile[1]);

  /** What the ground and the air do as each kind of work lands. */
  function strike(verb: Verb, beat: Beat, now: Farm) {
    const [x, z] = beat.look, p = beat.power, y = height(x, z);
    const more = 0.7 + p * 0.3;
    switch (verb) {
      case 'hoe': for (const note of beat.notes) sparks.burst('chip', note.x, height(note.x, note.y) + 0.1, note.y, { n: Math.round(9 * more), colours: ['#7a4f33', '#5f3c26', '#94643f', '#8a9a45'], size: [0.04, 0.1], speed: 1.3, up: 2.5, spread: 0.3 }); break;
      case 'sow': for (const note of beat.notes) sparks.burst('chip', note.x, height(note.x, note.y) + 0.6, note.y, { n: 7, colours: ['#e8d9a0', '#cfae6a'], size: [0.025, 0.045], speed: 0.4, up: 0.8, spread: 0.2 }); break;
      case 'water': for (const note of beat.notes) {
        const to = new THREE.Vector3(note.x, height(note.x, note.y) + 0.1, note.y);
        sparks.burst('drop', now.at[0], hero.at.y + 0.75, now.at[1], { n: 12, colours: ['#a9dcf5', '#d9f2ff', '#7fc3ea'], size: [0.045, 0.08], speed: 0.8, up: 1, life: [0.35, 0.5], toward: to, spread: 0.12 });
        later(0.38, () => sparks.burst('drop', to.x, to.y, to.z, { n: 9, colours: ['#bfe6fa', '#e4f6ff'], size: [0.03, 0.055], speed: 1, up: 1.7, spread: 0.28, life: [0.3, 0.5] }));
      } break;
      case 'pick': case 'eggs': case 'find': {
        const good = verb === 'pick' ? beat.notes[0]?.good : null, hue = good === 'pumpkin' ? '#f08a30' : good === 'berry' ? '#e0405c' : good === 'starbloom' ? '#c9b8ff' : good === 'turnip' ? '#b06cc0' : verb === 'eggs' ? '#fff1dc' : '#a78cf5';
        sparks.burst('petal', x, y + 0.35, z, { n: 7, colours: ['#7fa03c', '#a4bf52', hue], size: [0.07, 0.12], speed: 1.1, up: 2.3, spread: 0.2, life: [0.7, 1.2] });
        sparks.burst('spark', x, y + 0.45, z, { n: 5 + p * 4, colours: p > 3 ? RAINBOW : [STREAK[p]], size: [0.1, 0.22], speed: 0.9, up: 1.6, spread: 0.2, fall: 1.5, life: [0.6, 1.1] }); break;
      }
      case 'chop': sparks.burst('chip', x, y + 0.45, z, { n: Math.round(10 * more), colours: ['#e0b678', '#c9955a', '#8a5f38'], size: [0.05, 0.11], speed: 2, up: 2.4, spread: 0.12 }); sparks.burst('petal', x, y + 2.2, z, { n: 8 + p * 3, colours: ['#2f5a35', '#4b7a3a', '#24472e'], size: [0.06, 0.11], speed: 0.8, up: 0.2, spread: 0.7, life: [1, 1.7] });
        if (now.trees[now.task.ref]?.hp <= 0 || beat.notes.some(n => n.tone === 'wood' && Number(n.text) > 2)) later(0.78, () => { const dir = now.at[0] <= x ? 1 : -1; sparks.burst('dust', x + dir * 1.7, y + 0.1, z, { n: 26, colours: ['#cbb58e', '#b89d72', '#dccba6'], size: [0.35, 0.8], speed: 1.3, up: 0.8, spread: 1.1, fall: 0.4, life: [0.8, 1.5] }); sparks.burst('petal', x + dir * 1.9, y + 0.5, z, { n: 24, colours: ['#2f5a35', '#4b7a3a'], size: [0.07, 0.12], speed: 1.4, up: 1.8, spread: 1.1, life: [1, 1.8] }); view.nudge(); }); break;
      case 'mine': sparks.burst('chip', x, y + 0.4, z, { n: Math.round(10 * more), colours: ['#9aa3b0', '#77808f', '#b8ab96'], size: [0.05, 0.12], speed: 2, up: 2.6, spread: 0.15 }); sparks.burst('spark', x, y + 0.5, z, { n: 6 + p * 2, colours: ['#ffd27a', '#fff2c4'], size: [0.07, 0.15], speed: 2.4, up: 1.7, spread: 0.05, life: [0.2, 0.45] });
        if (beat.notes.some(n => n.good === 'gem')) later(0.15, () => sparks.burst('spark', x, y + 0.5, z, { n: 26, colours: RAINBOW, size: [0.15, 0.32], speed: 1.8, up: 2.6, spread: 0.2, fall: 2, life: [0.8, 1.5] })); break;
      case 'build': { const [bx, bz] = beat.look; sparks.burst('chip', bx, height(bx, bz) + 0.8, bz, { n: 9, colours: ['#e0b678', '#c9955a', '#9aa3b0'], size: [0.04, 0.09], speed: 1.7, up: 2, spread: 0.7 }); sparks.burst('dust', bx, height(bx, bz) + 0.15, bz, { n: 6, colours: ['#d8c6a0', '#c4ab80'], size: [0.3, 0.6], speed: 0.8, up: 0.5, spread: 0.9, fall: 0.3, life: [0.6, 1.1] }); break; }
      case 'sell': sparks.burst('spark', x, y + 1, z, { n: 10 + p * 5, colours: ['#ffd35a', '#ffb937', '#fff0b0'], size: [0.1, 0.22], speed: 1.1, up: 2.5, spread: 0.3, fall: 4, life: [0.6, 1.1] }); folk.cheer(0); break;
      case 'buy': folk.cheer(0); break;
      case 'chat': { folk.cheer(now.task.job === 'chat' ? now.task.ref : 0); sparks.burst('petal', x, y + 1.3, z, { n: 4 + p * 4, colours: ['#ff8fb4', '#ffb3cb'], size: [0.09, 0.15], speed: 0.7, up: 1.7, spread: 0.3, life: [0.9, 1.5] }); break; }
      case 'show': sparks.burst('spark', x, y + 1.2, z, { n: 22 + p * 8, colours: RAINBOW, size: [0.12, 0.28], speed: 1.8, up: 3, spread: 0.4, fall: 3, life: [0.8, 1.5] }); [0, 1, 2].forEach(i => folk.cheer(i)); break;
      case 'cast': cast = 0; castFrom.copy(hero.at).setY(hero.at.y + 1.8); break;
      case 'reel': water.ripple(float.position.x, float.position.z); sparks.burst('drop', float.position.x, float.position.y + 0.05, float.position.z, { n: 10, colours: ['#d4effa', '#9fd4ec'], size: [0.04, 0.08], speed: 1.1, up: 2, spread: 0.1, life: [0.35, 0.6] });
        if (!now.line) { const caught = beat.notes.find(n => n.good)?.good; if (caught) { leap.t = 0; leap.from.copy(float.position); leap.to.copy(hero.at).setY(hero.at.y + 0.9); (fish.material as THREE.MeshLambertMaterial).color.set(FISH[caught] ?? '#9fb8c9'); fish.scale.setScalar(caught === 'moonfish' ? 0.85 : caught === 'perch' ? 0.72 : 0.58); sparks.burst('drop', float.position.x, float.position.y, float.position.z, { n: 34, colours: ['#e4f6ff', '#a9dcf5'], size: [0.05, 0.1], speed: 1.7, up: 3.6, spread: 0.18, life: [0.5, 0.9] }); } } break;
      default:
    }
  }

  function fireworks() {
    for (let i = 0; i < 11; i++) later(0.5 + i * 0.44 + Math.random() * 0.2, () => {
      const x = 12 + (((i * 7) % 11) / 10 - 0.5) * 17, y = 7.2 + Math.random() * 2.6, z = -6 - Math.random() * 3, hue = RAINBOW[i % 6];
      sparks.burst('spark', x, y, z, { round: true, n: 90, colours: [hue, hue, '#ffffff'], size: [0.3, 0.55], speed: 4.2, spread: 0, fall: 1.5, life: [1, 1.9], glow: 1.6 });
      sparks.burst('spark', x, y, z, { round: true, n: 36, colours: ['#fff2c8'], size: [0.25, 0.4], speed: 2, spread: 0, fall: 1.3, life: [0.8, 1.4], glow: 1.5 });
    });
  }

  /** Bring the picture in line with the farm. Without a beat it is simply set out as it stands. */
  function sync(next: Farm, beat: Beat | null) {
    const before = farm, fresh = !!beat && !!before && Math.abs(minuteOf(next) - minuteOf(before)) < 800;
    farm = next;
    crops.sync(next, fresh); trees.sync(next, fresh); buildings.sync(next, fresh);
    creatures.sync(has(next, 'coop'));
    folk.sync(!!next.fair && (next.fair.left > 0 || next.fairDay === next.day) && !next.asleep);
    next.rocks.forEach(({ hp, back }, i) => {
      const q = quarry[i];
      if (hp < q.hp && fresh) q.shake = 1;
      q.hp = hp;
      q.parts.forEach((part, k) => { part.visible = hp > 0 ? k < hp : false; part.scale.setScalar(1); });
      if (hp <= 0 && back) { q.parts[0].visible = true; q.parts[0].scale.setScalar(0.32 + back * 0.12); }
      q.rubble.visible = hp < ROCK_HP;
    });
    hero.asleep = next.asleep > 0;
    banks.root.visible = !!next.mate;
    if (!fresh) {
      hero.put(next.at); if (next.mate) banks.put(next.mate);
      clock = minuteOf(next); U.uSpring.value = U.uNext.value = wave.to = springOf(next); wave.on = false; U.uWave.value.z = -10; U.uWaveGlow.value = 0;
      power = 1; glow = 0; waiting.length = 0; view.cut();
      return;
    }
    if (next.mate && !before!.mate) { banks.put(next.mate); banks.walk([[next.mate[0], next.mate[1] + 0.6]]); }
    const stepUp = beat.verb !== 'draw' && beat.power > power;
    power = beat.verb === 'draw' ? 1 : beat.power;
    const mover = beat.who === 1 && next.mate ? banks : hero;
    if (next.asleep && !before!.asleep) { hero.put(HOME); if (next.mate) banks.put(next.mate); }
    else if (beat.verb === 'walk') { hero.walk(beat.trail.slice(1)); if (next.mate) banks.walk(beat.trail.length > 2 ? beat.trail.slice(1, -1) : [next.mate]); }
    else {
      for (const [who, tile] of [[hero, next.at], [banks, next.mate]] as const) if (tile && Math.hypot(tile[0] - who.at.x, tile[1] - who.at.z) > 0.05) who.walk([tile]);
      if (beat.verb !== 'draw') { mover.work(beat.verb, beat.look); const verb = beat.verb; later(verb === 'chop' || verb === 'mine' || verb === 'hoe' || verb === 'build' ? 0.17 : 0.04, () => strike(verb, beat, next)); }
    }
    // A card's spark leaps up from the table to whoever acts on it.
    if (beat.verb !== 'draw' && !next.asleep) {
      v.set(beat.who === 1 ? 0.45 : -0.45, -0.42, 0.5).unproject(view.camera).sub(view.camera.position).normalize().multiplyScalar(5.5).add(view.camera.position);
      sparks.burst('spark', v.x, v.y, v.z, { n: 3 + beat.power * 2, colours: beat.power > 3 ? RAINBOW : [STREAK[beat.power]], size: [0.07, 0.15], speed: 0.3, up: 0, spread: 0.12, life: [0.3, 0.46], toward: mover.at.clone().setY(mover.at.y + 0.8) });
    }
    if (stepUp) {
      U.uPulse.value[0].set(hero.at.x, hero.at.z, 0, 1.1 + power * 0.25); U.uPulseColour.value[0].set(STREAK[power]);
      sparks.burst('spark', hero.at.x, hero.at.y + 0.5, hero.at.z, { n: 14 + power * 9, colours: power > 3 ? RAINBOW : [STREAK[power], '#ffffff'], size: [0.12, 0.28], speed: 2.1, up: 2.3, spread: 0.25, fall: 2.4, life: [0.6, 1.2] });
      view.nudge();
    }
    // Flowers open where a strong streak has walked.
    if (beat.power > 2 && !next.asleep && beat.verb === 'walk') for (const [x, z] of beat.trail.slice(1)) flowers.plant(x, z, beat.power > 3 ? 5 : 2, 1.1, U.uTime.value + 0.15);
    if (next.asleep || before!.asleep) for (const note of next.plots.flatMap((plot, i) => (plot.age > before!.plots[i].age ? [i] : []))) { const [x, z] = PLOTS[note]; sparks.burst('spark', x, height(x, z) + 0.3, z, { n: 6 + beat.power * 2, colours: beat.power > 3 ? RAINBOW : ['#bfe28a', '#e8ffb8'], size: [0.08, 0.18], speed: 0.4, up: 1.1, spread: 0.25, fall: -0.4, life: [0.8, 1.4] }); }
    if (next.built.length > before!.built.length) {
      const { spot, id } = PROJECTS.find(p => p.id === next.built[next.built.length - 1])!, y = height(...spot);
      wave.on = true; wave.to = springOf(next);
      U.uSpring.value = U.uNext.value; U.uNext.value = wave.to; U.uWave.value.set(spot[0], spot[1], 0, 4);
      view.show({ x: spot[0], z: spot[1] - (id === 'arch' ? 0 : 0.4), turn: -0.42, tilt: 0.26, far: id === 'arch' || id === 'lanterns' ? 13 : 9.4, lift: 1.3 }, 4.2, 0.17);
      sparks.burst('spark', spot[0], y + 1, spot[1], { n: 90, colours: RAINBOW, size: [0.14, 0.34], speed: 3, up: 4, spread: 0.7, fall: 3, life: [0.9, 1.9] });
      sparks.burst('dust', spot[0], y + 0.1, spot[1], { n: 30, colours: ['#e0cfa8', '#cdb58a'], size: [0.4, 0.9], speed: 2, up: 0.7, spread: 1, fall: 0.3, life: [0.8, 1.4] });
    } else if (!wave.on && springOf(next) !== U.uNext.value) U.uSpring.value = U.uNext.value = springOf(next);
    if (next.ribbon && !before!.ribbon) { fireworks(); party = 5; view.show({ x: 12, z: 10.6, turn: 0.22, tilt: 0.045, far: 14.5, lift: 2.75 }, 5.6, -0.07); }
    if (next.day > before!.day) view.show({ x: 11.4, z: 5.2, turn: -0.28, tilt: 0.2, far: 14.5, lift: 1.1 }, 2.6, 0.1);
  }

  function update(dt: number) {
    if (!farm) return;
    const time = U.uTime.value += dt, asleep = farm.asleep > 0;
    for (let i = waiting.length - 1; i >= 0; i--) if ((waiting[i].t -= dt) <= 0) waiting.splice(i, 1)[0].run();
    // The clock on the wall jumps; the sun glides after it.
    const want = minuteOf(farm);
    clock += (want - clock) * (1 - Math.exp(-dt * 1.9));
    if (Math.abs(want - clock) < 0.3) clock = want;
    const hour = ((clock % 1440) + 1440) % 1440 / 60;
    U.uWet.value += ((farm.rain && !asleep ? 1 : 0) - U.uWet.value) * Math.min(1, dt * 0.9);
    glow += ((power - 1) / 3 - glow) * Math.min(1, dt * 2.4);
    U.uStreak.value = glow; U.uStreakColour.value.set(STREAK[power]);
    U.uWind.value = 0.85 + glow * 0.75 + U.uWet.value * 0.9 + Math.sin(time * 0.21) * 0.18;
    if (wave.on) {
      const w = U.uWave.value; w.z += dt * (4.5 + w.z * 0.55); U.uWaveGlow.value = clamp(1.5 - w.z / 34);
      if (w.z > 62) { wave.on = false; U.uSpring.value = U.uNext.value = wave.to; w.z = -10; U.uWaveGlow.value = 0; }
    }
    const pulse = U.uPulse.value[0]; if (pulse.w > 0) { pulse.z += dt * 6.5; pulse.w = Math.max(0, pulse.w - dt * 1.05); }

    const fishing = !!farm.line && !asleep;
    hero.update(dt, time, glow * 0.5, fishing); if (farm.mate) banks.update(dt, time, glow * 0.4, false);
    U.uHero.value.copy(hero.at);
    view.update(dt, time, farm, hero.at, hero.facing, hero.walking);
    facing.value = view.turn;
    U.uFocus.value.copy(asleep ? view.focus : hero.at).setY((asleep ? view.focus.y : hero.at.y) + 0.8);
    sky.update(hour, U.uWet.value, centre.copy(view.focus).setZ(view.focus.z - 2.5), Math.floor(clock / 1440));
    const night = sky.state.night, dusk = clamp(night + (hour > 12 ? clamp((hour - 18.6) / 1.4) : clamp((6.6 - hour) / 1.2)) * 0.8 + U.uWet.value * 0.25);
    den.warm.value = 0.12 + dusk * 0.9; dream += ((asleep ? 1 : 0) - dream) * Math.min(1, dt * 1.5);

    trees.update(dt, time); crops.update(dt); buildings.update(dt, dusk); folk.update(dt, time); creatures.update(dt, time, hero.at, asleep);
    for (const q of quarry) { q.shake = Math.max(0, q.shake - dt * 3); q.root.rotation.z = Math.sin(time * 50) * q.shake * 0.05; }
    grass.update(view.camera.position, pace.now.grass);
    sparks.trail(hero.at, dt, asleep ? 0 : glow);

    /* Fishing. */
    float.visible = line.visible = fishing;
    if (fishing) {
      const bank = BANKS.reduce((best, b) => (Math.hypot(b.at[0] - farm!.at[0], b.at[1] - farm!.at[1]) < Math.hypot(best.at[0] - farm!.at[0], best.at[1] - farm!.at[1]) ? b : best)), slack = farm.line!.slack;
      const was = cast; cast = Math.min(1, cast + dt * 1.7);
      v.set(bank.float[0] + Math.sin(time * 0.9) * 0.08 + slack * Math.sin(time * 3) * 0.12, -0.18 + Math.sin(time * 2.2) * 0.025 - Math.max(0, Math.sin(time * 1.3) - 0.86) * 0.9, bank.float[1] + Math.cos(time * 0.7) * 0.08);
      float.position.copy(castFrom).lerp(v, cast); float.position.y += Math.sin(Math.PI * cast) * 1.6;
      if (was < 1 && cast >= 1) { water.ripple(v.x, v.z); sparks.burst('drop', v.x, v.y + 0.05, v.z, { n: 14, colours: ['#e4f6ff', '#a9dcf5'], size: [0.04, 0.08], speed: 1.1, up: 2.4, spread: 0.08, life: [0.35, 0.6] }); }
      if (Math.floor(time * 0.8) !== Math.floor((time - dt) * 0.8)) water.ripple(v.x, v.z);
      hero.tip(tip);
      const spots = line.geometry.attributes.position as THREE.BufferAttribute, sag = 0.35 + slack * 0.5;
      for (let i = 0; i < LINE; i++) { const t = i / (LINE - 1); spots.setXYZ(i, tip.x + (float.position.x - tip.x) * t, tip.y + (float.position.y + 0.08 - tip.y) * t - Math.sin(Math.PI * t) * sag, tip.z + (float.position.z - tip.z) * t); }
      spots.needsUpdate = true;
    }
    fish.visible = leap.t < 1;
    if (leap.t < 1) { leap.t = Math.min(1, leap.t + dt * 1.35); fish.position.lerpVectors(leap.from, leap.to, leap.t); fish.position.y += Math.sin(Math.PI * leap.t) * 1.35; fish.rotation.set(0, Math.atan2(-(leap.to.z - leap.from.z), leap.to.x - leap.from.x), Math.cos(Math.PI * leap.t) * 1.1); tail.rotation.y = Math.sin(time * 34) * 0.6; }

    /* Smoke, mist from the falls, sparks over the fire, petals from the crowns, and rings where rain meets the pond. */
    puff -= dt;
    if (puff <= 0) {
      puff = 0.17;
      for (const s of buildings.smokes()) if (Math.random() < 0.55) sparks.burst('smoke', s.x, s.y, s.z, { n: 1, colours: ['#e8e4e0', '#cfcac6'], size: [0.22, 0.36], speed: 0.1, up: 0.75, spread: 0.03, fall: -0.4, life: [2.2, 3.4] });
      const near = v.copy(water.falls).distanceTo(view.focus); if (near < 22) sparks.burst('smoke', water.falls.x, water.falls.y, water.falls.z, { n: 1, colours: ['#f2f8ff'], size: [0.4, 0.8], speed: 0.4, up: 0.5, spread: 0.5, fall: 0.2, life: [1.2, 2] });
      const fire = buildings.fire(); if (fire) sparks.burst('spark', fire.x, fire.y + 0.55, fire.z, { n: 1, colours: ['#ffb347', '#ff7a2a'], size: [0.05, 0.1], speed: 0.35, up: 1.1, spread: 0.12, fall: -0.7, life: [0.8, 1.5] });
      const crown = trees.crowns[Math.floor(Math.random() * trees.crowns.length)]; if (U.uNext.value > 0.45 && U.uWet.value < 0.5) sparks.burst('petal', crown.x, crown.y - 0.6, crown.z, { n: 2, colours: ['#ffd7e0', '#fff1ee', '#ffb9cb'], size: [0.07, 0.11], speed: 0.5, up: 0.1, spread: crown.r * 0.8, life: [3.2, 5.5] });
      if (U.uWet.value > 0.4) water.ripple(POND.x + (Math.random() - 0.5) * 7, POND.y + (Math.random() - 0.5) * 3.6);
    }
    const fire = buildings.fire(); flame.visible = !!fire; if (fire) { flame.position.set(fire.x, fire.y + 0.1, fire.z); flame.scale.setScalar(0.85 + dusk * 0.3); }
    sparks.update(dt);

    /* The nearest few lamps really light the ground; the rest only glow. */
    // After dark the farmer carries a lantern, so they are never lost to sight.
    carried.at.set(hero.at.x + Math.sin(view.turn) * 0.75, hero.at.y + 1.05, hero.at.z + Math.cos(view.turn) * 0.75);
    const lit = dusk > 0.02 ? [...(asleep ? [] : [carried]), denLamp, ...buildings.lamps()].sort((a, b) => a.at.distanceToSquared(view.focus) - b.at.distanceToSquared(view.focus)) : [];
    lamps.forEach((light, i) => { const lamp = lit[i]; light.intensity = lamp ? dusk * lamp.reach * (1.9 + Math.sin(time * 9 + i * 3) * 0.12) : 0; if (lamp) { light.position.copy(lamp.at); light.color.set(lamp.colour); light.distance = lamp.reach * 2.1; } });
    party = Math.max(0, party - dt); opened = Math.min(1, opened + dt * 0.9);
  }
  const lift = () => sky.state.lift * (1 + party * 0.02);
  function draw() {
    if (!farm) return;
    renderer.info.reset();
    // three.js skips what moved in a crowd on the frame after shadows were drawn, because its own frame count has not turned over yet. Turn it over here.
    renderer.info.render.frame++;
    const { mirror, shade } = pace.now;
    water.reflect(mirror ? Math.min(2, shade) : 0);
    renderer.shadowMap.needsUpdate = drawn++ % shade === 0;
    finish.render(scene, view.camera, { lift: lift(), focus: view.camera.position.distanceTo(view.focus), dream, warm: glow * 0.8, fade: calm ? 1 : opened }, spec.corners && pace.now.corners);
  }

  /* Labels in the page that belong to a place in the valley. */
  const pins = new Set<Pin>();
  function pinAll() {
    for (const { el, at, up } of pins) {
      v.set(at[0], height(at[0], at[1]) + up, at[1]).project(view.camera);
      el.style.transform = `translate(${((v.x + 1) / 2 * wide).toFixed(1)}px, ${((1 - v.y) / 2 * tall).toFixed(1)}px)`;
      el.style.visibility = v.z < 1 ? 'visible' : 'hidden';
    }
  }
  function resize(w: number, h: number, covered: number) {
    if (w < 2 || h < 2) return;
    wide = w; tall = h; hidden = covered;
    const ratio = Math.min(devicePixelRatio || 1, spec.sharp) * pace.now.sharp;
    report.wide = Math.round(w * ratio); report.tall = Math.round(h * ratio);
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    finish.resize(report.wide, report.tall);
    view.size(w, h, covered); sparks.resize(h * ratio, view.camera.fov);
  }
  /** One frame by hand; tests use this. */
  function step(dt: number) { update(dt); draw(); pinAll(); }
  function tick(at: number) {
    if (!alive) return;
    frame = requestAnimationFrame(tick);
    if (held) { last = at; return; }
    // On very fast screens every other frame is plenty.
    if (last && at - last < 11.5) return;
    const dt = last ? (at - last) / 1000 : 0.016;
    last = at;
    if (pace.frame(dt)) resize(wide, tall, hidden);
    step(Math.min(0.05, dt));
  }
  return {
    sync, resize, step, update, view, on, scene, plain: spec.direct,
    start() { frame = requestAnimationFrame(tick); },
    hold(still: boolean) { held = still; },
    pin(p: Pin) { pins.add(p); pinAll(); return () => { pins.delete(p); }; },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, pace: pace.now, clock, spring: U.uNext.value, hero: hero.at.toArray(), walking: hero.walking }),
    target: (f: Farm) => goal(f, f.task),
    dispose() { alive = false; cancelAnimationFrame(frame); finish.dispose(); renderer.dispose(); },
  };
}
export type Valley = ReturnType<typeof createValley>;
export { TREES };
