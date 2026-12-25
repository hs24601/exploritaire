// The party out on the road, seen from the side like a little stage: they walk in from the left, line up against what lives there, and fight it out
// with whatever the cards brought. It shares the town's sky, lamps and trees, and only one of the two is ever drawn.
import * as THREE from 'three';
import { cutout, facing, spot } from '../../furrow3d/engine/kin';
import { setGround } from '../../furrow3d/engine/land';
import { clamp } from '../../furrow3d/engine/noise';
import type { Build } from '../../furrow3d/engine/quality';
import { U } from '../../furrow3d/engine/shared';
import type { createSky } from '../../furrow3d/engine/sky';
import { createSparks } from '../../furrow3d/engine/sparks';
import type { createTrees } from '../../furrow3d/engine/trees';
import { craftMaterial } from '../../furrow3d/engine/craft';
import type { Person, Town } from '../rules/town';
import { gearName, type Beat, type Trip } from '../rules/trip';
import { FOES, ROLES, WILDS, type Arm, type PlaceId } from '../rules/wilds';
import { METAL, WEAPON } from './arms';
import { HATS } from './clothes';
import { dyes } from './crowd';
import { FOE_SHAPES, foeGlow, foeMaterial, type FoeShape } from './foes';
import { CAT, DOG, frameOf, standing, strideOf } from './kin';
import { REST, createMoves, read, type Move, type Mover } from './moves';
import type { Pictures } from './stage';
import { Arc, Bolt } from './strokes';
import { LOOKS, TRAIL, chestShape, forkPost, dress, floor, lake, wall } from './wildland';

const DEG = Math.PI / 180, MANY = 6, PALETTE = ['#ff7eb8', '#ffb35c', '#ffe66b', '#8df09a', '#7fc8ff', '#c79bff'];
/** Front to back. */
const SEATS: [number, number][] = [[-1.45, 0.3], [-2.45, -0.55], [-3.4, 0.45], [-4.3, -0.4]], ROW: [number, number][] = [[1.95, 0.1], [3.45, -0.95], [4.5, 0.5]];
/** How long it takes to walk out of one room, and into the next. */
const OUT = 0.6, IN = 1.15;
const ONE = new THREE.Vector3(1, 1, 1);
type Tone = 'hit' | 'hurt' | 'mend' | 'guard' | 'art' | 'loot' | 'big';
/** What can be heard of a fight, at the moment it is seen. */
export type Noise = 'whoosh' | 'strike' | 'heavy' | 'flame' | 'art' | 'mend' | 'hurt' | 'block' | 'break' | 'fell';

/** Someone of the party, or whoever they find. */
class Fighter implements Mover {
  pose = REST; /** How far away the one they are after is, across the stage. */ gap = 0;
  readonly at = new THREE.Vector3(); readonly kit = new THREE.Group();
  weapon: THREE.Mesh | null = null; hat: THREE.Mesh | null = null; key = '';
  seat: [number, number] = [0, 0]; stride = 0; aura = 0; down = false; fur: [number, number, number, number] = [1, 1, 1, 0]; sore = 0; lie = 0; gone = false; heading = Math.PI / 2;
  constructor(readonly slot: number, readonly cat: boolean) {}
  /** Up to the crown of the hat. */ get tall() { return this.cat ? 1.3 : 1.56; }
  get drawn() { return this.cat ? CAT : DOG; }
}
interface Beast extends Mover { gap: number; shape: FoeShape; root: THREE.Group; inner: THREE.Group; arms: THREE.Group[]; skin: ReturnType<typeof foeMaterial>; glow: ReturnType<typeof foeGlow> | null; shade: THREE.Mesh; seat: [number, number]; size: number; reel: boolean; dying: number; fall: number; rise: number }
interface Room { group: THREE.Group; lights: THREE.Vector3[]; lid: THREE.Object3D | null }

export function createTrail({ pictures, sky, trees, timber, stonework, lamps, spec, calm }: {
  pictures: Pictures; sky: ReturnType<typeof createSky>; trees: ReturnType<typeof createTrees>; timber: THREE.Material; stonework: THREE.Material; lamps: THREE.PointLight[]; spec: Build; calm: boolean;
}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.3, 420), sparks = createSparks(), plain = craftMaterial(0), rough = craftMaterial(0.2);
  scene.add(sparks.group);
  camera.layers.enable(1); camera.layers.enable(2);
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, shadow = true) => { const made = new THREE.Mesh(g, m); made.castShadow = shadow; made.receiveShadow = true; return made; };

  /* ---------- Where they are ---------- */
  const grounds = new Map<PlaceId, THREE.Group>(), glows = new Map<PlaceId, ReturnType<typeof foeGlow>>();
  let place: PlaceId | null = null, room: Room | null = null, roomNo = -1, kindNow = '';
  function go(next: PlaceId) {
    if (place === next) return;
    if (place) scene.remove(grounds.get(place)!);
    place = next;
    let ground = grounds.get(next);
    if (!ground) {
      grounds.set(next, ground = new THREE.Group()); glows.set(next, foeGlow(LOOKS[next].glow));
      ground.add(floor(next, pictures));
      if (LOOKS[next].cave) ground.add(mesh(wall(next), rough, false));
      if (LOOKS[next].water) ground.add(lake());
    }
    ground.name = 'land'; scene.add(ground); sparks.sky.visible = !LOOKS[next].cave;
  }
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), size = new THREE.Vector3();
  function setOut(trip: Trip, no: number) {
    const kind = trip.path[no] ?? 'chest';
    if (room) { scene.remove(room.group); room.group.traverse(o => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) o.geometry.dispose(); }); }
    const made = dress(trip.place, kind, trip.seed + no * 97 + 5), group = new THREE.Group();
    group.add(mesh(made.solid, plain)); if (made.mossy) group.add(mesh(made.mossy, trip.place === 'hill' || trip.place === 'root' ? plain : stonework));
    if (made.glow) group.add(new THREE.Mesh(made.glow, glows.get(trip.place)!.material));
    for (const [shapes, spots] of [[trees.pine, made.pines], [trees.broad, made.broads]] as const) if (spots.length) for (const { geometry, material, shade } of shapes) {
      const many = new THREE.InstancedMesh(geometry, material, spots.length);
      spots.forEach(([x, z, k], i) => many.setMatrixAt(i, matrix.compose(v.set(x, made.height(x, z) - 0.05, z), turn.setFromAxisAngle(up, i * 2.4 + x), size.setScalar(k))));
      many.castShadow = many.receiveShadow = true; many.frustumCulled = false; if (shade) many.customDepthMaterial = shade; group.add(many);
    }
    let lid: THREE.Object3D | null = null;
    if (kind === 'chest') { const { box, lid: top } = chestShape(), chest = new THREE.Group(); lid = new THREE.Group(); lid.position.set(0, 0.42, -0.3); lid.add(mesh(top, plain)); chest.add(mesh(box, plain), lid); chest.position.set(2.1 * tight, 0, -0.5); chest.rotation.y = -0.45; group.add(chest); }
    group.name = 'room'; scene.add(group); room = { group, lights: made.lights.map(p => new THREE.Vector3(...p)), lid }; roomNo = no; kindNow = kind;
  }

  /** It turns up when the room is done with, and points both ways. */
  const post = new THREE.Group(); post.add(mesh(forkPost(), plain)); post.visible = false; post.rotation.y = -0.18; scene.add(post); let shownPost = 0;

  /* ---------- The party ---------- */
  const packs = [cutout(pictures.hero, [1, 1], 'dogs', MANY), cutout(pictures.banks, [1, 1], 'cats', MANY)].map(({ mesh: card }) => {
    const many = card as THREE.InstancedMesh, attribute = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(MANY * n), n), frame = attribute(4), body = attribute(3), coat = attribute(4), cloth = attribute(3);
    many.geometry.setAttribute('aFrame', frame); many.geometry.setAttribute('aBody', body); many.geometry.setAttribute('aCoat', coat); many.geometry.setAttribute('aCloth', cloth); many.count = MANY; scene.add(many);
    return { mesh: many, frame, body, coat, cloth };
  });
  const foot = spot(0.86, 0.46), feet = new THREE.InstancedMesh(foot.geometry, foot.material as THREE.Material, MANY * 2 + 4); feet.renderOrder = 1; feet.layers.set(1); feet.frustumCulled = false; scene.add(feet);
  let party: Fighter[] = [], guest: Fighter | null = null;
  const dressed = new Map<string, THREE.BufferGeometry>(), cached = (key: string, make: () => THREE.BufferGeometry) => { let g = dressed.get(key); if (!g) dressed.set(key, g = make()); return g; };
  function clothe(one: Fighter, person: Person) {
    const key = `${person.calling}${person.gear.arm}${person.sure}${person.wears}${person.love}${person.gear.coat}`, pack = packs[+one.cat], { fur, cloth } = dyes(person);
    one.fur = fur; pack.coat.setXYZW(one.slot, ...fur); pack.cloth.setXYZ(one.slot, ...cloth); pack.coat.needsUpdate = pack.cloth.needsUpdate = true;
    if (key === one.key) return;
    one.key = key;
    if (one.weapon) one.kit.remove(one.weapon); if (one.hat) scene.remove(one.hat);
    one.weapon = mesh(cached(`${person.calling}${person.gear.arm}`, () => WEAPON[person.calling](person.gear.arm)), plain); one.kit.add(one.weapon);
    one.hat = person.sure && person.wears ? mesh(cached(`h${person.love}${+(person.wears > 1)}`, () => HATS[person.love](person.wears > 1)), plain) : null; if (one.hat) scene.add(one.hat);
  }
  function muster(trip: Trip, town: Town) {
    moves.clear();
    for (const one of [...party, ...(guest ? [guest] : [])]) { scene.remove(one.kit); if (one.hat) scene.remove(one.hat); }
    guest = null; const slots = [0, 0];
    party = trip.party.map((f, i) => { const person = town.folk[f.id], one = new Fighter(slots[+person.cat]++, person.cat); scene.add(one.kit); one.seat = SEATS[i]; one.down = f.down; clothe(one, person); return one; });
    packs.forEach((pack, i) => { for (let n = slots[i]; n < MANY; n++) pack.body.setXYZ(n, 0, 0, 0); });
  }

  /* ---------- What they meet ---------- */
  let beasts: Beast[] = [];
  const shapes = new Map<string, FoeShape>();
  function meet(trip: Trip, fresh: boolean) {
    for (const b of beasts) scene.remove(b.root, b.shade);
    beasts = trip.foes.map((foe, i) => {
      let shape = shapes.get(foe.kind); if (!shape) shapes.set(foe.kind, shape = FOE_SHAPES[foe.kind]());
      const boss = !!FOES[foe.kind].boss, root = new THREE.Group(), inner = new THREE.Group(), skin = foeMaterial(), glow = shape.glow ? foeGlow(shape.hue) : null, brute = !boss && i === 0 && trip.foes.length === 2 && foe.max > trip.foes[1].max * 1.5;
      inner.add(mesh(shape.body, skin.material)); if (shape.glow && glow) inner.add(mesh(shape.glow, glow.material, foe.kind === 'wisp' || foe.kind === 'moonwisp'));
      const arms = (shape.arms ?? []).map(({ shape: g, at }) => { const arm = new THREE.Group(); arm.position.set(...at); arm.add(mesh(g, skin.material)); inner.add(arm); return arm; });
      root.add(inner); const shade = spot(shape.wide * 1.25, shape.wide * 0.62); scene.add(root, shade);
      return { shape, root, inner, arms, skin, glow, shade, seat: boss ? [3.1, -0.45] : ROW[i % 3], size: brute ? 1.35 : 1, pose: REST, gap: 0, reel: foe.reeling > 0, dying: foe.hp > 0 ? 0 : 1, fall: 0, rise: fresh ? 0 : 1 };
    });
  }

  /* ---------- What a beat looks like ---------- */
  const moves = createMoves(calm), view: Mover = { pose: REST };
  let hear: (noise: Noise) => void = () => {};
  const waiting: { t: number; run: () => void }[] = [], later = (t: number, run: () => void) => { waiting.push({ t, run }); };
  let words: HTMLElement | null = null, wide = 2, tall = 2, upright = 0, tight = 1, count = 0;
  function say(at: THREE.Vector3, lift: number, text: string, tone: Tone) {
    if (!words) return;
    v.copy(at); v.y += lift; v.project(camera);
    const el = document.createElement('b'), long = tone === 'big' ? 1500 : tone === 'art' || tone === 'loot' ? 1200 : 850, x = (v.x + 1) / 2 * wide + ((count++ % 3) - 1) * 12, y = (1 - v.y) / 2 * tall;
    el.className = `bt-float is-${tone}`; el.textContent = text; el.style.left = `${clamp(x, 60, wide - 60)}px`; el.style.top = `${Math.max(brow, y)}px`; words.append(el);
    const gone = () => el.remove();
    if (calm) { window.setTimeout(gone, long); return; }
    el.animate([{ translate: '-50% -20%', scale: 0.5, opacity: 0 }, { translate: '-50% -70%', scale: 1.15, opacity: 1, offset: 0.16 }, { translate: '-50% -90%', scale: 1, opacity: 1, offset: 0.7 }, { translate: '-50% -170%', scale: 0.96, opacity: 0 }], { duration: long, easing: 'ease-out', fill: 'both' }).finished.then(gone, gone);
  }
  const centre = (b: Beast, out = new THREE.Vector3()) => out.copy(b.root.position).setY(b.root.position.y + b.shape.tall * b.size * 0.5);
  const burst = (at: THREE.Vector3, lift: number, colours: string[], n: number, more: Partial<Parameters<typeof sparks.burst>[4]> = {}) => sparks.burst('spark', at.x, at.y + lift, at.z + 0.2, { n, colours, size: [0.12, 0.3], speed: 2.2, up: 1.6, spread: 0.25, fall: 2.4, life: [0.35, 0.75], ...more });
  const FIRE = ['#ffd257', '#ff8a2e', '#ff5a1e'], STEEL = ['#ffffff', '#ffe9b0', '#bfe4ff'], LEAF = ['#9ff0a0', '#e4ffd0', '#ffb8cc'], GUARD = ['#8fc8ff', '#d8edff'];
  let bubble = 0;
  const arcs = [new Arc(), new Arc(), new Arc()], bolts = [new Bolt(), new Bolt(), new Bolt(), new Bolt()]; let nextArc = 0, nextBolt = 0; arcs.forEach(arc => scene.add(arc.mesh));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uOn: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN; varying vec3 vE; varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vE = normalize(cameraPosition - w.xyz); vY = position.y; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vE; varying float vY; uniform float uOn; void main() { float rim = pow(1. - abs(dot(normalize(vN), vE)), 2.6), ring = smoothstep(.12, 0., abs(vY - (1. - uOn))); gl_FragColor = vec4(vec3(.35, .65, 1.) * (rim * .42 + ring * .4) * sin(uOn * 3.1416), 1.); }',
  }));
  dome.layers.set(1); dome.renderOrder = 6; dome.visible = false; scene.add(dome);
  /** What one of the party does, and everything that comes of it, all in one movement. */
  function strike(who: number, art: { rank: number; name: string } | null, came: Beat[], trip: Trip, town: Town) {
    const one = party[who]; if (!one) return;
    const person = town.folk[trip.party[who].id], { calling } = person, hit = came.find(b => b.kind === 'hit' || b.kind === 'break'), b = hit && 'foe' in hit ? beasts[hit.foe] : undefined, fire = calling === 'lamp', TONE = fire ? FIRE : calling === 'herb' ? LEAF : calling === 'guard' ? GUARD : STEEL;
    const land = () => came.forEach((beat, i) => later(i * (art ? 0.09 : 0.06), () => effect(beat, { fire, hard: !!art, by: one })));
    if (b) one.gap = Math.max(0.35, b.root.position.x - b.shape.wide * b.size * 0.42 - 0.42 - one.at.x);
    if (art) {
      const flare = () => {
        sparks.burst('spark', one.at.x, 0.2, one.at.z, { n: 12 + art.rank * 8, colours: TONE, size: [0.12, 0.3], speed: 1, up: 2.6, spread: 0.4, fall: 0.3, life: [0.5, 1] });
        say(one.at, one.tall + 0.35, art.name, 'art'); hear('art');
      };
      if (calling === 'blade' && b) { later(0.12, flare); swung(one, person.gear.arm, 1.35); moves.go('cleave', one, { arc: arcs[nextArc], camera: view }, { whoosh: () => hear('whoosh'), hit: land }); }
      else moves.go('cast', one, { camera: view }, { burst: () => { flare(); land(); } });
      return;
    }
    if (!b) { land(); return; }
    if (calling === 'blade') { swung(one, person.gear.arm, 1); moves.go('slash', one, { arc: arcs[nextArc] }, { whoosh: () => hear('whoosh'), hit: land }); return; }
    if (calling === 'guard') { moves.go('bash', one, {}, { hit: land }); return; }
    const bolt = bolts[nextBolt = (nextBolt + 1) % bolts.length]; bolt.to.copy(centre(b, v)); bolt.from.set(one.at.x + 0.55, one.tall * 0.9, one.at.z + 0.2);
    moves.go('throw', one, { bolt }, { loose: () => hear('flame'), hit: land }); flying.set(bolt, TONE);
  }
  /** The arc a blade leaves is where the blade will be when it lands, in the colour of its metal. */
  function swung(one: Fighter, tier: number, size: number) { const arc = arcs[nextArc = (nextArc + 1) % arcs.length]; arc.size = size * (0.72 + tight * 0.28); arc.hue(tier > 1 ? METAL[Math.min(6, tier)] : '#ffe9b0'); arc.at.set(one.at.x + one.gap * 0.9 + 0.3, one.tall * 0.42 + (size - 1) * 0.5, one.at.z + 0.3); }
  const flying = new Map<Bolt, string[]>();
  /** What came of it, on whoever it came to. */
  function effect(beat: Beat, { fire = false, hard = false, by }: { fire?: boolean; hard?: boolean; by?: Fighter } = {}) {
    switch (beat.kind) {
      case 'hit': {
        const b = beasts[beat.foe]; if (!b) return;
        moves.go('flinch', b); const at = centre(b).clone(); hear(hard ? 'heavy' : fire ? 'flame' : 'strike');
        if (fire) sparks.burst('spark', at.x, at.y - 0.2, at.z + 0.2, { n: hard ? 40 : 22, colours: FIRE, size: [0.25, hard ? 0.8 : 0.6], speed: 1.6, up: hard ? 4 : 3, spread: 0.45, fall: -0.6, life: [0.4, 0.9], glow: 1.4 }); else burst(at, 0, STEEL, hard ? 18 : 9, hard ? { speed: 3.4 } : {});
        say(at, b.shape.tall * b.size * 0.12, String(beat.n), 'hit');
        if (beat.fell) { b.dying = 0.001; hear('fell'); sparks.burst('dust', at.x, 0.2, at.z, { n: 16, colours: b.shape.bits, size: [0.3, 0.7], speed: 1.8, up: 1, spread: 0.6, fall: 0.6, life: [0.5, 1.1] }); burst(at, 0, b.shape.bits, 22, { up: 2.6, spread: 0.5 }); }
        return;
      }
      case 'break': { const b = beasts[beat.foe]; if (!b) return; b.reel = true; hear('break'); moves.go('stagger', b, { camera: view }); burst(centre(b).clone(), b.shape.tall * 0.3, ['#ffe66b', '#ffffff', '#8fe9ff'], 26, { speed: 3.4, round: true }); say(centre(b), b.shape.tall * b.size * 0.6, 'Break', 'big'); return; }
      case 'mend': { const to = party[beat.to]; if (!to) return; to.aura = 1; hear('mend'); sparks.burst('spark', to.at.x, 0.4, to.at.z + 0.2, { n: 10, colours: LEAF, size: [0.12, 0.26], speed: 0.5, up: 1.9, spread: 0.4, fall: -0.2, life: [0.6, 1.1] }); say(to.at, to.tall, `+${beat.n}`, 'mend'); return; }
      case 'guard': { bubble = 1; if (by) by.aura = 1; say(v.set(-2.6 * tight, 0, 0).clone(), 2.1, `+${beat.n} guard`, 'guard'); return; }
      default:
    }
  }
  /** A foe's move, on everyone it reaches. */
  function blow(at: number, came: (Beat & { kind: 'blow' })[]) {
    const b = beasts[at], [first] = came, front = Math.max(...came.map(c => party[c.to]?.at.x ?? -9)); if (!b) return;
    const heavy = b.shape.wide > 1.6, spell = first.verb === 'bind' || first.verb === 'sap', move: Move = spell ? 'conjure' : heavy ? 'slam' : 'bite';
    b.gap = Math.max(0.3, b.root.position.x - b.shape.wide * b.size * 0.42 - 0.4 - (front > -9 ? front : -1.45 * tight));
    moves.go(move, b, { camera: view }, { land: () => {
      if (heavy && !spell) sparks.burst('dust', b.root.position.x - b.gap * 0.5 - 0.6, 0.1, b.root.position.z + 0.3, { n: 14, colours: ['#d8c6a0', '#c4ab80'], size: [0.3, 0.7], speed: 2.2, up: 0.6, spread: 0.5, fall: 0.4, life: [0.5, 1] });
      if (first.verb === 'bind') { for (const x of [-3.6, -2.2, -0.8]) sparks.burst('chip', x * tight, 0.1, 0.4, { n: 8, colours: ['#54382c', '#8a5ac8', '#6fae48'], size: [0.08, 0.2], speed: 1.2, up: 2.6, spread: 0.3 }); hear('block'); say(v.set(-2.2 * tight, 0, 0).clone(), 1.9, 'Roots hold the next deal', 'hurt'); return; }
      if (first.verb === 'sap') { sparks.burst('smoke', -2.4 * tight, 0.9, 0.2, { n: 8, colours: ['#5a6a80', '#8fe4ff'], size: [0.3, 0.6], speed: 0.6, up: 0.9, spread: 0.7, fall: -0.2, life: [0.6, 1.1] }); if (first.n) say(v.set(-2.4 * tight, 0, 0).clone(), 1.9, `${first.n} flames out`, 'hurt'); return; }
      came.forEach((beat, i) => later(i * 0.05, () => {
        const to = party[beat.to]; if (!to) return;
        const high = to.tall * 0.9 + i * 0.36; // One above the other, since they stand close.
        if (beat.soaked) { bubble = Math.max(bubble, 0.8); burst(to.at, to.tall * 0.5, GUARD, 8); }
        if (beat.n) { moves.go('hurt', to, { camera: view }); if (!i) hear('hurt'); burst(to.at, to.tall * 0.5, ['#ff7a6a', '#ffd0a0'], 10); say(to.at, high, String(beat.n), 'hurt'); } else { moves.go('brace', to, { camera: view }); if (!i) hear('block'); say(to.at, high, 'Guarded', 'guard'); }
        if (beat.fell) { to.down = true; hear('fell'); sparks.burst('dust', to.at.x, 0.1, to.at.z, { n: 10, colours: ['#d8c6a0', '#c4ab80'], size: [0.3, 0.6], speed: 1, up: 0.4, spread: 0.4, fall: 0.3, life: [0.5, 0.9] }); }
      }));
    } });
  }
  function show(beat: Beat, trip: Trip, town: Town) {
    switch (beat.kind) {
      case 'hit': case 'break': case 'guard': effect(beat); return;
      case 'mend': { const by = party[beat.who]; if (by && !by.down && beat.who !== beat.to) moves.go('heal', by, {}, { mend: () => effect(beat) }); else effect(beat); return; }
      case 'up': { const b = beasts[beat.foe]; if (b) b.reel = false; return; }
      case 'clear': party.forEach((p, i) => later(0.55 + i * 0.09, () => { p.down = false; moves.go('cheer', p); })); return;
      case 'level': { const p = party[beat.who]; if (!p) return; moves.go('cheer', p); p.aura = 1; sparks.burst('spark', p.at.x, 0.1, p.at.z, { n: 30, colours: ['#ffe08a', '#fff6d8', '#ffffff'], size: [0.12, 0.3], speed: 0.5, up: 4, spread: 0.35, fall: 0.2, life: [0.6, 1.2] }); say(p.at, p.tall + 0.3, beat.art ? `Level ${beat.level}: ${beat.art}` : `Level ${beat.level}`, beat.art ? 'big' : 'art'); clothe(p, town.folk[trip.party[beat.who].id]); return; }
      case 'loot': { const [x, z] = kindNow === 'chest' ? [2.1 * tight, -0.5] : [2.6 * tight, 0]; sparks.burst('spark', x, 0.7, z, { n: 12, colours: ['#ffd35a', '#fff0b0'], size: [0.12, 0.26], speed: 1.4, up: 2.8, spread: 0.3, fall: 4, life: [0.5, 1] }); say(v.set(x, 0, z).clone(), 1.5, `+${beat.n} ${beat.good}`, 'loot'); return; }
      case 'gear': { const i = trip.party.findIndex(f => f.id === beat.prize.who), p = party[i]; if (!p) return; const person = town.folk[beat.prize.who]; clothe(p, person); moves.go('cheer', p); p.aura = 1; burst(p.at, p.tall * 0.5, PALETTE, 22, { up: 2.6 }); say(p.at, p.tall + 0.3, gearName(beat.prize, person), 'big'); return; }
      case 'bless': { v.set(2.4 * tight, 0, -0.5); const at = v.clone(); for (let i = 0; i < 3; i++) later(i * 0.22, () => sparks.burst('spark', at.x, 0.9 + i * 0.3, at.z, { round: true, n: 22, colours: [PALETTE[i * 2], '#ffffff'], size: [0.12, 0.3], speed: 1.6, up: 1.4, spread: 0.2, fall: 0.6, life: [0.7, 1.4], glow: 1.4 })); party.forEach(p => { p.aura = 1; moves.go('cheer', p); }); say(at, 2, 'A wild card', 'big'); return; }
      case 'found': if (guest) { moves.go('cheer', guest); guest.aura = 1; burst(guest.at, 1, ['#ffb8cc', '#fff3dc'], 16); say(guest.at, guest.tall + 0.2, 'Found someone', 'big'); } return;
      case 'won': for (let i = 0; i < 9; i++) later(0.3 + i * 0.17, () => sparks.burst('spark', (((i * 7) % 9) / 8 - 0.5) * 9 * tight, 2.4 + (i % 3) * 0.7, -1.5, { round: true, n: 34, colours: [PALETTE[i % 6], '#ffffff'], size: [0.16, 0.36], speed: 3, spread: 0, fall: 1.8, life: [0.6, 1.2], glow: 1.5 })); return;
      case 'fell': dark = 1; return;
      default:
    }
  }

  /* ---------- In step with the rules ---------- */
  let trip: Trip | null = null, fade = 1, fadeTo = 1, dark = 0, active = false, brow = 90;
  const seatOf = ([x, z]: [number, number]): [number, number] => [x * tight, z * (1 + upright * 0.7)];
  /** Into a room: dressed, lit, and with whatever is in it. */
  function enter(next: Trip, no: number, fresh: boolean) {
    go(next.place); setOut(next, no); meet(next.room === no ? next : { ...next, foes: [] }, fresh); dark = 0;
    party.forEach(one => { const [x, z] = seatOf(one.seat); one.at.set(fresh && !calm ? x - 6.2 * tight : x, 0, z); one.gone = false; one.heading = Math.PI / 2; });
    if (guest) { scene.remove(guest.kit); if (guest.hat) scene.remove(guest.hat); guest = null; }
    if (next.path[no] === 'lost') { guest = new Fighter(5, next.seed % 2 > 0); const [x, z] = seatOf([2.3, -0.2]); guest.at.set(x, 0, z); guest.heading = -Math.PI / 2 + 0.6; guest.seat = [2.3, -0.2]; packs[+guest.cat].coat.setXYZW(5, 1.8, 0.75, 0.35, 0.6); packs[+guest.cat].cloth.setXYZ(5, 0.4, 1.6, 1.4); packs[+guest.cat].coat.needsUpdate = packs[+guest.cat].cloth.needsUpdate = true; }
  }
  /** The road as it stands, with nothing going on. */
  function sync(next: Trip, town: Town) { trip = next; waiting.length = 0; muster(next, town); enter(next, Math.max(0, next.room), false); fade = fadeTo = 1; }
  function play(next: Trip, town: Town, beats: Beat[]) {
    const known = trip && trip.seed === next.seed; trip = next;
    if (!known) muster(next, town);
    const at = beats.findIndex(b => b.kind === 'arrive');
    if (at >= 0) {
      const wait = known && room ? OUT : 0;
      if (wait) { party.forEach(p => { p.gone = true; }); fadeTo = 0; } else fade = 0;
      later(wait, () => { enter(next, next.room, true); fadeTo = 1; });
      if (kindNow || beats.length > 1) later(wait + IN * 0.75, () => { if (room?.lid) open = 1; });
      beats.filter(b => b.kind !== 'arrive').forEach((beat, i) => later(wait + IN + i * 0.42, () => show(beat, next, town)));
      return;
    }
    if (!known || roomNo !== next.room) enter(next, Math.max(0, next.room), false);
    // Within a beat things follow one another, and what is won at the end of a fight takes its time. What one of them does brings everything that comes of it along.
    let t = 0;
    for (let i = 0; i < beats.length; i++) {
      const beat = beats[i], came: Beat[] = [];
      if (beat.kind === 'art' || beat.kind === 'hit') {
        const { who } = beat; if (beat.kind === 'hit') came.push(beat);
        for (let more = beats[i + 1]; more && (beat.kind === 'art' ? more.kind === 'break' || ((more.kind === 'hit' || more.kind === 'mend' || more.kind === 'guard') && more.who === who) : more.kind === 'hit' && more.who === who); more = beats[i + 1]) { came.push(more); i++; }
        later(t, () => strike(who, beat.kind === 'art' ? beat : null, came, next, town)); t += beat.kind === 'art' ? 0.2 : 0.16; continue;
      }
      if (beat.kind === 'blow') { const all = [beat]; for (let more = beats[i + 1]; more?.kind === 'blow' && more.foe === beat.foe; more = beats[i + 1]) { all.push(more); i++; } later(t, () => blow(beat.foe, all)); t += beats[i + 1]?.kind === 'hit' ? 0.62 : 0.18; continue; } // What is turned back goes back once it has landed.
      if (beat.kind === 'clear') t += 0.45;
      later(t, () => show(beat, next, town)); t += beat.kind === 'clear' ? 0.5 : beat.kind === 'level' ? 0.16 : beat.kind === 'gear' || beat.kind === 'loot' ? 0.34 : 0.12;
    }
    if (next.foes.length) next.foes.forEach((foe, i) => { const b = beasts[i]; if (b && foe.hp > 0) b.reel = foe.reeling > 0; });
  }
  let open = 0;
  /** A card of the party's shift: whoever it was played on lifts what they carry, or whoever brings the most of it. */
  function nod(arm: Arm, town: Town, who?: number) {
    const at = trip?.party.findIndex(f => f.id === who) ?? -1;
    if (at >= 0) { const one = party[at]; if (one) moves.go('lift', one); return; }
    const best = trip?.party.reduce((a, f, i) => { const n = f.down ? 0 : ROLES[town.folk[f.id].calling].load[arm] ?? 0; return n > a.n ? { n, i } : a; }, { n: 0, i: 0 });
    const one = best && party[best.i]; if (one) moves.go('lift', one);
  }

  /* ---------- The camera: never still, and close enough to see who is who ---------- */
  const hand = { turn: 0, tilt: 0, far: 1 }, eye = new THREE.Vector3(), focus = new THREE.Vector3();
  /** A boss wants a little more room. */
  let near = 1, far = 10, held = false, still = 0, first = true;
  function frame(w: number, h: number, under: number, top: number) {
    // On a short phone the signpost and the wild cards lie over the road as well.
    const hidden = under + (w <= 640 && h - under - top < 330 ? 96 : 0);
    wide = w; tall = h; brow = top; camera.aspect = w / h; upright = clamp((1.35 - camera.aspect) / 0.9); tight = 1 - upright * 0.42; camera.fov = 34 + upright * 14;
    const half = Math.tan(camera.fov * DEG / 2), room = Math.max(0.3, (h - hidden - top) / h);
    far = Math.max(5.7 * (1 - upright * 0.42) / (half * camera.aspect), (3.5 + upright * 0.4) / 2 / (half * room)); camera.setViewOffset(w, h, 0, (hidden - top) / 2, w, h); sparks.resize(h * spec.sharp, camera.fov);
    party.forEach(p => { const [x, z] = seatOf(p.seat); if (!p.gone) { p.at.x = x; p.at.z = z; } });
  }
  function look(dt: number, time: number) {
    still = held ? 0 : still + dt; if (still > 5) { const k = 1 - Math.exp(-dt * 0.5); hand.turn -= hand.turn * k; hand.tilt -= hand.tilt * k; }
    const push = read(view, 'push'), rattle = read(view, 'shake'); near += ((kindNow === 'boss' ? 1.12 - upright * 0.08 : 1) - near) * Math.min(1, dt * 3);
    const sway = calm ? 0 : 1, a = hand.turn + (Math.sin(time * 0.16) * 5 - 2) * DEG * sway, t = clamp(12 * DEG + upright * 5 * DEG + hand.tilt + Math.sin(time * 0.21 + 1) * 0.8 * DEG * sway, 3 * DEG, 60 * DEG), d = far * hand.far * (1 - push * 0.05 * sway) * near, shake = rattle * 0.035 * sway;
    focus.set(Math.sin(time * 0.11) * 0.12 * sway + Math.sin(time * 61) * shake, 1.22 - (1 - upright) * 0.24 + Math.sin(time * 53) * shake, -0.25);
    eye.set(focus.x + Math.sin(a) * Math.cos(t) * d, focus.y + Math.sin(t) * d, focus.z + Math.cos(a) * Math.cos(t) * d); camera.position.lerp(eye, first ? 1 : 1 - Math.exp(-dt * 6)); first = false;
    camera.position.y = Math.max(0.5, camera.position.y); camera.lookAt(focus); camera.updateMatrixWorld();
  }

  /* ---------- Every frame ---------- */
  function light(time: number) {
    const { hour, cave } = LOOKS[place!], { sun, fill } = sky;
    sky.update(hour, 0, v.set(0, 0, 0), 3); U.uMist.value *= cave ? 0 : 0.4;
    if (cave) {
      U.uZenith.value.set(cave.zenith); U.uHorizon.value.set(cave.horizon); U.uGlow.value.setRGB(0, 0, 0); U.uSunColour.value.set(cave.key).multiplyScalar(cave.bright); U.uNight.value = 0; U.uAir.value = cave.air;
      U.uSun.value.set(-0.42, 0.82, 0.4).normalize(); sun.color.copy(U.uSunColour.value); sun.intensity = 1.1; sun.position.copy(U.uSun.value).multiplyScalar(42); sun.target.position.set(0, 0, 0); fill.color.set(cave.above); fill.groundColor.set(cave.below); fill.intensity = cave.fill; sky.state.lift = 1.12;
    } else fill.intensity *= hour > 20 ? 1.35 : 1;
    // The lamplighter's own light goes with them; the rest hang where the room wants them.
    const bearer = party.find(p => p.key.startsWith('lamp') && !p.down), spots = room?.lights ?? [], glow = LOOKS[place!].glow;
    lamps.forEach((lamp, i) => {
      const own = i === 0 && bearer, at = own ? v.set(bearer.at.x + 0.3, 1.1, bearer.at.z + 0.5) : spots[bearer ? i - 1 : i];
      lamp.intensity = at ? (cave ? 13 : hour > 20 ? 9 : 2.5) * (own ? 0.8 + Math.max(bearer.aura, read(bearer, 'glow')) : 1) * (1 + Math.sin(time * 8 + i * 2) * 0.06) : 0; if (at) { lamp.position.copy(at); lamp.distance = 9; } lamp.color.set(own ? '#ffc46a' : glow);
    });

  }
  let mote = 0;
  function update(dt: number, clock: number) {
    if (!trip) return;
    for (let i = waiting.length - 1; i >= 0; i--) waiting[i].t -= dt;
    for (const due of waiting.filter(w => w.t <= 0).sort((a, b) => a.t - b.t)) { waiting.splice(waiting.indexOf(due), 1); due.run(); }
    if (!place) return;
    moves.tick(dt);
    const ease = (k: number) => Math.min(1, dt * k);
    fade += clamp(fadeTo - fade, -dt * 2.4, dt * 2.4); look(dt, clock); facing.value = Math.atan2(camera.position.x - focus.x, camera.position.z - focus.z); U.uFocus.value.copy(focus).setY(100); light(clock);
    if (room?.lid) { room.lid.rotation.x += ((open ? -1.9 : 0) - room.lid.rotation.x) * ease(6); if (open && room.lid.rotation.x < -0.2 && open < 2) { open = 2; sparks.burst('spark', 2.1 * tight, 0.7, -0.4, { n: 30, colours: ['#ffe08a', '#fff6d8', '#ffc24a'], size: [0.14, 0.34], speed: 1, up: 3.4, spread: 0.4, fall: 2, life: [0.6, 1.2] }); } } else open = 0;

    shownPost += ((trip.stage === 'fork' && !waiting.length && !party.some(p => p.gone) ? 1 : 0) - shownPost) * ease(9); post.visible = shownPost > 0.02; post.position.set((kindNow === 'fight' || kindNow === 'brute' ? 2.3 : 4.1) * tight, (1 - shownPost) * -0.5, kindNow === 'fight' || kindNow === 'brute' ? 0 : -1.1); post.scale.set(shownPost, shownPost * (1 + Math.sin(shownPost * Math.PI) * 0.12), shownPost);

    let shades = 0; const bodies = guest ? [...party, guest] : party;
    bodies.forEach((one, i) => {
      const pack = packs[+one.cat], { slot } = one, [sx, sz] = seatOf(one.seat), to = one.gone ? sx + 8 * tight : sx, gap = to - one.at.x, walking = Math.abs(gap) > 0.05 && !one.down;
      if (walking) { const go = Math.sign(gap) * Math.min(Math.abs(gap), dt * (one.gone ? 7.5 : Math.max(2.4, Math.abs(gap) * 3.4)) * (0.6 + tight * 0.4)); one.at.x += go; one.stride += dt * 9; } else one.stride = 0;
      one.at.z = sz; one.aura = Math.max(0, one.aura - dt * 1.3); one.lie += (+one.down - one.lie) * ease(8);
      const { card, sole } = one.drawn, { pose } = one, k = one.tall;
      const [aside, crown] = frameOf(one.drawn, pose.clip !== undefined || pose.pose !== undefined ? pose : walking ? strideOf(one.stride) : standing, one.heading - facing.value, pack.frame, slot);
      // The motion, over a breath of their own; whoever is down lies low until the room is quiet.
      const breath = walking || one.down ? 0 : Math.sin(clock * 2.3 + i) * 0.012, across1 = read(one, 'sx', 1) * (1 + one.lie * 0.18), up1 = read(one, 'sy', 1) * (1 + breath) * (1 - one.lie * 0.62), lean = -read(one, 'r') * DEG * (1 - one.lie), cos = Math.cos(lean), sin = Math.sin(lean), red = read(one, 'red');
      const x = one.at.x + read(one, 'near') * one.gap + read(one, 'x') * tight, y = read(one, 'y') + (walking ? Math.abs(Math.sin(one.stride * 1.57)) * 0.06 : 0);
      pack.body.setXYZ(slot, card * across1, card * up1, Math.max(one.aura, read(one, 'glow')) * 0.85);
      if (red || one.sore) { const [r, g, b, a] = one.fur; one.sore = red; pack.coat.setXYZW(slot, r + (2.2 - r) * red, g + (0.45 - g) * red, b + (0.35 - b) * red, a + (0.75 - a) * red); pack.coat.needsUpdate = true; }
      pack.mesh.setMatrixAt(slot, matrix.compose(v.set(x, y - sole * up1, one.at.z), turn.setFromAxisAngle(size.set(Math.sin(facing.value), 0, Math.cos(facing.value)), lean), ONE)); feet.setMatrixAt(shades++, matrix.makeTranslation(x, 0.035, one.at.z));
      /** Something they hold or wear leans with them. */
      const hang = (what: THREE.Object3D, across: number, over: number, out: number) => what.position.set(x + across * cos - over * sin, y + across * sin + over * cos, one.at.z + out);
      if (one.hat) { one.hat.visible = !one.down; hang(one.hat, aside * across1, crown * up1, 0); one.hat.rotation.set(0, one.heading, lean); }
      if (one.weapon) {
        const kind = one.key.slice(0, 5), shield = kind === 'guard', swing = -read(one, 'arm') * DEG;
        one.kit.visible = !one.down; hang(one.kit, (shield ? 0.3 : 0.24) + read(one, 'reach'), k * (shield ? 0.24 : 0.3) * up1 + read(one, 'raise'), 0.2); one.kit.rotation.set(0, shield ? 1 - read(one, 'reach') * 1.5 : 0, lean + (shield ? 0 : (kind === 'blade' ? -0.35 + Math.sin(clock * 2.3 + i) * 0.04 : -0.08) + swing));
      }
    });
    for (const pack of packs) { pack.mesh.instanceMatrix.needsUpdate = pack.frame.needsUpdate = pack.body.needsUpdate = true; }
    feet.count = shades; feet.instanceMatrix.needsUpdate = true;

    beasts.forEach((b, i) => {
      const [x, z] = seatOf(b.seat), { shape, inner, root } = b, heavy = shape.wide > 1.6;
      b.rise = Math.min(1, b.rise + dt * 1.5); b.fall += (+b.reel - b.fall) * ease(7);
      if (b.dying) b.dying = Math.min(1, b.dying + dt * 1.9);
      const sx = read(b, 'sx', 1), sy = read(b, 'sy', 1), flash = read(b, 'flash'), float = shape.floats ? shape.floats + Math.sin(clock * 2 + i * 2) * 0.12 : 0, in1 = 1 - (1 - b.rise) ** 3, gone = 1 - b.dying, bob = Math.sin(clock * (heavy ? 1.7 : 2.6) + i * 1.7);
      root.visible = b.shade.visible = b.dying < 1;
      root.position.set(x - read(b, 'near') * b.gap - read(b, 'x') * tight, float * in1 + read(b, 'y') - (1 - in1) * 0.4, z); root.rotation.set(0, -Math.PI / 2 + 0.82, -b.fall * 0.26 * (shape.floats ? 1.4 : 1) + Math.sin(clock * 5) * b.fall * 0.05 + read(b, 'r') * DEG);
      const s = b.size * (0.86 + tight * 0.14) * in1, flat = b.dying ? 1 + b.dying * 0.5 : 1; inner.scale.set(s * flat * (1 + bob * 0.018) * sx, s * gone * (1 - bob * 0.025) * sy * (1 - b.fall * 0.1), s * flat * (1 + bob * 0.018) * sx);
      b.arms.forEach((arm, k) => { arm.rotation.x = Math.sin(clock * 1.7 + k * 2) * 0.07 + read(b, 'arms') * DEG + b.fall * 0.3; });
      b.skin.flash.value = flash * (heavy ? 0.5 : 0.75); b.skin.pale.value = b.fall; if (b.glow) b.glow.lit.value = (1.35 + Math.sin(clock * 3 + i) * 0.12 + flash + read(b, 'lit')) * (1 - b.fall * 0.7);
      b.shade.position.set(root.position.x, 0.03, z); b.shade.scale.setScalar(Math.max(0.01, in1 * gone * b.size));
      if (b.fall > 0.5 && Math.random() < dt * 9) sparks.burst('spark', root.position.x + Math.sin(clock * 5) * 0.4 * shape.wide, shape.tall * b.size + float + 0.1, z + Math.cos(clock * 5) * 0.3, { n: 1, colours: ['#ffe66b', '#fff6d8'], size: [0.16, 0.26], speed: 0.1, up: 0.2, spread: 0, fall: 0, life: [0.4, 0.6] });
    });
    arcs.forEach(arc => arc.update()); bolts.forEach(bolt => bolt.update(at => sparks.burst('spark', at.x, at.y, at.z, { n: 3, colours: flying.get(bolt)!, size: [0.2, 0.42], speed: 0.3, up: 0.2, spread: 0.06, fall: -0.2, life: [0.16, 0.34], glow: 1.4 })));
    bubble = Math.max(0, bubble - dt * 1.5); dome.visible = bubble > 0.01; (dome.material as THREE.ShaderMaterial).uniforms.uOn.value = 1 - bubble; dome.scale.set(2.5 * tight, 2.05, 1.5); dome.position.set(-2.6 * tight, 0, 0);
    mote -= dt; if (mote < 0) { mote = 0.16; const x = (Math.random() - 0.5) * 14, z = -4 + Math.random() * 6; sparks.burst('spark', x, 0.3 + Math.random() * 2.4, z, { n: 1, colours: LOOKS[place].motes, size: [0.05, 0.11], speed: 0.15, up: 0.22, spread: 0.2, fall: -0.05, life: [2, 3.6] }); }
    sparks.update(dt); pinAll();
  }

  /* ---------- Words over their heads ---------- */
  const pins = new Set<{ el: HTMLElement; at: number; ours: boolean; half: number }>(), row: { el: HTMLElement; x: number; y: number; half: number }[] = [], ally: { x: number; y: number; half: number }[] = [];
  function pinAll() {
    row.length = ally.length = 0;
    for (const pin of pins) {
      const { el, at, ours } = pin;
      const one = party[at];
      if (ours) {
        el.style.visibility = !one || fade < 0.6 || one.gone ? 'hidden' : 'visible'; if (!one) continue;
        v.set(one.at.x, one.tall * 0.92, one.at.z).project(camera); const x = (v.x + 1) / 2 * wide, half = pin.half ||= ((el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0) / 2; let y = (1 - v.y) / 2 * tall;
        // Kin who stand close: one bar goes above the other.
        for (const it of ally) if (Math.abs(it.x - x) < it.half + half + 2 && Math.abs(it.y - y) < 14) y = it.y - 14;
        ally.push({ x, y, half }); el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; continue;
      }
      const b = beasts[at]; if (!b) { el.style.visibility = 'hidden'; continue; }
      const [x, z] = seatOf(b.seat); v.set(x, b.shape.tall * b.size * (0.86 + tight * 0.14) + (b.shape.floats ?? 0) + 0.24, z).project(camera); const shown = !b.dying && b.rise >= 0.6 && fade >= 0.6, half = pin.half ||= ((el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0) / 2;
      el.style.visibility = shown ? 'visible' : 'hidden'; if (shown) row.push({ el, x: clamp((v.x + 1) / 2 * wide, half + 6, Math.max(half + 6, wide - half - 6)), y: Math.max((1 - v.y) / 2 * tall, brow + 56), half });
    }
    // Side by side on a narrow screen: each makes room for the ones to its right.
    row.sort((a, b) => b.x - a.x).forEach((one, i) => { for (let k = 0; k < i; k++) if (Math.abs(row[k].y - one.y) < 60) one.x = Math.min(one.x, row[k].x - row[k].half - one.half - 3); one.el.style.transform = `translate(${one.x.toFixed(1)}px, ${one.y.toFixed(1)}px)`; });
  }
  return {
    scene, camera, sync, play, nod, update, frame, sparks,
    /** The horn: everyone is off. */
    horn() { party.forEach((p, i) => later(i * 0.07, () => { moves.go('cheer', p); })); },
    /** The town hands over its sky and lamps while the road is on show. */
    enter(on: boolean) { active = on; if (on) { setGround(TRAIL); scene.add(sky.group, ...lamps); first = true; fade = 0.15; fadeTo = 1; } else if (words) words.replaceChildren(); },
    get on() { return active; }, get ready() { return !!trip; },
    tone: () => ({ lift: sky.state.lift * (1 - dark * 0.35), focus: camera.position.distanceTo(focus), dream: dark * 0.5, warm: 0, fade: calm ? Math.max(0.2, fade) : fade }),
    speak(el: HTMLElement | null) { words = el; }, heed(to: (noise: Noise) => void) { hear = to; },
    pin(el: HTMLElement, at: number, ours: boolean) { const pin = { el, at, ours, half: 0 }; pins.add(pin); pinAll(); return () => { pins.delete(pin); }; },
    view: {
      grab(on: boolean) { held = on; }, drag(dx: number, dy: number) { hand.turn = clamp(hand.turn - dx * 0.004, -0.9, 0.9); hand.tilt = clamp(hand.tilt + dy * 0.003, -0.12, 0.6); still = 0; }, zoom(by: number) { hand.far = clamp(hand.far * by, 0.6, 1.25); still = 0; }, home() { hand.turn = hand.tilt = 0; hand.far = 1; },
    },
  };
}
export type Trail = ReturnType<typeof createTrail>;
