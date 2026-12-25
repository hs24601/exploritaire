// Everyone in town, drawn as one crowd: painted cut-outs that walk, carry and work in step with the bell.
import * as THREE from 'three';
import { ball, box, join, rod } from '../../furrow3d/engine/craft';
import { TOOLS, cutout, facing, spot, type Tool } from '../../furrow3d/engine/kin';
import { height } from '../../furrow3d/engine/land';
import { CENTRE, FEW, GATE, LOVES, isHouse, type Good, type Kind, type Tile, type Trade } from '../rules/data';
import { BELL, placeAt, spotOf, tradeOf, wildGood, type Act, type Person, type Town } from '../rules/town';
import { HATS, SHIRTS } from './clothes';
import { CAT, DOG, frameOf, standing, strideOf } from './kin';
import { ROAD_IN } from './place';

const MANY = 40, LOADS: Good[] = ['food', 'wood', 'stone'], KIT: Tool[] = ['hammer', 'axe', 'pickaxe', 'hoe'];
const WORKS_WITH: Partial<Record<Kind, Tool>> = { garden: 'hoe', woodlot: 'axe', yard: 'pickaxe' }, BY_HAND: Record<Good, Tool> = { food: 'hoe', wood: 'axe', stone: 'pickaxe' };
/** Where someone stands to gather by hand: on the side of it that faces the green. */
const besideWild = (lot: number): Tile => { const [x, z] = spotOf(lot), dx = CENTRE[0] - x, dz = CENTRE[1] + 3 - z, d = Math.hypot(dx, dz); return [x + dx / d * 1.15, z + dz / d * 1.15]; };
/** Fur, as the colour and how much of it takes. */
const COATS: [number, number, number, number][] = [[1, 1, 1, 0], [1.9, 1.6, 1.25, 0.55], [0.95, 0.58, 0.4, 0.55], [1.0, 1.12, 1.32, 0.55], [2.0, 1.2, 0.5, 0.55], [1.8, 0.75, 0.35, 0.6], [0.5, 0.5, 0.62, 0.55]];
const CLOTHS: [number, number, number][] = [[0, 0, 0], [2.4, 0.55, 0.45], [0.45, 1.1, 2.2], [2.4, 1.6, 0.4], [1.4, 0.85, 2.1], [0.4, 1.6, 1.4], [2.2, 2.0, 1.6], [2.2, 0.9, 1.3]];
/** Where the store stands, and the places people reach it from. */
export const STORE_AT: Tile = [CENTRE[0], CENTRE[1] - 2.75];
const HATCH: Tile[] = [[CENTRE[0] - 1, CENTRE[1] - 1.75], [CENTRE[0], CENTRE[1] - 1.75], [CENTRE[0] + 1, CENTRE[1] - 1.75]];

/** One thing to do, in order: walk somewhere, or pick up or put down what is carried. */
interface Step { to?: Tile; load?: Good | null; look?: Tile; hit?: () => void; easy?: boolean }
export type Hit = (deed: Act['deed'], x: number, z: number, good: Good | undefined, n: number | undefined) => void;

/** Which way a building on this lot looks: toward the green, but never with its back to the south. */
export const turnOf = (lot: number) => { if (lot === BELL) return 0; const [x, z] = spotOf(lot); return Math.max(-0.62, Math.min(0.62, Math.atan2(CENTRE[0] - x, Math.max(0.1, CENTRE[1] - z)) * (z < CENTRE[1] ? 0.6 : 0.36))); };
const beside = (lot: number, dx: number, dz: number): Tile => { const [x, z] = spotOf(lot), a = turnOf(lot); return [x + dx * Math.cos(a) + dz * Math.sin(a), z - dx * Math.sin(a) + dz * Math.cos(a)]; };
const STANDS: Partial<Record<Kind, [number, number][]>> = { garden: [[-0.62, 0.39], [0.55, -0.39]], woodlot: [[1.5, 1.0], [-0.5, 1.45]], yard: [[-0.85, 1.25], [1.0, 1.35]] };

/** How someone's fur and shirt are dyed. */
export const dyes = (person: Person) => ({ fur: COATS[person.coat % COATS.length], cloth: person.sure && person.wears ? SHIRTS[person.love] : CLOTHS[person.id === 0 ? 0 : 1 + (person.id * 5 + person.coat) % (CLOTHS.length - 1)] });

class Someone {
  readonly at = new THREE.Vector3();
  heading = 0; speed = 0; stride = 0; steps: Step[] = []; busy = 0; tool: Tool | null = null; load: Good | null = null; aura = 0; pop = 0; /** Seconds of work still in hand at their post, and how long they will dance. */ labour = 0; joy = 0; /** How ready they are, 0 to 1, and how long they are still in a rush to get there. */ set = 0; off = 0; craft: { tool: Tool; hit: () => void } | null = null; rest = 2 + Math.random() * 4; readonly tempo = 1.25 + Math.random() * 0.35;
  /** The hat they have on, if any. */ hat = '';
  /** Out beyond the town: they walk off down the road, and are not seen again until they come home. */ out = false; gone = false;
  post: Tile = [0, 0]; face: Tile = [...CENTRE];
  constructor(readonly who: Person, readonly slot: number, readonly tall: number) {}
}

export function createCrowd(pictures: { hero: THREE.Texture; banks: THREE.Texture }, material: THREE.Material, hit: Hit) {
  const group = new THREE.Group();
  const packs = [{ kin: DOG, ...cutout(pictures.hero, [1, 1], 'dogs', MANY) }, { kin: CAT, ...cutout(pictures.banks, [1, 1], 'cats', MANY) }].map(({ kin, mesh }) => {
    const many = mesh as THREE.InstancedMesh, attribute = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(MANY * n), n);
    const frame = attribute(4), body = attribute(3), coat = attribute(4), cloth = attribute(3);
    many.geometry.setAttribute('aFrame', frame); many.geometry.setAttribute('aBody', body); many.geometry.setAttribute('aCoat', coat); many.geometry.setAttribute('aCloth', cloth);
    many.count = 0;
    group.add(many);
    return { kin, mesh: many, frame, body, coat, cloth, n: 0 };
  });
  const pool = (geometry: THREE.BufferGeometry, by: THREE.Material, shadow: boolean) => { const mesh = new THREE.InstancedMesh(geometry, by, MANY); mesh.count = 0; mesh.castShadow = shadow; mesh.frustumCulled = false; group.add(mesh); return mesh; };
  const foot = spot(0.86, 0.46), feet = pool(foot.geometry, foot.material as THREE.Material, false);
  feet.renderOrder = 1; feet.layers.set(1);
  const loads = Object.fromEntries(LOADS.map(good => [good, pool(LOAD[good](), material, true)])) as Record<Good, THREE.InstancedMesh>;
  const tools = Object.fromEntries(KIT.map(tool => [tool, pool(TOOLS[tool]().scale(1.15, 1.15, 1.15), material, true)])) as Record<string, THREE.InstancedMesh>;

  /** Two cuts of every hat: everyday, and fine. */
  const hats = Object.fromEntries(LOVES.flatMap(love => [false, true].map(fine => [`${love}${+fine}`, pool(HATS[love](fine), material, true)]))) as Record<string, THREE.InstancedMesh>;

  let folk: Someone[] = [], town: Town | null = null, gathered = false, line: number[] = [], ready = 0, hurry = 1;
  const blocks: { x: number; z: number; r: number }[] = [];
  const waiting: { t: number; run: () => void }[] = [];
  const toolOf = (one: Someone): Tool => { const place = one.who.at >= 0 ? placeAt(town!, one.who.at) : undefined; const good = one.who.builds ? undefined : wildGood(one.who.at); return good ? BY_HAND[good] : one.who.builds || !place ? 'hammer' : WORKS_WITH[place.kind] ?? 'hoe'; };
  const store = (who: Someone) => HATCH[who.who.id % HATCH.length];

  /** Where each person belongs just now: at work, on the green, or round the fire at night. */
  function post() {
    const taken = new Map<string, number>(), all = folk.length;
    folk.forEach((one, i) => {
      const { at, builds, id } = one.who;
      if (one.out) { one.post = [...GATE]; return; }
      const k0 = line.indexOf(id);
      // The next shift waits three abreast down the south road, facing the bell.
      if (k0 >= 0 && !gathered) { one.post = [CENTRE[0] + (k0 % 3 - 1) * 0.92 + (Math.floor(k0 / 3) % 2 ? 0.18 : -0.1), CENTRE[1] + 3.5 + Math.floor(k0 / 3) * 0.86]; one.face = [CENTRE[0] + (one.post[0] - CENTRE[0]) * 0.3, CENTRE[1]]; return; }
      if (gathered) { const inner = i % 2, a = (i / all) * Math.PI * 2 + 0.3, far = 2.5 + inner * 0.95; one.post = [CENTRE[0] + Math.sin(a) * far, CENTRE[1] + 0.35 + Math.cos(a) * far * 0.86]; one.face = [CENTRE[0], CENTRE[1] + 0.9]; return; }
      const place = at >= 0 ? placeAt(town!, at) : undefined;
      if (!place && wildGood(at)) { one.post = besideWild(at); one.face = spotOf(at); return; }
      if (!place) { const a = id * 2.4 + 1.2, far = 3.15; one.post = [CENTRE[0] + Math.sin(a) * far, CENTRE[1] + Math.abs(Math.cos(a)) * far]; one.face = [...CENTRE]; return; }
      const key = `${at}${builds}`, k = taken.get(key) ?? 0;
      taken.set(key, k + 1);
      one.face = spotOf(at);
      // Whoever keeps a house waits at its door, looking out over the green.
      if (!builds && isHouse(place.kind)) { one.post = beside(at, 0.32, 1.72); one.face = [CENTRE[0], CENTRE[1] + 3]; return; }
      const stands = !builds && STANDS[place.kind];
      if (stands) { const back = k >= stands.length ? 0.55 : 0; one.post = beside(at, stands[k % stands.length][0] + back, stands[k % stands.length][1] + back * 0.4); if (place.kind === 'garden') one.face = beside(at, stands[k % 2][0] + 0.42, stands[k % 2][1] + 0.36); return; }
      // Builders spread round the front of the site.
      const a = ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.62 + 0.2), far = at === BELL ? 2.05 : 1.72;
      one.post = beside(at, Math.sin(a) * far, Math.cos(a) * far);
    });
  }
  const seat = (one: Someone, [x, z]: Tile) => { one.steps = []; one.load = null; one.at.set(x, height(x, z), z); one.heading = Math.atan2(one.face[0] - x, one.face[1] - z); };

  /** Whoever knows what they love wears the hat and the shirt for it. */
  function clothe(one: Someone) {
    const { sure, love, wears, cat } = one.who, hat = sure && wears ? `${love}${+(wears > 1)}` : '', pack = packs[+cat];
    if (hat === one.hat) return;
    one.hat = hat;
    if (hat) { pack.cloth.setXYZ(one.slot, ...SHIRTS[love]); pack.cloth.needsUpdate = true; }
  }
  function join1(person: Person): Someone {
    const pack = packs[+person.cat], slot = pack.n++, { fur, cloth } = dyes({ ...person, wears: 0 }), one = new Someone(person, slot, person.cat ? 1.3 : 1.56);
    pack.coat.setXYZW(slot, ...fur); pack.cloth.setXYZ(slot, ...cloth);
    pack.coat.needsUpdate = pack.cloth.needsUpdate = true;
    return one;
  }
  /** Bring everyone in line with the town. fresh: something just happened, so they walk there instead of appearing. */
  function sync(next: Town, fresh: boolean) {
    town = next;
    if (folk.length > next.folk.length || folk.some((one, i) => one.who.cat !== next.folk[i].cat || one.who.coat !== next.folk[i].coat)) { folk = []; packs.forEach(pack => { pack.n = 0; }); fresh = false; }
    const known = folk.length;
    folk = next.folk.map((person, i) => { if (!folk[i]) return join1(person); (folk[i] as { who: Person }).who = person; return folk[i]; });
    folk.forEach(clothe);
    gathered = next.night;
    folk.forEach(one => { const was = one.out; one.out = one.who.away; if (one.out && !was) { one.gone = !fresh; one.steps = fresh ? [{ to: [CENTRE[0], CENTRE[1] + 4] }, { to: [...GATE] as Tile }] : []; one.labour = 0; one.load = null; } else if (was && !one.out && fresh) { one.gone = false; seat(one, [GATE[0] + (one.who.id % 3 - 1) * 0.6, GATE[1] + 1 + (one.who.id % 2)]); one.steps = ROAD_IN.slice(1).map(([x, z]) => ({ to: [x + (one.who.id % 3 - 1) * 0.5, z] as Tile })); } else if (!one.out) one.gone = false; });
    post();
    folk.forEach((one, i) => {
      if (one.out) return;
      if (!fresh) seat(one, one.post);
      else if (i >= known) { const k = i - known; seat(one, [GATE[0] + (k % 2 ? 0.55 : -0.45), GATE[1] + 2 + k * 0.85]); one.steps = ROAD_IN.slice(1).map(([x, z]) => ({ to: [x + (k % 2 ? 0.5 : -0.4), z] as Tile, easy: next.folk.length > FEW })); one.off = 3; }
    });
    blocks.length = 0;
    blocks.push({ x: CENTRE[0], z: CENTRE[1], r: next.bell > 1 ? 1.5 : 1.0 }, { x: STORE_AT[0], z: STORE_AT[1] - 0.1, r: 0.9 });
    for (const { lot, kind } of next.places) if (lot !== BELL && kind !== 'garden') { const [x, z] = spotOf(lot); blocks.push({ x, z, r: 1.32 }); }
    if (!fresh) waiting.length = 0;
  }
  /** More for one person to do. It joins what they are already at, so the work goes on in one long movement and no card starts or stops it. */
  function act({ who, deed, lot, good, n }: Act) {
    const one = folk[who], place = town && placeAt(town, lot);
    if (!one || one.out) return;
    if (deed === 'dance' || lot < 0) { one.joy = Math.min(4, one.joy + 1.6); return; }
    // Something left over from before they turned to other work: they go and fetch it from where it lies.
    const wild = wildGood(lot), other = !!wild && one.who.at !== lot;
    if (other && deed === 'work') return;
    const { face: look } = one, here = other ? besideWild(lot) : one.post, [x, z] = spotOf(lot);
    const strike = (px: number, pz: number) => () => hit(deed, px, pz, good, n);
    if (deed === 'hammer' || deed === 'work') {
      const near = deed === 'hammer' ? 0.45 : 0.55, [tx, tz] = deed === 'hammer' ? [x, z] : look;
      one.craft = { tool: deed === 'hammer' ? 'hammer' : wild ? BY_HAND[wild] : WORKS_WITH[place?.kind ?? 'garden'] ?? 'hoe', hit: strike(here[0] + (tx - here[0]) * near, here[1] + (tz - here[1]) * near) };
      one.labour = Math.min(5, one.labour + 1.5);
      return;
    }
    // Whoever is already carrying brings this along on the same trip.
    if (one.steps.some(step => step.load !== undefined)) return;
    if (deed === 'haul') one.steps.push({ to: here }, { load: good }, { to: store(one) }, { load: null, look: STORE_AT, hit: strike(STORE_AT[0], STORE_AT[1]) }, { to: one.post });
    else if (deed === 'fetch') one.steps.push({ to: store(one) }, { load: good, look: STORE_AT }, { to: here }, { load: null, look, hit: strike(x, z + 0.8) });
    else { const a = who * 1.7 + (town?.minute ?? 0) * 0.05, out = 2.7, spot: Tile = [x + Math.sin(a) * 4, z + Math.cos(a) * 4]; one.steps.push({ to: [x + Math.sin(a) * out, z + Math.cos(a) * out] }, { load: n ? good : null, look: spot }, { to: here }, { load: null }); }
  }

  /** Who is next, and how far back the bell is drawn for them, 0 to 1. */
  function lineUp(ids: number[], drawn: number) { const other = ids.join() !== line.join(); line = ids; ready = drawn; if (!other || !town) return; ids.forEach(id => { if (folk[id]) folk[id].labour = 0; }); post(); }
  /** One of them in this trade gives a nod: a card has just brought them something to do. */
  let turnTo = 0;
  function nod(trade: Trade) {
    const those = line.map(id => folk[id]).filter(one => one && tradeOf(town!, one.who) === trade), one = those[turnTo++ % Math.max(1, those.length)];
    if (one) { one.pop = Math.max(one.pop, 0.8); one.aura = Math.max(one.aura, 0.5); }
  }
  /** The bell is let go: they are off as the sound reaches them, quicker for a stronger one. */
  function rouse(ids: number[], voice: number, pace: number) {
    hurry = pace;
    for (const one of ids.map(id => folk[id])) if (one) waiting.push({ t: Math.hypot(one.at.x - CENTRE[0], one.at.z - CENTRE[1]) / voice, run: () => { one.pop = 1; one.aura = 1; one.rest = 1.5; one.off = 2.5; } });
  }

  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), tilt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0), size = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  function update(dt: number, now: number) {
    for (let i = waiting.length - 1; i >= 0; i--) if ((waiting[i].t -= dt) <= 0) waiting.splice(i, 1)[0].run();
    const hatted: Record<string, number> = {}, loaded: Record<string, number> = { food: 0, wood: 0, stone: 0, hammer: 0, axe: 0, pickaxe: 0, hoe: 0 };
    folk.forEach((one, index) => {
      if (one.out && !one.steps.length) one.gone = true;
      if (one.gone) { const pack = packs[+one.who.cat]; pack.body.setXYZ(one.slot, 0, 0, 0); feet.setMatrixAt(index, matrix.makeScale(0, 0, 0)); return; }
      /* What next? */
      let step = one.steps[0];
      const home = Math.hypot(one.post[0] - one.at.x, one.post[1] - one.at.z);
      if (!step && one.labour > 0 && home < 0.75) one.labour = Math.max(0, one.labour - dt);
      else if (!step) {
        one.rest -= dt;
        if (home > 0.75) one.steps.push({ to: one.post, easy: true });
        else if (one.rest < 0) {
          // A little life between rings: a few steps, a look round, a hop.
          one.rest = 2.5 + Math.random() * 6;
          if (Math.random() < 0.25) one.pop = 1; else if (!gathered) one.steps.push({ to: [one.post[0] + (Math.random() - 0.5) * 0.9, one.post[1] + (Math.random() - 0.3) * 0.7], easy: true });
        }
        step = one.steps[0];
      }
      while (step && !step.to) { if (step.load !== undefined) one.load = step.load; if (step.look) one.face = step.look; if (step.hit) { step.hit(); one.aura = 0.6; } one.steps.shift(); step = one.steps[0]; }
      let walking = false;
      if (step?.to && one.busy < 0.45) {
        const dx = step.to[0] - one.at.x, dz = step.to[1] - one.at.z, d = Math.hypot(dx, dz);
        // A steady trot, a little brisker with a long way to go, eased in and out.
        const want = step.easy && !one.off ? 1.7 + (d > 4 ? 1.3 : 0) : (3.1 + Math.min(1.5, d * 0.16)) * hurry;
        one.speed += (want - one.speed) * Math.min(1, dt * 5);
        const go = one.speed * dt;
        if (d <= go || d < 0.04) { one.at.x = step.to[0]; one.at.z = step.to[1]; one.steps.shift(); }
        else {
          walking = true;
          let gx = dx / d, gz = dz / d;
          // Round a building, not through it.
          for (const { x, z, r } of blocks) {
            const ox = one.at.x + gx * 0.35 - x, oz = one.at.z + gz * 0.35 - z, near = Math.hypot(ox, oz);
            if (near > r + 0.3 || Math.hypot(step.to[0] - x, step.to[1] - z) < r + 0.1) continue;
            const way = Math.sign(ox * gz - oz * gx) || 1, k = Math.min(1, (r + 0.3 - near) / 0.45);
            gx += ((oz / near) * -way * 1.1 + (ox / near) * 0.7) * k; gz += ((ox / near) * way * 1.1 + (oz / near) * 0.7) * k;
          }
          const long = Math.hypot(gx, gz) || 1;
          one.at.x += (gx / long) * go; one.at.z += (gz / long) * go;
          swing(one, Math.atan2(gx, gz), dt * 13);
        }
      } else if (!step && one.labour > 0 && one.craft && one.busy <= 0) { one.tool = one.craft.tool; one.busy = 1; waiting.push({ t: 0.27, run: one.craft.hit }); }
      // In line, the further back the bell is drawn, the higher they hold their tools.
      const set = !gathered && !step && one.busy <= 0 && home < 0.75 && line.includes(one.who.id);
      one.set += ((set ? 0.35 + ready * 0.65 : 0) - one.set) * Math.min(1, dt * 5); one.off = Math.max(0, one.off - dt);
      if (!walking) { one.speed *= 0.8; const fx = one.face[0] - one.at.x, fz = one.face[1] - one.at.z; if (Math.hypot(fx, fz) > 0.12) swing(one, Math.atan2(fx, fz), dt * 9); }
      one.at.y += (height(one.at.x, one.at.z) - one.at.y) * Math.min(1, dt * 14);
      one.busy = Math.max(0, one.busy - dt * one.tempo * hurry); one.joy = Math.max(0, one.joy - dt); one.pop = Math.max(0, one.pop - dt * 3.4); one.aura = Math.max(0, one.aura - dt * 1.25);
      one.stride = walking ? one.stride + dt * (5 + one.speed * 1.3) : 0;

      /* And how it looks. */
      const pack = packs[+one.who.cat], { slot, tall } = one;
      const { card, sole } = pack.kin;
      const [aside, crown] = frameOf(pack.kin, walking ? strideOf(one.stride) : standing, one.heading - facing.value, pack.frame, slot);
      const hop = walking ? Math.abs(Math.sin(one.stride * Math.PI / 2)) * 0.06 : Math.sin(one.pop * Math.PI) * 0.16 + (one.joy > 0 ? Math.abs(Math.sin(now * 5.2 + index)) * 0.13 * Math.min(1, one.joy) : 0) + one.set * ready * Math.abs(Math.sin(now * 3.4 + index * 1.3)) * 0.05, squash = Math.sin(one.pop * Math.PI) * 0.07, breath = walking ? 0 : Math.sin(now * 2.1 + index) * 0.008;
      pack.body.setXYZ(slot, card * (1 + squash), card * (1 - squash + breath), one.aura * 0.75);
      pack.mesh.setMatrixAt(slot, matrix.makeTranslation(one.at.x, one.at.y - sole + hop, one.at.z));
      feet.setMatrixAt(index, matrix.makeTranslation(one.at.x, one.at.y + 0.035, one.at.z));
      turn.setFromAxisAngle(up, one.heading);
      const lift = one.who.cat ? 0.56 : 0.78;
      if (one.hat) { const n = hatted[one.hat] ?? 0; hatted[one.hat] = n + 1; hats[one.hat].setMatrixAt(n, matrix.compose(at.set(one.at.x + aside * Math.cos(facing.value), one.at.y + crown * (1 - squash) + hop, one.at.z - aside * Math.sin(facing.value)), turn, size)); }
      if (one.load) {
        loads[one.load].setMatrixAt(loaded[one.load]++, matrix.compose(at.set(one.at.x, one.at.y + tall * lift + hop + (one.hat ? 0.12 : 0), one.at.z), turn, size));
      } else if ((one.set > 0.3 || one.tool && (one.busy > 0 || one.labour > 0)) && !walking) {
        if (one.set > 0.3) one.tool = toolOf(one);
        const t = 1 - one.busy, bent = one.set > 0.3 ? -1.2 * one.set + Math.sin(now * 3.4 + index) * 0.06 : t < 0.16 ? -1.5 * (t / 0.16) : t < 0.3 ? -1.5 + 3 * ((t - 0.16) / 0.14) ** 2 : 1.5 - 1.2 * Math.min(1, (t - 0.3) / 0.6);
        tilt.setFromAxisAngle(side, bent); at.set(0.18, tall * 0.36, 0.18).applyQuaternion(turn).add(one.at);
        tools[one.tool!]?.setMatrixAt(loaded[one.tool!]++, matrix.compose(at, turn.multiply(tilt), size));
      }
    });
    for (const pack of packs) { pack.mesh.count = pack.n; pack.mesh.instanceMatrix.needsUpdate = pack.frame.needsUpdate = pack.body.needsUpdate = true; }
    feet.count = folk.length; feet.instanceMatrix.needsUpdate = true;
    for (const [name, mesh] of [...Object.entries(loads), ...Object.entries(tools), ...Object.entries(hats)]) { mesh.count = loaded[name] ?? hatted[name] ?? 0; mesh.visible = mesh.count > 0; if (mesh.count) mesh.instanceMatrix.needsUpdate = true; }
  }
  const swing = (one: Someone, to: number, k: number) => { const d = to - one.heading; one.heading += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); };
  return { group, sync, act, lineUp, nod, rouse, update, cheer() { folk.forEach((one, i) => waiting.push({ t: i * 0.03, run: () => { one.pop = 1; one.aura = 1; } })); }, hop(id: number) { const one = folk[id]; if (one) { one.pop = 1; one.aura = 1; } }, where: (id: number) => folk[id]?.at };
}

const LOAD: Record<Good, () => THREE.BufferGeometry> = {
  food: () => join([rod(0.25, 0.18, 0.22, '#c79a52', { move: [0, 0.11, 0] }, 12), ...[[0, 0.26, 0, '#e58a2e'], [0.12, 0.24, 0.06, '#d23b55'], [-0.12, 0.24, 0.04, '#7fa03c'], [0.02, 0.25, -0.12, '#8e4fa0']].map(([x, y, z, hex]) => ball(0.1, hex as string, { move: [x as number, y as number, z as number] }, 1))]),
  wood: () => join([[-0.1, 0.09], [0.1, 0.09], [0, 0.25]].flatMap(([z, y]) => [rod(0.09, 0.09, 0.9, '#7d5230', { turn: [0, 0, Math.PI / 2], move: [0, y, z] }, 8), ...[-1, 1].map(s => rod(0.078, 0.078, 0.012, '#dcb27a', { turn: [0, 0, Math.PI / 2], move: [s * 0.455, y, z], foot: 0 }, 8))])),
  stone: () => join([box(0.44, 0.26, 0.32, '#c2bcae', { move: [0, 0.13, 0] }), box(0.26, 0.18, 0.24, '#a8a69e', { turn: [0, 0.4, 0], move: [0.04, 0.35, 0] })]),
};
