// The sky, the sun and the moon, and the colour of every hour.
import * as THREE from 'three';
import { clamp, smooth } from './noise';
import { COMMON, SHOWN, U } from './shared';

interface Hour { at: number; zenith: string; horizon: string; glow: string; sun: string; bright: number; above: string; below: string; fill: number; air: number; mist: number; lift: number }
/** The day, from midnight to midnight. bright: sun or moon. fill: light from the sky itself. lift: exposure. */
const HOURS: Hour[] = [
  { at: 0, zenith: '#0b1440', horizon: '#2b3f7c', glow: '#5870b8', sun: '#a9c2ff', bright: 1.5, above: '#5c78c8', below: '#2a3158', fill: 1.0, air: 0.0085, mist: 0.25, lift: 1.2 },
  { at: 4.2, zenith: '#101a4a', horizon: '#3b4a86', glow: '#6d7cc0', sun: '#a9c2ff', bright: 1.2, above: '#6079c4', below: '#2e3358', fill: 1.05, air: 0.0095, mist: 0.45, lift: 1.2 },
  { at: 5.4, zenith: '#33468c', horizon: '#d98f86', glow: '#ff9a62', sun: '#ffb27a', bright: 0.15, above: '#8c93cc', below: '#5b4552', fill: 1.25, air: 0.0098, mist: 0.75, lift: 1.12 },
  { at: 6.3, zenith: '#5b82c4', horizon: '#ffd0a0', glow: '#ffad5e', sun: '#ffb56b', bright: 2.9, above: '#a9bbe4', below: '#86694f', fill: 1.32, air: 0.0095, mist: 0.6, lift: 1.05 },
  { at: 8.5, zenith: '#4a86d6', horizon: '#c6dcee', glow: '#ffdfa8', sun: '#ffe2b4', bright: 3.3, above: '#a9c6ea', below: '#7f7a55', fill: 1.15, air: 0.0095, mist: 0.2, lift: 1 },
  { at: 12, zenith: '#3a7bd2', horizon: '#b9d8f0', glow: '#fff0cf', sun: '#fff3dc', bright: 3.5, above: '#a8cbf0', below: '#85825a', fill: 1.2, air: 0.0078, mist: 0, lift: 0.98 },
  { at: 15.5, zenith: '#417bcb', horizon: '#cddbe2', glow: '#ffe0a0', sun: '#ffe6b8', bright: 3.4, above: '#a9c3e4', below: '#887a52', fill: 1.12, air: 0.0085, mist: 0, lift: 1 },
  { at: 17.8, zenith: '#5876bb', horizon: '#ffc98a', glow: '#ff9e45', sun: '#ffb054', bright: 3.3, above: '#a9a9d2', below: '#8a6547', fill: 1.08, air: 0.0085, mist: 0.12, lift: 1.04 },
  { at: 19.2, zenith: '#4b4f98', horizon: '#ff9f7c', glow: '#ff6f45', sun: '#ff8748', bright: 2.1, above: '#a598d4', below: '#7a5660', fill: 1.42, air: 0.0095, mist: 0.28, lift: 1.1 },
  { at: 20.2, zenith: '#2a3277', horizon: '#a86f9c', glow: '#d2738c', sun: '#c98bb0', bright: 0.12, above: '#8487cc', below: '#4a4268', fill: 1.32, air: 0.0108, mist: 0.36, lift: 1.18 },
  { at: 21.6, zenith: '#101a4c', horizon: '#38498a', glow: '#6577bd', sun: '#a9c2ff', bright: 1.25, above: '#5f7ac8', below: '#2c335c', fill: 1.05, air: 0.009, mist: 0.28, lift: 1.2 },
  { at: 24, zenith: '#0b1440', horizon: '#2b3f7c', glow: '#5870b8', sun: '#a9c2ff', bright: 1.5, above: '#5c78c8', below: '#2a3158', fill: 1.0, air: 0.0085, mist: 0.25, lift: 1.2 },
];
const tint = Object.fromEntries((['zenith', 'horizon', 'glow', 'sun', 'above', 'below'] as const).map(key => [key, HOURS.map(hour => new THREE.Color(hour[key]))])) as Record<'zenith' | 'horizon' | 'glow' | 'sun' | 'above' | 'below', THREE.Color[]>;

const RISE = 5.7, SET = 19.9;
/** The sun comes up behind the hills to the right, stands over the farm at noon, and goes down behind the hills to the left. */
function sunAt(hour: number, out: THREE.Vector3) {
  const t = (hour - RISE) / (SET - RISE), lift = Math.sin(Math.PI * t);
  return out.set(Math.cos(Math.PI * t) * 0.95, Math.max(0, lift) * 0.8 + 0.24, -0.62 + Math.max(0, lift) * 1.12).normalize();
}
/** The moon keeps low over the den, so it is there to be seen. */
function moonAt(hour: number, out: THREE.Vector3) {
  const t = (((hour - 19.6) + 24) % 24) / 11;
  return out.set(-Math.cos(Math.PI * t) * 0.62 + 0.04, 0.115 + 0.075 * Math.sin(Math.PI * clamp(t)), -0.9).normalize();
}

export function createSky(shadows: number) {
  const group = new THREE.Group();
  const extra = { uMoon: { value: new THREE.Vector3(0, 0.3, -1) }, uCloud: { value: 0.45 }, uTurn: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms: { ...U, ...extra }, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vRay; void main() { vRay = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      ${COMMON}
      varying vec3 vRay; uniform vec3 uMoon; uniform float uCloud, uTurn;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5); }
      float cloud(vec2 p) { return texture2D(uPaint, p).r * .6 + texture2D(uPaint, p * 2.7 + .2).r * .28 + texture2D(uPaint, p * 7.1).g * .12; }
      void main() {
        vec3 d = normalize(vRay), c = skyAt(d);
        float s = max(dot(d, uSun), 0.), day = 1. - uNight;
        c += uSunColour * smoothstep(.9994, .9998, s) * 2.2 * day;
        if (uNight > .01) {
          // Stars turn slowly about the north.
          float a = uTurn; vec3 q = vec3(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a), d.z);
          vec2 cell = vec2(atan(q.x, -q.z), asin(clamp(q.y, -1., 1.))) * 46.;
          vec2 id = floor(cell); float r = hash(id);
          vec2 off = fract(cell) - .5 - (vec2(hash(id + 3.), hash(id + 9.)) - .5) * .7;
          float star = smoothstep(.1 * r, .0, length(off)) * step(.72, r) * (.6 + .4 * sin(uTime * (1. + r * 3.) + r * 40.));
          float river = smoothstep(.5, .85, texture2D(uPaint, q.xy * .5 + .2).r) * exp(-pow(abs(q.x * .6 + q.y - .55) * 4., 2.));
          c += uNight * smoothstep(-.02, .12, d.y) * (star * vec3(1.6, 1.7, 2.1) * (.5 + r) + river * vec3(.13, .15, .3));
          float m = dot(d, uMoon), disc = smoothstep(.99845, .9986, m);
          float sea = texture2D(uPaint, (d.xy - uMoon.xy) * 5.).r;
          c = mix(c, vec3(2.3, 2.25, 2.0) * (.72 + .4 * sea), disc * uNight);
          c += uNight * vec3(.42, .52, .85) * (pow(max(m, 0.), 220.) * .8 + pow(max(m, 0.), 18.) * .22);
          // A long prism streak at night wakes the northern lights.
          float fold = texture2D(uPaint, vec2(d.x * .55 + uTime * .008, .3)).r, band = d.y - .10 - fold * .22;
          float curtain = smoothstep(0., .03, band) * exp(-band * 7.) * (.5 + texture2D(uPaint, vec2(d.x * 3. + fold + uTime * .02, .7)).g);
          c += uNight * smoothstep(.7, 1., uStreak) * curtain * mix(vec3(.15, 1.1, .7), vec3(.9, .35, 1.1), smoothstep(0., .25, band));
        }
        float high = max(d.y, 0.);
        vec2 p = d.xz / (high + .16) * .06 + vec2(uTime * .0011, 0.);
        float n = cloud(p), body = smoothstep(1. - uCloud, 1.12 - uCloud * .6, n) * smoothstep(.0, .09, high);
        float rim = clamp((n - cloud(p + uSun.xz * .012)) * 5. + .55, 0., 1.);
        vec3 lit = mix(uHorizon * .72 + uZenith * .15, uHorizon * .55 + uSunColour * .25 + uGlow * (.2 + pow(s, 4.) * .9), rim);
        c = mix(c, lit, body * .86);
        gl_FragColor = vec4(c, 1.);
        ${SHOWN}
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), material);
  dome.frustumCulled = false;
  dome.renderOrder = -10;

  const sun = new THREE.DirectionalLight('#fff', 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadows, shadows);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 2.2;
  const box = sun.shadow.camera;
  box.left = -19; box.right = 19; box.top = 17; box.bottom = -17; box.near = 1; box.far = 90;
  const fill = new THREE.HemisphereLight('#fff', '#888', 1);
  group.add(dome, sun, sun.target, fill);

  const light = new THREE.Vector3(), moon = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), centre = new THREE.Vector3(), grey = new THREE.Color();
  const state = { lift: 1, night: 0 };
  /** hour: 0 to 24. rain: 0 to 1. focus: where shadows matter. days: whole days so far, so the stars keep turning. */
  function update(hour: number, rain: number, focus: THREE.Vector3, days: number) {
    let i = HOURS.findIndex(h => h.at > hour);
    if (i < 1) i = HOURS.length - 1;
    const a = HOURS[i - 1], b = HOURS[i], t = smooth(0, 1, (hour - a.at) / (b.at - a.at));
    const blend = (key: keyof typeof tint, out: THREE.Color) => out.copy(tint[key][i - 1]).lerp(tint[key][i], t);
    const number = (key: 'bright' | 'fill' | 'air' | 'mist' | 'lift') => a[key] + (b[key] - a[key]) * t;
    const night = hour < 12 ? smooth(5.5, 4.4, hour) : smooth(20.1, 21.4, hour);
    const dull = (c: THREE.Color, n: number) => { const l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15; c.lerp(grey.setRGB(l * 0.92, l * 0.98, l * 1.06), n); };
    blend('zenith', U.uZenith.value); blend('horizon', U.uHorizon.value); blend('glow', U.uGlow.value); blend('sun', U.uSunColour.value);
    dull(U.uZenith.value, rain * 0.8); dull(U.uHorizon.value, rain * 0.75);
    U.uHorizon.value.multiplyScalar(1 - rain * 0.32); U.uGlow.value.multiplyScalar((1 - rain * 0.85) * (1 - night * 0.6));
    U.uSunColour.value.multiplyScalar(number('bright') * (1 - rain * 0.72));
    sun.color.copy(U.uSunColour.value); sun.intensity = 1.18;
    fill.color.copy(blend('above', fill.color)); fill.groundColor.copy(blend('below', fill.groundColor));
    fill.intensity = number('fill') * (1.75 - night * 0.45) * (1 + rain * 0.18);
    U.uAir.value = number('air') * 0.78 * (1 + rain * 0.7);
    U.uMist.value = number('mist') * 0.6 + rain * 0.25;
    U.uNight.value = night;
    extra.uCloud.value = 0.42 + rain * 0.5;
    extra.uTurn.value = (days + hour / 24) * 1.9;
    moonAt(hour, moon);
    extra.uMoon.value.copy(moon);
    if (hour > 20.25 || hour < 5.3) light.copy(moon).setY(moon.y + 0.42).normalize(); else sunAt(hour, light);
    U.uSun.value.copy(light);
    // Shadows follow the farmer in whole steps of the shadow map, so their edges don't crawl.
    right.set(0, 1, 0).cross(light).normalize(); up.copy(light).cross(right);
    const dot = 38 / shadows, snap = (n: number) => Math.round(n / dot) * dot;
    centre.copy(right).multiplyScalar(snap(focus.dot(right))).addScaledVector(up, snap(focus.dot(up))).addScaledVector(light, focus.dot(light));
    sun.target.position.copy(centre);
    sun.position.copy(centre).addScaledVector(light, 42);
    state.lift = number('lift'); state.night = night;
  }
  return { group, update, sun, fill, state };
}
