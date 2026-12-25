// The pond, the brook and the falls.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { WATER, ground, height } from './land';
import { smooth } from './noise';
import { COMMON, SHOWN, U } from './shared';

const RINGS = 10;
/** The light build carries fewer rings and takes rain's from the picture of noise alone, as this runs three times for every dot of water. */
const surface = (plain: boolean) => /* glsl */`
  ${COMMON}
  uniform vec3 uRings[${plain ? 4 : RINGS}];
  uniform sampler2D tDiffuse; uniform float uMirror; uniform vec3 color;
  varying vec3 vWorld; varying float vDeep; varying vec4 vUv; varying float vRun;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5); }
  float swell(vec2 p) {
    float t = uTime * .02;
    float h = texture2D(uPaint, p * .09 + vec2(t, t * .6)).g * .6 + texture2D(uPaint, p * .21 - vec2(t * 1.3, -t)).g * .4;
    for (int i = 0; i < ${plain ? 4 : RINGS}; i++) {
      float age = uTime - uRings[i].z, d = distance(p, uRings[i].xy);
      if (age < 3.) h += sin((d - age * .95) * 17.) * exp(-abs(d - age * .95) * 6.) * exp(-age * 1.5) * .22;
    }
    if (uWet > .02) for (int k = 0; k < ${plain ? 1 : 2}; k++) {
      vec2 q = p * (2.6 + float(k)) + float(k) * 7.; vec2 id = floor(q); float r = hash(id + float(k)), age = fract(uTime * .9 + r);
      float d = length(fract(q) - .5 - (vec2(hash(id + 4.), hash(id + 8.)) - .5) * .5);
      h += uWet * sin((d - age * .42) * 46.) * smoothstep(.1, 0., abs(d - age * .42)) * (1. - age) * .11;
    }
    return h;
  }`;

export function createWater(mirror: boolean, plain: boolean) {
  const RING = plain ? 4 : RINGS, group = new THREE.Group(), rings = Array.from({ length: RING }, () => new THREE.Vector3(0, 0, -99));
  const position: number[] = [], deep: number[] = [], run: number[] = [], index: number[] = [];
  const POND = ground.pond, cols = 72, rows = 44, x0 = POND.x - 6.4, z0 = POND.y - 4, w = 12.8, d = 8;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const x = x0 + (i / cols) * w, z = z0 + (j / rows) * d;
    position.push(x, WATER, z); deep.push(WATER - height(x, z)); run.push(0);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * (cols + 1) + i, b = a + cols + 1;
    if (Math.max(deep[a], deep[a + 1], deep[b], deep[b + 1]) > -0.06) index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  // The brook is a ribbon laid along its bed, steepening into the falls.
  const course = new THREE.CatmullRomCurve3([[ground.brook[0][0] + 0.8, ground.brook[0][1] - 0.8], ...ground.brook].map(([x, z]) => new THREE.Vector3(x, 0, z))), long = 60, across = 6, side = new THREE.Vector3(), here = new THREE.Vector3();
  const start = position.length / 3;
  let level = WATER;
  const levels: number[] = [];
  for (let i = long; i >= 0; i--) { course.getPointAt(i / long, here); level = Math.max(level, Math.min(height(here.x, here.z) + 0.17, level + 0.5)); if (i > long * 0.82) level = WATER + 0.004; levels[i] = level; }
  for (let i = 0; i <= long; i++) {
    course.getPointAt(i / long, here); course.getTangentAt(i / long, side); side.set(-side.z, 0, side.x).normalize();
    for (let k = 0; k <= across; k++) {
      const s = (k / across - 0.5) * 2, x = here.x + side.x * s * 0.62, z = here.z + side.z * s * 0.62;
      const drop = Math.max(0, (levels[Math.max(0, i - 1)] - levels[i]) * long / 14);
      position.push(x, levels[i], z); deep.push(0.16 * (1 - s * s) + 0.015); run.push(0.25 + Math.min(1, drop * 1.6));
      if (i && k) { const a = start + i * (across + 1) + k; index.push(a - across - 2, a - 1, a - across - 1, a - across - 1, a - 1, a); }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('aDeep', new THREE.Float32BufferAttribute(deep, 1));
  geometry.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 1));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => +(i % 3 === 1)), 3));
  geometry.setIndex(index);
  const shader = {
    name: 'pond',
    uniforms: { ...U, uRings: { value: rings }, tDiffuse: { value: null }, textureMatrix: { value: null }, color: { value: null }, uMirror: { value: +mirror } },
    vertexShader: `attribute float aDeep; attribute float aRun; uniform mat4 textureMatrix; varying vec3 vWorld; varying float vDeep; varying vec4 vUv; varying float vRun;
      void main() { vWorld = position; vDeep = aDeep; vRun = aRun; vUv = textureMatrix * vec4(position.x, ${WATER.toFixed(2)}, position.z, 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */`
      ${surface(plain)}
      void main() {
        vec2 p = vWorld.xz + vec2(uTime * .55, -uTime * .3) * vRun; float e = .07;
        float h = swell(p); vec3 n = normalize(vec3(h - swell(p + vec2(e, 0.)), e * (2.4 - vRun), h - swell(p + vec2(0., e))));
        vec3 eye = normalize(cameraPosition - vWorld); float facing = max(dot(n, eye), 0.);
        float fresnel = .03 + .97 * pow(1. - facing, 4.2);
        vec3 bounce = reflect(-eye, n); bounce.y = abs(bounce.y);
        vec3 sky = skyAt(bounce);
        if (uMirror > .5 && vRun < .1) { vec2 uv = vUv.xy / vUv.w + n.xz * vec2(.09, .16); vec4 seen = texture2D(tDiffuse, uv); sky = mix(sky, seen.rgb, .88); }
        float light = dot(uZenith + uHorizon, vec3(.18)) + dot(uSunColour, vec3(.2)) * max(uSun.y, .12);
        vec3 shallow = vec3(.20, .50, .46), deepest = vec3(.018, .10, .16);
        float clear = exp(-max(vDeep, 0.) * 2.7);
        vec3 body = mix(deepest, shallow, clear) * light;
        // Sunlight nets over the sand in the shallows.
        float net = pow(1. - abs(texture2D(uPaint, vWorld.xz * .31 + uTime * .013).g - texture2D(uPaint, vWorld.xz * .27 - uTime * .011).g) * 2., 9.);
        body += uSunColour * net * clear * .10 * max(uSun.y, 0.);
        vec3 c = mix(body, sky, clamp(fresnel, 0., 1.));
        vec3 half1 = normalize(eye + uSun); float glint = pow(max(dot(normalize(vec3(n.x * 1.7, n.y, n.z * 1.7)), half1), 0.), 380.);
        c += uSunColour * glint * 2.6;
        float lap = texture2D(uPaint, vWorld.xz * .42 + vec2(uTime * .012, 0.)).g, edge = vDeep + (lap - .5) * .11 + sin(uTime * .8 + vWorld.x * 1.3) * .012;
        float foam = smoothstep(.075, .03, edge) * smoothstep(-.03, .0, edge) * .75;
        float rush = smoothstep(.62 - vRun * .45, .8 - vRun * .3, texture2D(uPaint, vec2(vWorld.x * .5 + vWorld.z * .4, vWorld.y * .55 + uTime * .55) * .8).b) * smoothstep(.15, .6, vRun);
        foam = max(foam, rush * .92);
        c = mix(c, vec3(.92, .97, 1.) * (light * 1.15 + .08), foam);
        float alpha = clamp(max(max(smoothstep(-.02, .16, vDeep) * mix(.5, .985, 1. - clear), fresnel), foam), 0., 1.) * smoothstep(-.035, .015, vDeep + .02);
        gl_FragColor = vec4(haze(c, vWorld, cameraPosition), alpha);
        ${SHOWN}
      }`,
  };
  // The mirror renders the valley again, small and upside down; without it the pond shows only sky.
  let mesh: THREE.Mesh, every = 1, count = 0;
  if (mirror) {
    // The reflector takes its plane from its own place and turn, so the flat pond is stood on edge and laid back down at the water's height.
    const flat = geometry.clone().translate(0, -WATER, 0).rotateX(Math.PI / 2);
    shader.vertexShader = shader.vertexShader.replace('vWorld = position;', 'vec3 w = (modelMatrix * vec4(position, 1.)).xyz; vWorld = w;').replace('vec4(position.x,', 'vec4(position.x, position.y, 0., 1.); vUv = textureMatrix * vec4(position.x,').replace(`${WATER.toFixed(2)}, position.z, 1.)`, 'position.y, 0., 1.)');
    const reflector = new Reflector(flat, { textureWidth: 640, textureHeight: 360, clipBias: 0.02, shader: shader as never, multisample: 0 });
    reflector.rotateX(-Math.PI / 2);
    reflector.position.y = WATER;
    const look = reflector.onBeforeRender;
    reflector.onBeforeRender = (...all) => { if (every && count++ % every === 0) look.apply(reflector, all); };
    Object.assign((reflector.material as THREE.ShaderMaterial).uniforms, U, { uRings: { value: rings }, uMirror: { value: 1 } });
    mesh = reflector;
  } else {
    mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ ...shader, uniforms: { ...shader.uniforms, textureMatrix: { value: new THREE.Matrix4() } } }));
  }
  (mesh.material as THREE.ShaderMaterial).transparent = true;
  (mesh.material as THREE.ShaderMaterial).depthWrite = false;
  mesh.renderOrder = 2;
  mesh.layers.set(2);
  group.add(mesh);
  let next = 0;
  const ripple = (x: number, z: number) => rings[next++ % RING].set(x, z, U.uTime.value);
  /** Refresh the reflection every nth frame; 0 leaves the pond with only sky. */
  const reflect = (n: number) => { if (n === every) return; every = n; const { uMirror } = (mesh.material as THREE.ShaderMaterial).uniforms; uMirror.value = +(mirror && n > 0); };
  return { group, ripple, reflect, falls: new THREE.Vector3(...ground.falls), shore: (x: number, z: number) => smooth(0, 0.4, WATER - height(x, z)) };
}
