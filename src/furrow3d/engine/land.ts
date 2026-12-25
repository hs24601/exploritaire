// The shape of the valley and what covers it. One tile is one unit; x runs east, z runs south, and a tile's centre is its whole number.
import * as THREE from 'three';
import { POND } from '../../furrow/rules/data';
import { bumps, clamp, layered, ridged, smooth } from './noise';
import { shape } from './quality';
import { paint } from './shared';

type Point = [number, number];
const PATHS: Point[][] = [
  [[2.6, 4.2], [7, 4.05], [12, 4.15], [18, 3.95], [24, 4.1], [31.6, 4]], [[11, 2.6], [11, 5.6]], [[6.4, 4.2], [6.2, 7], [4, 9.6], [3, 11.6]],
  [[17.8, 4], [18, 7], [17.6, 10], [15.5, 11.8], [12, 12]], [[23, 4.2], [22.6, 6], [22, 9.3]], [[23, 5.6], [25.4, 5.9], [30.2, 5.9]], [[17.8, 9.6], [19.6, 10.2]],
];
const along = (x: number, z: number, path: Point[]) => {
  let best = 99;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
};
export const roadGap = (x: number, z: number) => PATHS.reduce((best, path) => Math.min(best, along(x, z, path)), 99);
/** 1 in the middle of the pond, 0 at its edge, less on land. */
export const pondDepth = (x: number, z: number) => 1 - Math.hypot((x - POND.x) / (POND.rx + 0.35), (z - POND.y) / (POND.ry + 0.35)) + (layered(x * 0.6, z * 0.6, 2, 41) - 0.5) * 0.16;
export const WATER = -0.2;
/** The brook that feeds the pond, from the falls on the east cliff. */
export const BROOK: Point[] = [[39.6, 3.4], [37.4, 4.6], [35.6, 6.6], [33.6, 7.6], [31, 8.4]];

export interface Cover { dirt: number; soil: number; stone: number; sand: number }
const BARE: Cover = { dirt: 0, soil: 0, stone: 0, sand: 0 };
export function cover(x: number, z: number): Cover {
  if (x < -1 || x > 42 || z < -7 || z > 16) return BARE;
  const rough = layered(x * 0.8, z * 0.8, 3, 5) - 0.5;
  const road = smooth(0, 0.42, 0.62 + rough * 0.5 - roadGap(x, z));
  const fair = smooth(0, 0.5, 1 - Math.hypot((x - 12) / 4.4, (z - 11.8) / 1.6) + rough * 0.5) * 0.55;
  const yard = smooth(0, 0.5, 1 - Math.hypot((x - 19.4) / 2.6, (z - 9.7) / 1.5) + rough * 0.5) * 0.7;
  const soil = smooth(-0.18, 0.16, Math.min(x - 7.3, 15.7 - x, z - 5.35, 8.65 - z) + rough * 0.3);
  const quarry = smooth(-0.5, 0.9, Math.min(x - 23.8, 34.5 - x, 3.5 - z) + rough * 1.6);
  const shore = smooth(-0.2, -0.02, pondDepth(x, z)) + smooth(1, 0.4, along(x, z, BROOK) + rough * 0.4) * +(x > 31);
  return { dirt: Math.max(road, fair, yard), soil, stone: quarry, sand: clamp(shore) };
}

/** Height of the ground. The farm itself is nearly flat; the hills start where it ends. */
export function height(x: number, z: number): number {
  const roll = layered(x * 0.16, z * 0.16, 3, 2) - 0.5;
  let y = roll * 0.55 + (layered(x * 0.7, z * 0.7, 2, 8) - 0.5) * 0.09;
  const north = smooth(0.9, -5.5, z), west = smooth(-0.5, -13, x), east = smooth(34.6, 46, x), south = smooth(13.5, 30, z);
  const wild = layered(x * 0.09, z * 0.09, 4, 13);
  // A wooded ridge to the north, and a drop behind it, so the mountains stand clear.
  y += north * (1.3 + wild * 2.6) - smooth(-9, -24, z) * 7;
  y += west * (1.2 + wild * 5) + east * (2 + wild * 5) - south * (0.8 - wild * 1.2);
  // Cliffs above the quarry and the falls.
  y += smooth(0.5, -1.6, z + (layered(x * 0.5, 3, 2, 6) - 0.5) * 1.6) * smooth(22, 25, x) * smooth(48, 38, x) * 2.6;
  y += smooth(37.4, 39.4, x + (layered(z * 0.6, 1, 2, 9) - 0.5)) * smooth(12, 7, z) * smooth(48, 42, x) * 2.4;
  const field = smooth(-0.6, 0.5, Math.min(x - 7.3, 15.7 - x, z - 5.35, 8.65 - z));
  y = y * (1 - field * 0.85) - 0.02 * field;
  if (x > 1 && x < 33 && z > 1 && z < 14) y -= smooth(0.7, 0.1, roadGap(x, z)) * 0.05;
  const pond = x > 18 && x < 38 && z > 3 && z < 16 ? pondDepth(x, z) : -1;
  if (pond > -0.3) y = y * (1 - smooth(-0.3, 0, pond)) + smooth(-0.12, 0.6, pond) * -1.25 - smooth(-0.3, 0, pond) * 0.02;
  if (x > 31 && x < 41) {
    const bed = smooth(1.3, 0.25, along(x, z, BROOK));
    y += (Math.min(y, WATER - 0.22 + smooth(36.4, 39.6, x) * 1.1) - y) * bed;
  }
  return y;
}

/** How thickly grass grows, 0 to 1. */
export function lushness(x: number, z: number): number {
  const { dirt, soil, stone, sand } = cover(x, z);
  if (pondDepth(x, z) > -0.06) return 0;
  const steep = Math.hypot(height(x + 0.4, z) - height(x - 0.4, z), height(x, z + 0.4) - height(x, z - 0.4)) / 0.8;
  return clamp(1 - Math.max(dirt * 1.5, soil * 1.7, stone * 1.25, sand * 0.9)) * smooth(1.3, 0.75, steep);
}

/** Reads a slow field from a grid worked out once; close enough for anything scattered by the thousand. */
export function sampled(field: (x: number, z: number) => number, x0: number, z0: number, x1: number, z1: number, step = 0.24) {
  const cols = Math.ceil((x1 - x0) / step) + 2, rows = Math.ceil((z1 - z0) / step) + 2, grid = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) grid[j * cols + i] = field(x0 + i * step, z0 + j * step);
  return (x: number, z: number) => {
    const u = (x - x0) / step, v = (z - z0) / step, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, at = j * cols + i;
    return (grid[at] * (1 - s) + grid[at + 1] * s) * (1 - t) + (grid[at + cols] * (1 - s) + grid[at + cols + 1] * s) * t;
  };
}

const MAP = { x: -8, z: -8, wide: 52, tall: 30, dots: 10 };
function coverTexture() {
  const w = MAP.wide * MAP.dots, h = MAP.tall * MAP.dots, data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const c = cover(MAP.x + (i + 0.5) / MAP.dots, MAP.z + (j + 0.5) / MAP.dots), at = (j * w + i) * 4;
    data[at] = c.dirt * 255; data[at + 1] = c.soil * 255; data[at + 2] = c.stone * 255; data[at + 3] = c.sand * 255;
  }
  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** The colour of the meadow at a place, shared by the ground and every blade on it. */
export const MEADOW = /* glsl */`
vec3 meadow(vec2 p) {
  float s = springAt(p), wash = texture2D(uPaint, p * .031).r, fine = texture2D(uPaint, p * .13 + .3).g;
  vec3 dry = mix(vec3(.40, .33, .135), vec3(.50, .44, .20), fine);
  vec3 young = mix(vec3(.17, .285, .05), vec3(.36, .41, .08), smoothstep(.3, .75, wash));
  vec3 deep = mix(vec3(.085, .21, .045), vec3(.21, .34, .06), smoothstep(.25, .8, wash * .7 + fine * .3));
  vec3 c = mix(dry, young, smoothstep(.08, .5, s + (fine - .5) * .3));
  return mix(c, deep, smoothstep(.5, 1., s) * .62);
}`;

export function createLand(tiles: { meadow: THREE.Texture; dirt: THREE.Texture; stone: THREE.Texture }) {
  const group = new THREE.Group();
  const west = -30, north = -26, wide = 98, tall = 64, step = shape.coarse ? 0.52 : 0.36;
  const cols = Math.round(wide / step), rows = Math.round(tall / step);
  const geometry = new THREE.PlaneGeometry(wide, tall, cols, rows).rotateX(-Math.PI / 2).translate(west + wide / 2, 0, north + tall / 2);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) position.setY(i, height(position.getX(i), position.getZ(i)));
  geometry.computeVertexNormals();
  const uniforms = {
    tMeadow: { value: tiles.meadow }, tDirt: { value: tiles.dirt }, tStone: { value: tiles.stone }, tCover: { value: coverTexture() },
    uMap: { value: new THREE.Vector4(MAP.x, MAP.z, 1 / MAP.wide, 1 / MAP.tall) },
  };
  const material = paint(new THREE.MeshLambertMaterial(), {
    key: 'land', uniforms,
    vertexHead: 'varying vec3 vUp;', placed: 'vUp = normal;',
    head: `varying vec3 vUp; uniform sampler2D tMeadow, tDirt, tStone, tCover; uniform vec4 uMap; ${MEADOW} float wetness, snowy;`,
    colour: /* glsl */`
      vec2 p = vWorld.xz;
      vec2 torn = p + (vec2(texture2D(uPaint, p * .19).g, texture2D(uPaint, p * .19 + .5).g) - .5) * .5;
      vec4 land = texture2D(tCover, (torn - uMap.xy) * uMap.zw);
      float up = normalize(vUp).y;
      vec3 brush = texture2D(tMeadow, p * .17).rgb * .55 + texture2D(tMeadow, p.yx * .061 + .37).rgb * .45;
      vec3 c = meadow(p) * (.45 + 1.15 * dot(brush, vec3(.3, .55, .15))) * .84;
      vec3 stone = texture2D(tStone, vec2(p.x + p.y * .3, vWorld.y * 1.2 + p.y * .7) * .16).rgb;
      vec3 rock = mix(vec3(.21, .225, .26), vec3(.47, .42, .35), smoothstep(.35, .7, texture2D(uPaint, vec2(p.x * .11, vWorld.y * .22 + p.y * .07)).r)) * (.55 + stone.r);
      vec3 dirt = texture2D(tDirt, p * .23).rgb;
      vec3 road = mix(dirt, vec3(.52, .35, .19), .45) * (.8 + .35 * texture2D(uPaint, p * .4).g);
      vec3 bed = mix(dirt, vec3(dot(dirt, vec3(.33))), .4) * vec3(.62, .48, .38) * (.8 + .3 * sin(p.y * 18.85 + texture2D(uPaint, p * .2).r * 3.));
      vec3 beach = mix(vec3(.60, .49, .30), vec3(.72, .62, .42), texture2D(uPaint, p * .5).g);
      c = mix(c, beach, smoothstep(.35, .75, land.a));
      c = mix(c, rock * 1.15, smoothstep(.4, .7, land.b));
      c = mix(c, road, smoothstep(.3, .72, land.r));
      c = mix(c, bed, smoothstep(.35, .6, land.g));
      c = mix(c, rock, smoothstep(.84, .68, up + (texture2D(uPaint, p * .3).g - .5) * .16));
      // The bed of the pond darkens as it drops away.
      c *= mix(vec3(1.), vec3(.34, .5, .5), smoothstep(${WATER.toFixed(2)}, -1.1, vWorld.y) * smoothstep(.2, .5, land.a + step(vWorld.y, -.3)));
      wetness = uWet * (1. - .5 * land.b);
      c *= 1. - .34 * wetness;
      snowy = snowAt(p, up) * (1. - smoothstep(.3, .7, land.r) * .85) * (1. - land.g * .7) * step(${WATER.toFixed(2)}, vWorld.y);
      c = mix(c, vec3(.66, .73, .86), snowy);
      diffuseColor.rgb = c;`,
    light: /* glsl */`
      vec3 eye = normalize(cameraPosition - vWorld), upish = normalize(vUp + vec3(0., 1., 0.));
      outgoingLight += snowy * uSunColour * pow(max(dot(reflect(-uSun, upish), eye), 0.), 12.) * .16 * step(.985, texture2D(uPaint, vWorld.xz * 1.7).a + .012);
      float sheen = wetness * smoothstep(.45, .7, texture2D(uPaint, vWorld.xz * .35).r + texture2D(uPaint, vWorld.xz * 1.1).g * .3);
      outgoingLight = mix(outgoingLight, skyAt(reflect(-eye, vec3(0., 1., 0.))), sheen * .4 * pow(1. - max(eye.y, 0.), 2.));
      outgoingLight += stirred(vWorld.xz) * .6;`,
  });
  const land = new THREE.Mesh(geometry, material);
  land.receiveShadow = true;
  land.castShadow = false;
  group.add(land, createPeaks());
  return { group, land };
}

/** Far mountains all the way round, tallest to the north. */
function createPeaks() {
  const around = 380, out = 58, position: number[] = [], index: number[] = [];
  for (let r = 0; r <= out; r++) for (let a = 0; a <= around; a++) {
    const turn = (a / around) * Math.PI * 2, far = 28 + (r / out) ** 1.25 * 168;
    const x = 17 + Math.sin(turn) * far, z = 4 - Math.cos(turn) * far;
    const north = 0.42 + 0.58 * smooth(-0.35, 0.8, Math.cos(turn)), reach = smooth(0.2, 0.68, r / out) * smooth(1.08, 0.84, r / out);
    const crest = ridged(x * 0.017 + 7, z * 0.017, 6, 3);
    position.push(x, -8 + smooth(0.02, 0.26, r / out) * 9 + reach * north * (2 + crest * 20) + (bumps(x * 0.2, z * 0.2, 4) - 0.5) * 2 * reach, z);
  }
  for (let r = 0; r < out; r++) for (let a = 0; a < around; a++) {
    const i = r * (around + 1) + a, j = i + around + 1;
    index.push(i, i + 1, j, i + 1, j + 1, j);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const material = paint(new THREE.MeshLambertMaterial(), {
    key: 'peaks', vertexHead: 'varying vec3 vUp;', placed: 'vUp = normal;', head: 'varying vec3 vUp;',
    colour: /* glsl */`
      float up = abs(normalize(vUp).y), n = texture2D(uPaint, vWorld.xz * .011).r, m = texture2D(uPaint, vec2(vWorld.x + vWorld.z, vWorld.y * 1.6) * .021).b;
      vec3 rock = mix(vec3(.16, .18, .24), vec3(.36, .34, .36), m);
      vec3 woods = mix(vec3(.035, .075, .055), vec3(.09, .16, .06), n) ;
      vec3 c = mix(woods, rock, smoothstep(4., 9., vWorld.y + (n - .5) * 7.));
      float line = mix(.5, 10., smoothstep(0., 1., uNext)) + (m - .5) * 6.;
      c = mix(c, vec3(.80, .85, .95), smoothstep(line, line + 5., vWorld.y) * smoothstep(.38, .62, up + (n - .5) * .3));
      diffuseColor.rgb = c;`,
  });
  const peaks = new THREE.Mesh(geometry, material);
  peaks.frustumCulled = false;
  return peaks;
}
