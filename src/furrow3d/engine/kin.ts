// The painted kin, standing in the valley as cut-outs that turn to face you, take the light, and throw real shadows.
import * as THREE from 'three';
import { FOLK, FOLK_IDS, type Tile } from '../../furrow/rules/data';
import type { Verb } from '../../furrow/rules/work';
import { ball, box, join, ring, rod, tinted } from './craft';
import { height } from './land';
import { U, paint, paintShadow, type Patch } from './shared';

export const facing = { value: 0 };
const STOOD = 'vec3 stood(vec3 q, float yaw) { vec2 side = vec2(cos(yaw), -sin(yaw)); return vec3(side.x * q.x * uSize.x, q.y * uSize.y, side.y * q.x * uSize.x); }';
const PLACE = `uniform float uYaw; uniform vec2 uSize; uniform vec4 uFrame; ${STOOD}`, CROWD = `uniform float uYaw; ${STOOD}`;
/** A whole crowd shares one mesh. aFrame: which picture. aBody: width, height, glow. aCoat, aCloth: fur and shirt dyes, and how strongly the fur takes it. */
const MANY = 'attribute vec4 aFrame, aCoat; attribute vec3 aBody, aCloth; varying vec4 vFrame, vCoat; varying vec3 vCloth; varying float vAura;\n#define uFrame aFrame\n#define uSize aBody\n';
const DYED = /* glsl */`
  { // The shirt is the olive part of the picture, between the ruff and the knees.
    vec3 q = sqrt(pic.rgb); float most = max(q.r, max(q.g, q.b)), span = most - min(q.r, min(q.g, q.b)), lum = dot(pic.rgb, vec3(.3, .55, .15));
    float cloth = smoothstep(.46, .56, (q.g - q.b) / (span + .001)) * smoothstep(.22, .3, span / (most + .001)) * smoothstep(.76, .68, most) * smoothstep(.24, .3, vCard.y) * smoothstep(.74, .66, vCard.y) * step(.01, vCloth.r + vCloth.g);
    diffuseColor.rgb = mix(mix(pic.rgb, lum * vCoat.rgb, vCoat.a), lum * vCloth, cloth); }`;
export function cutout(map: THREE.Texture, size: [number, number], key: string, many = 0) {
  const uniforms = { uYaw: facing, uSize: { value: new THREE.Vector2(...size) }, uFrame: { value: new THREE.Vector4(0, 0, 1, 1) }, uAura: { value: 0 } };
  const patch: Patch = {
    key: many ? 'crowd' : key, uniforms, vertexHead: `${many ? MANY + CROWD : PLACE} varying vec2 vCard; varying vec2 vPic;`,
    normal: 'vec2 across = vec2(cos(uYaw), -sin(uYaw)); vec2 front = vec2(sin(uYaw), cos(uYaw)); objectNormal = normalize(vec3(front.x * .75 + across.x * position.x * 1.5, .62, front.y * .75 + across.y * position.x * 1.5));',
    vertex: 'transformed = stood(position, uYaw); vCard = uv; vPic = uFrame.xy + uv * uFrame.zw;' + (many ? 'vFrame = aFrame; vCoat = aCoat; vCloth = aCloth; vAura = aBody.z;' : ''),
    head: many ? 'uniform float uYaw; varying vec2 vCard, vPic; varying vec4 vFrame, vCoat; varying vec3 vCloth; varying float vAura;\n#define uFrame vFrame\n#define uAura vAura\n' : 'uniform vec4 uFrame; uniform float uYaw, uAura; varying vec2 vCard; varying vec2 vPic;',
    colour: `vec4 pic = texture2D(map, vPic); if (pic.a < .45) discard; diffuseColor.rgb = pic.rgb; diffuseColor.a = 1.; ${many ? DYED : ''}`,
    light: /* glsl */`
      // Paint keeps some light of its own, so a face is never lost against the sun.
      vec3 soft = (uZenith + uHorizon) * .22 + uSunColour * .10;
      outgoingLight = mix(outgoingLight, diffuseColor.rgb * (soft + .10), .34);
      vec2 across2 = vec2(cos(uYaw), -sin(uYaw)); vec2 lean = vec2(dot(uSun.xz, across2), uSun.y) * uFrame.zw * .03 * vec2(sign(uFrame.z), 1.);
      float rim = 1. - texture2D(map, clamp(vPic + lean, min(uFrame.xy, uFrame.xy + uFrame.zw), max(uFrame.xy, uFrame.xy + uFrame.zw))).a;
      float behind = .35 + .65 * smoothstep(-.2, .6, -dot(uSun.xz, vec2(sin(uYaw), cos(uYaw))));
      outgoingLight += rim * uSunColour * (.12 + diffuseColor.rgb * .5) * behind;
      outgoingLight += uAura * uStreakColour * (rim * .8 + .05);`,
  };
  const material = paint(new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }), patch);
  const place = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    place(shader, renderer);
    // The picture is sampled by hand, and its own flat shape would shade itself: look for shadows a step toward the sun instead.
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '');
    shader.vertexShader = shader.vertexShader.replace('#include <shadowmap_vertex>', 'worldPosition.xyz += uSun * .9;\n#include <shadowmap_vertex>');
  };
  // Seen from the sun, the card turns to face the sun, so its shadow is never a sliver.
  const shade = paintShadow({ key: many ? 'crowd-cut' : `${key}-cut`, uniforms, vertexHead: `${many ? MANY + CROWD : PLACE} varying vec2 vPic;`, vertex: 'transformed = stood(position, atan(uSun.x, uSun.z)); vPic = uFrame.xy + uv * uFrame.zw;' }, { map, side: THREE.DoubleSide });
  const own = shade.onBeforeCompile;
  shade.onBeforeCompile = (shader, renderer) => {
    own(shader, renderer);
    // Cut out by hand: the shadow pass takes alphaTest from the material above, which has none.
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPic;').replace('#include <map_fragment>', 'diffuseColor = texture2D(map, vPic); if (diffuseColor.a < .45) discard;');
  };
  const card = new THREE.PlaneGeometry(1, 1, 6, 1).translate(0, 0.5, 0), mesh = many ? new THREE.InstancedMesh(card, material, many) : new THREE.Mesh(card, material);
  mesh.customDepthMaterial = shade;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}
/** A soft dark spot where feet meet the ground. */
export const spot = (() => { let shared: THREE.MeshBasicMaterial | null = null; return (wide: number, deep: number) => {
  if (!shared) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
    const c = canvas.getContext('2d')!, g = c.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(12,10,24,.62)'); g.addColorStop(0.55, 'rgba(12,10,24,.3)'); g.addColorStop(1, 'rgba(12,10,24,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    shared = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false });
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2), shared);
  mesh.position.y = 0.03; mesh.renderOrder = 1; mesh.layers.set(1);
  return mesh;
}; })();

/* ---------- Tools ---------- */
export type Tool = 'hoe' | 'axe' | 'pickaxe' | 'hammer' | 'can' | 'rod' | 'basket' | 'packet';
const IRON = '#8f98a6', WOOD = '#a87848';
export const TOOLS: Record<Tool, () => THREE.BufferGeometry> = {
  hoe: () => join([rod(0.018, 0.022, 0.95, WOOD, { move: [0, 0.38, 0] }, 6), box(0.2, 0.03, 0.14, IRON, { turn: [0.35, 0, 0], move: [0, 0.83, 0.08] })]),
  axe: () => join([rod(0.02, 0.026, 0.8, WOOD, { move: [0, 0.32, 0] }, 6), tinted(new THREE.CylinderGeometry(0.15, 0.09, 0.05, 3, 1).scale(1, 1, 1.1).rotateZ(Math.PI / 2), IRON, { move: [0, 0.66, 0.1], turn: [0, 0, 0] })]),
  pickaxe: () => join([rod(0.02, 0.026, 0.85, WOOD, { move: [0, 0.35, 0] }, 6), ring(0.34, 0.032, IRON, { turn: [0, Math.PI / 2, 0], move: [0, 0.44, 0] }, 1.5).rotateX(0)]),
  hammer: () => join([rod(0.018, 0.022, 0.55, WOOD, { move: [0, 0.22, 0] }, 6), box(0.1, 0.11, 0.25, IRON, { move: [0, 0.5, 0] })]),
  can: () => join([rod(0.13, 0.15, 0.24, '#4f93a8', { move: [0, 0, 0] }, 12), rod(0.025, 0.035, 0.32, '#4f93a8', { turn: [0.95, 0, 0], move: [0, 0.05, 0.24] }, 6), rod(0.06, 0.03, 0.05, '#6fb0c2', { turn: [0.95, 0, 0], move: [0, 0.145, 0.375] }, 8), ring(0.13, 0.016, '#3d7688', { turn: [0, Math.PI / 2, 0], move: [0, 0.13, -0.04] }, 3.14)]),
  rod: () => join([rod(0.006, 0.02, 1.7, '#b98a4e', { move: [0, 0.8, 0] }, 6), rod(0.026, 0.026, 0.24, '#6b4527', { move: [0, 0.02, 0] }, 6), ring(0.045, 0.014, '#e0a83c', { turn: [0, 1.57, 0], move: [0, 0.16, 0.04] })]),
  basket: () => join([rod(0.2, 0.15, 0.2, '#c79a52', { move: [0, 0, 0] }, 12), ring(0.2, 0.024, '#a87c3c', { turn: [Math.PI / 2, 0, 0], move: [0, 0.1, 0] }), ring(0.19, 0.016, '#a87c3c', { move: [0, 0.1, 0] }, 3.14)]),
  packet: () => join([box(0.16, 0.22, 0.03, '#f3e4c0'), ball(0.04, '#d04a5c', { move: [0, 0.02, 0.02] }, 1)]),
};
const FOR: Partial<Record<Verb, Tool>> = { hoe: 'hoe', chop: 'axe', mine: 'pickaxe', build: 'hammer', water: 'can', cast: 'rod', reel: 'rod', sow: 'packet', pick: 'basket', eggs: 'basket', find: 'basket' };
const SWUNG: Tool[] = ['hoe', 'axe', 'pickaxe', 'hammer'];

/* ---------- Walking about ---------- */
export class Walker {
  readonly root = new THREE.Group();
  readonly at = new THREE.Vector3();
  private queue: Tile[] = [];
  private stride = 0;
  private heading = 0;
  private busy = 0;
  private verb: Verb | null = null;
  private look: Tile | null = null;
  private tools = new Map<Tool, THREE.Mesh>();
  private held: Tool | null = null;
  private hand = new THREE.Group();
  private body: ReturnType<typeof cutout>;
  speed = 0;
  asleep = false;
  private pop = 0;

  constructor(sheet: THREE.Texture, private rows: number, private tall: number, key: string, private material: THREE.Material, private nap?: { map: THREE.Texture; size: [number, number] }) {
    this.body = cutout(sheet, [tall, tall], key);
    this.root.add(this.body.mesh, spot(tall * 0.62, tall * 0.34), this.hand);
    if (nap) { const curled = cutout(nap.map, nap.size, `${key}-nap`); curled.mesh.visible = false; curled.mesh.position.set(0, -0.03, 0); this.root.add(curled.mesh); this.curled = curled.mesh; }
  }
  private curled: THREE.Mesh | null = null;

  put([x, z]: Tile) { this.queue = []; this.verb = null; this.busy = 0; this.at.set(x, height(x, z), z); }
  walk(tiles: Tile[]) { this.queue.push(...tiles); }
  /** Something done on the spot, facing it. */
  work(verb: Verb, look: Tile) { this.verb = verb; this.look = look; this.busy = 1; this.pop = 1; }
  idle() { this.verb = null; }
  get walking() { return this.queue.length > 0; }
  get facing() { return this.heading; }
  /** Where the end of the fishing rod is. */
  tip(out: THREE.Vector3) { const tool = this.tools.get('rod'); return tool ? tool.localToWorld(out.set(0, 1.66, 0)) : out.copy(this.at).setY(this.at.y + 1.4); }

  private hold(tool: Tool | null) {
    if (tool === this.held) return;
    if (this.held) this.tools.get(this.held)!.visible = false;
    this.held = tool;
    if (!tool) return;
    let mesh = this.tools.get(tool);
    if (!mesh) { mesh = new THREE.Mesh(TOOLS[tool](), this.material); mesh.castShadow = true; this.hand.add(mesh); this.tools.set(tool, mesh); }
    mesh.visible = true;
  }

  update(dt: number, now: number, glow: number, fishing: boolean) {
    let left = 0, px = this.at.x, pz = this.at.z;
    for (const [x, z] of this.queue) { left += Math.hypot(x - px, z - pz); px = x; pz = z; }
    // An easy walk that quickens when there is a lot of ground waiting.
    const want = left > 0.02 ? Math.max(3.1, left / 0.62) : 0;
    this.speed += (want - this.speed) * Math.min(1, dt * 12);
    let go = left > 0.02 ? Math.max(this.speed, 1.5) * dt : 0;
    while (go > 0 && this.queue.length) {
      const [tx, tz] = this.queue[0], dx = tx - this.at.x, dz = tz - this.at.z, d = Math.hypot(dx, dz);
      if (d > 0.03) this.turn(Math.atan2(dx, dz), dt * 14);
      if (d <= go) { this.at.x = tx; this.at.z = tz; this.queue.shift(); go -= d; } else { this.at.x += (dx / d) * go; this.at.z += (dz / d) * go; go = 0; }
    }
    if (!this.queue.length && this.look && this.verb) { const dx = this.look[0] - this.at.x, dz = this.look[1] - this.at.z; if (Math.hypot(dx, dz) > 0.1) this.turn(Math.atan2(dx, dz), dt * 16); }
    this.at.y += (height(this.at.x, this.at.z) - this.at.y) * Math.min(1, dt * 16);
    this.busy = Math.max(0, this.busy - dt * 1.55);
    this.pop = Math.max(0, this.pop - dt * 3.6);
    const walking = left > 0.02;
    this.stride = walking ? this.stride + dt * (5 + this.speed * 1.35) : 0;
    this.draw(walking, now, glow, fishing);
  }
  private turn(to: number, k: number) { let d = to - this.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); this.heading += d * Math.min(1, k); }

  private draw(walking: boolean, now: number, glow: number, fishing: boolean) {
    const { mesh, uniforms } = this.body;
    this.root.position.copy(this.at);
    // Which of the five painted directions matches, seen from where the camera is.
    let seen = this.heading - facing.value;
    seen = Math.atan2(Math.sin(seen), Math.cos(seen));
    const column = Math.min(4, Math.round(Math.abs(seen) / (Math.PI / 4))), west = seen < -0.2 && column > 0 && column < 4;
    const low = !walking && this.busy > 0.25 && this.rows > 5 && !!this.verb && ['sow', 'pick', 'find', 'eggs'].includes(this.verb);
    const row = walking ? 1 + (Math.floor(this.stride) % 4) : low ? 5 : 0, w = 1 / 5, h = 1 / this.rows;
    uniforms.uFrame.value.set(west ? (column + 1) * w : column * w, 1 - (row + 1) * h, west ? -w : w, h);
    const hop = walking ? Math.abs(Math.sin(this.stride * Math.PI / 2)) * 0.05 * Math.min(1.6, this.speed / 4) : Math.sin(now * 2.1) * 0.006;
    const squash = Math.sin(this.pop * Math.PI) * 0.09;
    mesh.position.y = -0.035 * this.tall + hop;
    uniforms.uSize.value.set(this.tall * (1 + squash), this.tall * (1 - squash + (walking ? 0 : Math.sin(now * 2.1) * 0.008)));
    uniforms.uAura.value = glow;
    if (this.curled) { this.curled.visible = this.asleep; this.curled.scale.set(1, 1 + Math.sin(now * 1.5) * 0.025, 1); }
    mesh.visible = !(this.asleep && this.curled);
    const tool = !mesh.visible ? null : fishing && !walking ? 'rod' : !walking && this.busy > 0 && this.verb ? FOR[this.verb] ?? null : null;
    this.hold(tool);
    if (!tool) return;
    this.hand.rotation.y = this.heading;
    const held = this.tools.get(tool)!;
    held.rotation.set(0, 0, 0);
    if (SWUNG.includes(tool)) {
      // Up and back, down hard, then a slow recovery.
      const t = 1 - this.busy, swing = t < 0.16 ? -1.5 * (t / 0.16) : t < 0.3 ? -1.5 + 3.0 * ((t - 0.16) / 0.14) ** 2 : 1.5 - 1.2 * Math.min(1, (t - 0.3) / 0.6);
      held.position.set(0.16, 0.56, 0.16); held.rotation.x = swing;
    } else if (tool === 'can') { held.position.set(0.1, 0.62 + Math.sin(now * 9) * 0.01, 0.3); held.rotation.x = 0.55 * Math.min(1, this.busy * 3); }
    else if (tool === 'rod') { const tug = this.busy > 0 ? Math.sin((1 - this.busy) * 9) * this.busy : 0; held.position.set(0.12, 0.6, 0.18); held.rotation.x = 0.72 - tug * 0.55 + Math.sin(now * 1.7) * 0.02; }
    else { held.position.set(0.05, 0.42, 0.42); held.rotation.z = Math.sin(now * 8) * 0.06; }
  }
}

/* ---------- Neighbours ---------- */
const AT_FAIR: Tile[] = [[14.3, 11.5], [9.7, 11.5], [13.7, 13]];
export function createFolk(pictures: THREE.Texture[]) {
  const group = new THREE.Group(), sizes: [number, number][] = [[1.35, 0.91], [1.4, 1.7], [1.5, 0.96]];
  const folk = FOLK_IDS.map((id, i) => {
    const root = new THREE.Group(), { mesh, uniforms } = cutout(pictures[i], sizes[i], id);
    root.add(mesh, spot(sizes[i][0] * 0.9, sizes[i][0] * 0.42));
    group.add(root);
    return { root, uniforms, size: sizes[i], cheer: 0, home: FOLK[id].spot };
  });
  return {
    group,
    sync(fair: boolean) { folk.forEach(({ root, home }, i) => { const [x, z] = fair ? AT_FAIR[i] : home; root.position.set(x, height(x, z), z); }); },
    cheer(i: number) { folk[i].cheer = 1; },
    update(dt: number, now: number) {
      folk.forEach((f, i) => {
        f.cheer = Math.max(0, f.cheer - dt * 0.9);
        const breath = Math.sin(now * 1.6 + i * 2) * 0.012, hop = Math.abs(Math.sin(f.cheer * 9.4)) * f.cheer * 0.22;
        f.uniforms.uSize.value.set(f.size[0] * (1 + breath * 0.4), f.size[1] * (1 - breath + hop * 0.2));
        f.root.children[0].position.y = -0.02 + hop;
      });
    },
  };
}
