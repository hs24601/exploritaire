// Pines to fell, blossom trees that wait for spring, and the forest on the hills.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TREES, TREE_HP, TREE_BACK } from '../../furrow/rules/data';
import type { Farm } from '../../furrow/rules/farm';
import { height } from './land';
import { blossomTexture, leafTexture, needleTexture } from './leaves';
import { bumps, stream, type Stream } from './noise';
import { paint, paintShadow, type Patch } from './shared';

const at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), place = new THREE.Matrix4(), spin = new THREE.Euler();

/** Every leaf card knows the middle of its card (to grow from) and the middle of its clump (to be lit as one soft mass). */
function card(width: number, tall: number, centre: THREE.Vector3, facing: THREE.Quaternion, heart: THREE.Vector3, shade: number, anchorTop = false) {
  const geometry = new THREE.PlaneGeometry(width, tall);
  if (anchorTop) geometry.translate(0, -tall / 2, 0);
  geometry.applyQuaternion(facing).translate(centre.x, centre.y, centre.z);
  const p = geometry.attributes.position, normal = geometry.attributes.normal, centres: number[] = [], shades: number[] = [];
  for (let i = 0; i < p.count; i++) {
    at.set(p.getX(i), p.getY(i), p.getZ(i)).sub(heart).normalize();
    normal.setXYZ(i, at.x, at.y, at.z);
    centres.push(centre.x, centre.y, centre.z); shades.push(shade);
  }
  geometry.setAttribute('aCentre', new THREE.Float32BufferAttribute(centres, 3));
  geometry.setAttribute('aShade', new THREE.Float32BufferAttribute(shades, 1));
  return geometry;
}
/** A tapering limb through a few points. */
export function limb(points: THREE.Vector3[], thick: number, thin: number, sides = 6) {
  const curve = new THREE.CatmullRomCurve3(points), steps = Math.max(3, points.length * 2);
  const geometry = new THREE.TubeGeometry(curve, steps, 1, sides), p = geometry.attributes.position, centre = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    curve.getPointAt(i / steps, centre);
    const r = thick + (thin - thick) * (i / steps) ** 0.8;
    for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; at.set(p.getX(k), p.getY(k), p.getZ(k)).sub(centre).multiplyScalar(r).add(centre); p.setXYZ(k, at.x, at.y, at.z); }
  }
  geometry.computeVertexNormals();
  return geometry;
}

const SWAY = /* glsl */`
vec3 swayed(vec3 q, vec2 root, float tall) {
  float gust = texture2D(uPaint, root * .021 - vec2(uTime * .035, uTime * .011)).r - .4;
  float k = pow(max(q.y, 0.) / tall, 1.7) * tall * .045 * uWind;
  q.x += (gust * 1.5 + sin(uTime * 1.3 + root.x) * .22) * k; q.z += (gust * .6 + cos(uTime * 1.1 + root.y) * .2) * k;
  return q;
}`;
/** A tree that stands between the camera and the farmer draws down into the ground; loose leaves in the way draw in. */
const PART = /* glsl */`
float parted(vec3 heart) {
  vec3 toHero = uFocus - cameraPosition, toHere = heart - cameraPosition;
  float along = dot(toHere, toHero) / dot(toHero, toHero), off = length(toHere - toHero * along);
  return 1. - smoothstep(2.3, 1.2, off) * smoothstep(.96, .86, along) * step(.2, heart.y - uFocus.y + 1.2);
}
float ducked(vec2 root) {
  vec2 toHero = uFocus.xz - cameraPosition.xz, toHere = root - cameraPosition.xz;
  float along = dot(toHere, toHero) / dot(toHero, toHero), off = length(toHere - toHero * along);
  return 1. - smoothstep(2.4, 1.5, off) * smoothstep(.95, .84, along) * step(0., along);
}`;
const ROOT = /* glsl */`
  #ifdef USE_INSTANCING
    vec2 root = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xz;
  #else
    vec2 root = (modelMatrix * vec4(0., 0., 0., 1.)).xz;
  #endif
`;
function barkMaterial() {
  return paint(new THREE.MeshLambertMaterial(), {
    key: 'bark', vertexHead: `${SWAY} ${PART} varying vec3 vUp;`, vertex: `${ROOT} transformed = swayed(transformed, root, 5.) * ducked(root);`, placed: 'vUp = normal;', head: 'varying vec3 vUp;',
    colour: /* glsl */`
      float grain = texture2D(uPaint, vec2((vWorld.x + vWorld.z) * .9, vWorld.y * .16)).b, wash = texture2D(uPaint, vWorld.xy * .3).g;
      diffuseColor.rgb = mix(vec3(.13, .085, .06), vec3(.36, .27, .20), grain * .8 + wash * .25);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .22, .07), smoothstep(.55, .75, wash) * smoothstep(1.4, .1, vWorld.y) * .7);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.76, .82, .92), snowAt(vWorld.xz, normalize(vUp).y) * .9);`,
  });
}

/* ---------- Pines ---------- */
export const PINE = 3.6;
function pineShape(r: Stream) {
  const boughs: THREE.BufferGeometry[] = [], tiers = 9;
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1), y = 0.62 + k ** 0.92 * (PINE - 0.95), reach = (1 - k) ** 0.85 * 1.2 + 0.2, n = Math.round(9 - k * 4);
    for (let i = 0; i < n; i++) {
      const a = ((i + (t % 2) * 0.5) / n) * Math.PI * 2 + r.between(-0.2, 0.2), droop = 0.95 - k * 0.45 + r.between(-0.12, 0.12);
      turn.setFromEuler(spin.set(-droop, 0, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a));
      boughs.push(card(reach * 1.18, reach * 1.32, new THREE.Vector3(0, y + 0.28, 0), turn, new THREE.Vector3(0, y - reach * 0.7, 0), 0.5 + 0.5 * k + r.between(-0.12, 0.12), true));
    }
  }
  turn.identity();
  for (let i = 0; i < 2; i++) boughs.push(card(0.36, 0.7, new THREE.Vector3(0, PINE + 0.12, 0), turn.clone().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.57), new THREE.Vector3(0, PINE - 1, 0), 1, true));
  return mergeGeometries(boughs)!;
}
/** shade: the same leaves as seen by the sun, which never part. */
const parting = (shade: boolean) => (shade ? '' : /* glsl */`{ vec3 heart = aCentre;
  #ifdef USE_INSTANCING
    heart = (instanceMatrix * vec4(heart, 1.)).xyz;
  #endif
  transformed = aCentre + (transformed - aCentre) * parted((modelMatrix * vec4(heart, 1.)).xyz); transformed *= ducked(root); }`);
const pinePatch = (map: THREE.Texture, shade = false): Patch => ({
  key: 'pine', soft: true, uniforms: { tLeaf: { value: map } },
  vertexHead: `attribute float aShade; attribute vec3 aCentre; varying float vShade; varying vec2 vCard; varying vec2 vRoot; varying vec3 vUp; ${SWAY} ${PART}`,
  vertex: `${ROOT} ${parting(shade)} transformed = swayed(transformed, root, 4.); vShade = aShade * (.55 + .45 * (1. - uv.y)); vCard = uv; vRoot = root;`, placed: 'vUp = normal;',
  head: 'uniform sampler2D tLeaf; varying float vShade; varying vec2 vCard; varying vec2 vRoot; varying vec3 vUp;',
  colour: /* glsl */`
    vec4 dab = texture2D(tLeaf, vec2(vCard.x, 1. - vCard.y)); if (dab.a < .42) discard;
    float own = fract(vRoot.x * 3.7 + vRoot.y * 5.1);
    vec3 dark = mix(vec3(.022, .062, .048), vec3(.03, .075, .035), own), pale = mix(vec3(.12, .235, .10), vec3(.20, .29, .085), own * .7 + .3 * uSpring);
    diffuseColor.rgb = mix(dark, pale, clamp(vShade * dab.r * 1.35, 0., 1.));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.76, .82, .93), clamp(snowAt(vWorld.xz * 1.7 + vWorld.y * 2., 1.) * smoothstep(.35, .8, dab.r * vShade + .22) * 1.1, 0., .93));`,
  light: 'outgoingLight += diffuseColor.rgb * uSunColour * pow(max(dot(normalize(vWorld - cameraPosition), uSun), 0.), 4.) * .5;',
});

/* ---------- Broad trees ---------- */
/** hue: which blossom. Crown cards grow out of their middles as spring reaches them. */
function crownPatch(leaf: THREE.Texture, bloom: THREE.Texture, shade = false): Patch {
  return {
    key: 'crown', soft: true, uniforms: { tLeaf: { value: leaf }, tBloom: { value: bloom } },
    vertexHead: `attribute float aShade; attribute vec3 aCentre; varying float vShade; varying vec2 vCard; varying vec2 vRoot; varying float vOut; ${SWAY} ${PART}`,
    vertex: /* glsl */`${ROOT}
      float out1 = smoothstep(.1 + aShade * .16, .42 + aShade * .2, springAt(root)); vOut = out1;
      transformed = aCentre + (transformed - aCentre) * mix(.16, 1., out1) + normal * .05 * sin(uTime * 1.7 + aCentre.x * 4. + aCentre.y * 3.) * uWind;
      ${parting(shade)}
      transformed = swayed(transformed, root, 5.); vShade = aShade; vCard = uv; vRoot = root;`,
    head: 'uniform sampler2D tLeaf, tBloom; varying float vShade; varying vec2 vCard; varying vec2 vRoot; varying float vOut;',
    colour: /* glsl */`
      float own = fract(vRoot.x * 2.3 + vRoot.y * 3.9), s = springAt(vRoot);
      bool petals = own < .74; vec4 dab = petals ? texture2D(tBloom, vCard) : texture2D(tLeaf, vCard);
      if (dab.a < .4) discard;
      vec3 low, high;
      if (own < .4) { low = vec3(.55, .14, .24); high = vec3(1., .64, .74); } else if (own < .74) { low = vec3(.58, .38, .42); high = vec3(1., .93, .90); } else { low = vec3(.10, .19, .03); high = vec3(.46, .58, .13); }
      if (vRoot.y < -.4 && abs(vRoot.x - 11.) < 1.6) { low = vec3(.60, .15, .26); high = vec3(1., .69, .78); }
      vec3 bud = mix(vec3(.24, .13, .12), high * .7, .35);
      diffuseColor.rgb = mix(bud, mix(low, high, clamp(vShade * .62 + dab.r * .52, 0., 1.)), vOut);`,
    light: /* glsl */`
      float through = pow(max(dot(normalize(vWorld - cameraPosition), uSun), 0.), 3.);
      outgoingLight += diffuseColor.rgb * uSunColour * (through * .42 + .05);`,
  };
}
/** Grows a trunk that forks a few times and hangs its crown on the ends. */
export function broadTree(r: Stream, tall: number, spread: number, clumps: number, cards: number) {
  const wood: THREE.BufferGeometry[] = [], crown: THREE.BufferGeometry[] = [], fork = new THREE.Vector3(r.between(-0.2, 0.2), tall * 0.42, r.between(-0.15, 0.15));
  wood.push(limb([new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(r.between(-0.14, 0.14) * spread, tall * 0.18, r.between(-0.1, 0.1)), fork], tall * 0.062, tall * 0.042, 8));
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + r.next(); wood.push(limb([new THREE.Vector3(0, tall * 0.08, 0), new THREE.Vector3(Math.cos(a) * tall * 0.06, tall * 0.015, Math.sin(a) * tall * 0.06), new THREE.Vector3(Math.cos(a) * tall * 0.13, -0.12, Math.sin(a) * tall * 0.13)], tall * 0.035, tall * 0.01, 5)); }
  for (let i = 0; i < clumps; i++) {
    const top = i === 0, a = (i / Math.max(1, clumps - 1)) * Math.PI * 2 + r.between(-0.35, 0.35), out = top ? 0 : spread * r.between(0.55, 0.82);
    const heart = new THREE.Vector3(Math.cos(a) * out, tall * (top ? 0.86 : r.between(0.58, 0.8)), Math.sin(a) * out * 0.9), radius = spread * (top ? 0.62 : r.between(0.4, 0.56));
    const mid = fork.clone().lerp(heart, 0.55).add(new THREE.Vector3(0, tall * 0.03, 0));
    wood.push(limb([fork.clone(), mid, heart.clone().add(new THREE.Vector3(0, radius * 0.3, 0))], tall * 0.034, tall * 0.007, 5));
    for (let twig = 0; twig < 3; twig++) { const b = r.next() * 6.28, end = heart.clone().add(new THREE.Vector3(Math.cos(b) * radius, r.between(-0.1, 0.8) * radius, Math.sin(b) * radius)); wood.push(limb([mid.clone().lerp(heart, 0.3), heart.clone().lerp(end, 0.45), end], tall * 0.012, tall * 0.003, 3)); }
    for (let n = 0; n < cards; n++) {
      const y = 1 - ((n + 0.5) / cards) * 1.72, flat = Math.sqrt(Math.max(0, 1 - y * y)), b = n * 2.39996 + i;
      const dir = new THREE.Vector3(Math.cos(b) * flat, y, Math.sin(b) * flat), centre = heart.clone().addScaledVector(dir, radius * r.between(0.62, 0.98));
      turn.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().add(new THREE.Vector3(r.between(-0.5, 0.5), r.between(-0.5, 0.5), r.between(-0.5, 0.5))).normalize());
      const c = radius * r.between(0.95, 1.3);
      crown.push(card(c, c, centre, turn, heart.clone().lerp(new THREE.Vector3(0, tall * 0.6, 0), 0.35), Math.min(1, Math.max(0, 0.5 + y * 0.42 + r.between(-0.1, 0.1)))));
    }
  }
  return { wood: mergeGeometries(wood.map(g => { g.deleteAttribute('uv'); return g; }))!, crown: mergeGeometries(crown)! };
}

/* ---------- Putting them out ---------- */
type Spot = [x: number, z: number, scale: number];
/** Near trees with a place in the picture. */
const BLOSSOMS: Spot[] = [[19, 1.2, 0.86], [4.6, 1.9, 0.95], [5.4, 10.4, 0.72], [35.2, 10.8, 1], [0.6, 3.1, 0.8], [21, 12.6, 0.7], [33.6, 13.4, 0.9], [19.6, 13.6, 0.62], [-2.5, 8.4, 1.1], [-3, 13.6, 1], [36, 3, 1]];
const EDGE: Spot[] = [[-0.5, 1.4, 1.05], [2.1, 0.9, 0.9], [6.5, 0.2, 1.05], [16.6, 0, 0.95], [22.6, 0.4, 0.9], [-1.4, 5.4, 1], [-1.1, 11.4, 1.1], [35.6, 0.8, 1], [34.7, 5.2, 0.8]];

/** Where trees stand. stand: pines that can be felled. clear: ground kept open. */
export interface Woods { blossoms: Spot[]; edge: Spot[]; stand: [number, number][]; old: Spot | null; clear(x: number, z: number): boolean }
const FARM: Woods = {
  blossoms: BLOSSOMS, edge: EDGE, stand: TREES, old: [11, -1.5, 1],
  clear: (x, z) => (x > -4 && x < 37.5 && z > -1.4) || (z > 15 && x > -9 && x < 43) || (x > 22 && x < 40 && z > -3.4 && z < 9) || (Math.abs(x - 11) < 4.6 && z > -4.2),
};
export function createTrees(forest: number, woods: Woods = FARM) {
  const group = new THREE.Group(), r = stream(5), bark = barkMaterial();
  const needles = needleTexture(), leaves = leafTexture(), petals = blossomTexture();
  const pineLeaf = paint(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), pinePatch(needles));
  const crownLeaf = paint(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), crownPatch(leaves, petals));
  const pineShade = paintShadow(pinePatch(needles, true), { map: flipped(needles), alphaTest: 0.42, side: THREE.DoubleSide });
  const crownShade = paintShadow(crownPatch(leaves, petals, true), { map: leaves, alphaTest: 0.4, side: THREE.DoubleSide });

  /** One shape, many places. */
  function scatter(shapes: { geometry: THREE.BufferGeometry; material: THREE.Material; shade?: THREE.Material }[], spots: Spot[], shadows: boolean) {
    for (const { geometry, material, shade } of shapes) {
      const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
      spots.forEach(([x, z, scale], i) => mesh.setMatrixAt(i, place.compose(at.set(x, height(x, z) - 0.04, z), turn.setFromEuler(spin.set(0, i * 2.4 + x, 0)), size.setScalar(scale))));
      mesh.castShadow = shadows; mesh.receiveShadow = shadows;
      if (shade) mesh.customDepthMaterial = shade;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  }
  const pineBoughs = pineShape(r), pineTrunk = limb([new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0.02, 1.2, 0), new THREE.Vector3(0, PINE * 0.92, 0)], 0.15, 0.02, 7);
  pineTrunk.deleteAttribute('uv');
  const pine = [{ geometry: pineBoughs, material: pineLeaf, shade: pineShade }, { geometry: pineTrunk, material: bark }];

  // Forest climbs the hills on every side but the open south.
  const near: Spot[] = [...woods.edge], far: Spot[] = [], round: Spot[] = [];
  for (let tries = 0; tries < forest * 9 && far.length + round.length < forest; tries++) {
    const x = r.between(-28, 64), z = r.between(-14, 26);
    if (woods.clear(x, z)) continue;
    // Gaps in the northern woods, so the mountains show between them.
    if (z < -4 && bumps(x * 0.11, z * 0.07, 52) > 0.5) continue;
    if ([...far, ...round].some(s => Math.hypot(s[0] - x, s[1] - z) < 1.15)) continue;
    (r.next() < 0.24 ? round : far).push([x, z, r.between(0.85, 1.5)]);
  }
  scatter(pine, near, true);
  const close = (s: Spot) => s[1] > -9 && s[0] > -10 && s[0] < 44;
  scatter(pine, far.filter(close), true);
  scatter(pine, far.filter(s => !close(s)), false);
  const shapes = [broadTree(stream(31), 3.5, 1.35, 6, 17), broadTree(stream(37), 3.2, 1.45, 5, 18)];
  const broad = (i: number) => [{ geometry: shapes[i].crown, material: crownLeaf, shade: crownShade }, { geometry: shapes[i].wood, material: bark }];
  for (const i of [0, 1]) { scatter(broad(i), woods.blossoms.filter((_, n) => n % 2 === i), true); const rest = round.filter((_, n) => n % 2 === i); if (rest.length) scatter(broad(i), rest, false); }

  // The old tree on top of the den. It has the most to say about how far spring has come.
  const old = woods.old && broadTree(stream(44), 5.6, 3.1, 9, 26);
  if (old) scatter([{ geometry: old.crown, material: crownLeaf, shade: crownShade }, { geometry: old.wood, material: bark }], [woods.old!], true);

  /* The pines that can be felled each stand on their own. */
  const stump = new THREE.CylinderGeometry(0.17, 0.24, 0.3, 9).translate(0, 0.12, 0);
  const cut = new THREE.CircleGeometry(0.165, 9).rotateX(-Math.PI / 2).translate(0, 0.272, 0);
  const pale = paint(new THREE.MeshLambertMaterial({ color: '#d9ad72' }), { key: 'cut', colour: 'diffuseColor.rgb *= .75 + .5 * texture2D(uPaint, vWorld.xz * 3.).g;' });
  interface Stood { root: THREE.Group; tree: THREE.Group; stump: THREE.Group; hp: number; scale: number; shake: number; fall: number; dir: number; grow: number }
  const stands: Stood[] = woods.stand.map(([x, z], i) => {
    const root = new THREE.Group(), tree = new THREE.Group(), left = new THREE.Group();
    root.position.set(x, height(x, z) - 0.03, z);
    for (const part of pine) { const mesh = new THREE.Mesh(part.geometry, part.material); mesh.castShadow = mesh.receiveShadow = true; if ('shade' in part && part.shade) mesh.customDepthMaterial = part.shade; tree.add(mesh); }
    for (const mesh of [new THREE.Mesh(stump, bark), new THREE.Mesh(cut, pale)]) { mesh.castShadow = mesh.receiveShadow = true; left.add(mesh); }
    tree.rotation.y = i * 1.9;
    root.add(tree, left);
    group.add(root);
    return { root, tree, stump: left, hp: TREE_HP, scale: 0.86 + (i % 4) * 0.09, shake: 0, fall: 0, dir: 1, grow: 1 };
  });
  /** Bring the standing trees in line with the farm. fresh: something just happened, so show it. */
  function sync(farm: Farm, fresh: boolean) {
    farm.trees.forEach(({ hp, back }, i) => {
      const s = stands[i];
      if (hp < s.hp && fresh) { s.shake = 1; if (hp <= 0) { s.fall = 0.001; s.dir = farm.at[0] <= TREES[i][0] ? -1 : 1; } }
      if (hp > 0) { s.fall = 0; if (s.hp <= 0) s.grow = fresh ? 0.35 : 1; }
      else if (!fresh) s.fall = 1;
      s.hp = hp;
      s.stump.visible = hp <= 0;
      if (hp <= 0 && s.fall >= 1) s.grow = back / TREE_BACK * 0.34;
    });
  }
  function update(dt: number, now: number) {
    for (const s of stands) {
      s.shake = Math.max(0, s.shake - dt * 2.6);
      const jolt = Math.sin(now * 46) * s.shake * 0.05;
      if (s.hp > 0) {
        s.grow = Math.min(1, s.grow + dt * 0.8);
        s.tree.visible = true;
        s.tree.scale.setScalar(s.scale * s.grow);
        // A notched tree leans a little further with every blow.
        s.tree.rotation.z = jolt + (TREE_HP - s.hp) * 0.028;
      } else if (s.fall < 1) {
        s.fall = Math.min(1, s.fall + dt * (0.5 + s.fall * 2.4));
        s.tree.scale.setScalar(s.scale * (s.fall > 0.9 ? 1 - (s.fall - 0.9) * 9.4 : 1));
        s.tree.rotation.z = s.dir * -1.5 * Math.min(1, s.fall / 0.86) ** 2.1;
        if (s.fall >= 1) s.grow = 0;
      } else {
        // A seedling beside the stump, on its way back.
        s.tree.visible = s.grow > 0.02;
        s.tree.rotation.z = 0;
        s.tree.scale.setScalar(s.scale * s.grow);
      }
    }
  }
  const crowns = [...(woods.old ? [{ x: woods.old[0], y: 5.6, z: woods.old[1], r: 3.4 }] : []), ...woods.blossoms.filter(([x, z]) => x > 0 && x < 34 && z > 0 && z < 14).map(([x, z, s]) => ({ x, y: height(x, z) + 2.8 * s, z, r: 1.3 * s }))];
  return { group, sync, update, crowns, pine, broad: broad(0) };
}
/** The depth pass reads its picture right way up. */
function flipped(texture: THREE.Texture) {
  const copy = texture.clone();
  copy.wrapT = THREE.RepeatWrapping;
  copy.repeat.set(1, -1); copy.offset.set(0, 1);
  copy.needsUpdate = true;
  return copy;
}
