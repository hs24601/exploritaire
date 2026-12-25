// Everything small that flies: soil, water, chips, petals, sparks, smoke, fireflies, rain, and the ribbon a prism streak trails.
import * as THREE from 'three';
import { height } from './land';
import { stream } from './noise';
import { COMMON, SHOWN, U } from './shared';

export type Bit = 'dust' | 'drop' | 'chip' | 'petal' | 'spark' | 'smoke';
const KIND: Record<Bit, number> = { dust: 0, drop: 1, chip: 2, petal: 3, spark: 4, smoke: 5 };
export interface Burst { n: number; colours: string[]; size?: [number, number]; speed?: number; up?: number; spread?: number; life?: [number, number]; fall?: number; toward?: THREE.Vector3; delay?: number; glow?: number; /** Flies out evenly in every direction, like a firework. */ round?: boolean }
const MAX = 1500;

export function createSparks() {
  /** sky: petals, fireflies and rain, which only belong under the open sky. */
  const group = new THREE.Group(), sky = new THREE.Group(), geometry = new THREE.BufferGeometry(); group.add(sky);
  const position = new Float32Array(MAX * 3), colour = new Float32Array(MAX * 3), look = new Float32Array(MAX * 4);
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aColour', new THREE.BufferAttribute(colour, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aLook', new THREE.BufferAttribute(look, 4).setUsage(THREE.DynamicDrawUsage));
  const scale = { value: 800 };
  const material = new THREE.ShaderMaterial({
    uniforms: { ...U, uScale: scale }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 aColour; attribute vec4 aLook; uniform float uScale; varying vec3 vC; varying vec4 vL; varying vec3 vW;
      void main() { vC = aColour; vL = aLook; vW = position; vec4 v = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = aLook.x * uScale / -v.z; }`,
    fragmentShader: /* glsl */`
      ${COMMON}
      varying vec3 vC; varying vec4 vL; varying vec3 vW;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.; float a = vL.w * 6.283, kind = vL.y, fade = vL.z; p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p; float d = length(p), alpha = 0.; vec3 c = vC;
        vec3 day = (uZenith + uHorizon) * .28 + uSunColour * .30;
        if (kind < .5) { alpha = smoothstep(1., .1, d) * .6; c *= day; }
        else if (kind < 1.5) { alpha = smoothstep(1., .75, length(p * vec2(1.5, 1.) + vec2(0., .1))) * .85; c = c * day + uSunColour * .25 * smoothstep(.4, .1, length(p - vec2(-.2, .3))); }
        else if (kind < 2.5) { alpha = step(max(abs(p.x) * .9 + abs(p.y) * .55, abs(p.y)), .72); c *= day * (1.1 - .5 * p.y); }
        else if (kind < 3.5) { alpha = smoothstep(1., .82, length(p * vec2(1.7, 1.)) + max(0., p.y) * .25); c *= day * (.85 + .3 * p.x) * 1.15; }
        else if (kind < 4.5) { float s = exp(-d * d * 20.) + .16 * exp(-d * d * 4.) + .45 * exp(-abs(p.x) * 18.) * exp(-abs(p.y) * 3.) + .45 * exp(-abs(p.y) * 18.) * exp(-abs(p.x) * 3.); s *= smoothstep(1., .6, d); gl_FragColor = vec4(c * 1.9, 1.); ${SHOWN} gl_FragColor = vec4(gl_FragColor.rgb * s * fade, 0.); return; }
        else { float n = texture2D(uPaint, p * .12 + vL.w).r; alpha = smoothstep(1., .0, d + (n - .5) * .7) * .34; c *= day; }
        alpha *= fade; if (alpha < .01) discard;
        c = haze(c, vW, cameraPosition);
        gl_FragColor = vec4(c, alpha); ${SHOWN} gl_FragColor.rgb *= alpha;
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false; points.renderOrder = 6; points.layers.set(1);
  group.add(points);
  interface One { on: boolean; age: number; life: number; vx: number; vy: number; vz: number; fall: number; size: number; spin: number; kind: number; floor: number; to: THREE.Vector3 | null; ox: number; oy: number; oz: number }
  const all: One[] = Array.from({ length: MAX }, () => ({ on: false, age: 0, life: 1, vx: 0, vy: 0, vz: 0, fall: 0, size: 0, spin: 0, kind: 0, floor: 0, to: null, ox: 0, oy: 0, oz: 0 }));
  let cursor = 0;
  const c = new THREE.Color(), rand = (a: number, b: number) => a + (b - a) * Math.random();
  function burst(kind: Bit, x: number, y: number, z: number, b: Burst) {
    for (let i = 0; i < b.n; i++) {
      const k = cursor++ % MAX, o = all[k], a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (b.spread ?? 0.1), v = (b.speed ?? 1) * rand(0.45, 1);
      Object.assign(o, { on: true, age: -(b.delay ?? 0) - Math.random() * 0.05, life: rand(...(b.life ?? [0.5, 0.9])), kind: KIND[kind], size: rand(...(b.size ?? [0.05, 0.1])), spin: rand(-2, 2), fall: b.fall ?? 7, to: b.toward ?? null, floor: height(x, z) + 0.02 });
      o.vx = Math.cos(a) * v; o.vz = Math.sin(a) * v; o.vy = (b.up ?? 1.6) * rand(0.6, 1.15);
      if (b.round) { const h = rand(-1, 1), flat = Math.sqrt(1 - h * h), s = (b.speed ?? 1) * rand(0.86, 1); o.vx = Math.cos(a) * flat * s; o.vz = Math.sin(a) * flat * s; o.vy = h * s; }
      position[k * 3] = o.ox = x + Math.cos(a) * r; position[k * 3 + 1] = o.oy = y; position[k * 3 + 2] = o.oz = z + Math.sin(a) * r;
      c.set(b.colours[Math.floor(Math.random() * b.colours.length)]).multiplyScalar(b.glow ?? 1).toArray(colour, k * 3);
      look[k * 4 + 1] = o.kind; look[k * 4 + 3] = Math.random();
    }
    geometry.attributes.aColour.needsUpdate = true;
  }
  function update(dt: number) {
    let busy = false;
    for (let k = 0; k < MAX; k++) {
      const o = all[k];
      if (!o.on) { look[k * 4] = 0; continue; }
      busy = true;
      o.age += dt;
      const t = o.age / o.life, i = k * 3;
      if (t < 0) { look[k * 4] = 0; continue; }
      if (t >= 1) { o.on = false; look[k * 4] = 0; continue; }
      if (o.to) {
        // Carried in an arc to where it is going.
        const e = t * t * (3 - 2 * t), lift = Math.sin(Math.PI * t) * 0.9;
        position[i] = o.ox + (o.to.x - o.ox) * e + o.vx * 0.18 * Math.sin(Math.PI * t); position[i + 1] = o.oy + (o.to.y - o.oy) * e + lift; position[i + 2] = o.oz + (o.to.z - o.oz) * e + o.vz * 0.18 * Math.sin(Math.PI * t);
      } else {
        const light = o.kind === 3 || o.kind === 5;
        o.vy -= o.fall * dt * (light ? 0.16 : 1);
        if (light) { const drag = 1 - dt * 1.8; o.vx = o.vx * drag + dt * 0.6 * U.uWind.value; o.vz *= drag; if (o.kind === 3) o.vy = Math.max(o.vy, -0.55); }
        position[i] += o.vx * dt; position[i + 1] += o.vy * dt; position[i + 2] += o.vz * dt;
        if (position[i + 1] < o.floor && o.kind !== 5) { position[i + 1] = o.floor; o.vx *= 0.4; o.vz *= 0.4; o.vy = o.kind === 2 ? Math.abs(o.vy) * 0.25 : 0; if (o.kind === 1) o.on = false; }
      }
      look[k * 4] = o.size * (o.kind === 5 ? 1 + t * 2.4 : o.kind === 4 ? 1.1 - t * 0.5 : 1);
      look[k * 4 + 2] = o.kind === 5 ? Math.sin(Math.PI * Math.sqrt(t)) : Math.min(1, (1 - t) * 2.6);
      look[k * 4 + 3] += o.spin * dt * 0.35;
    }
    points.visible = busy;
    if (!busy) return;
    geometry.attributes.position.needsUpdate = geometry.attributes.aLook.needsUpdate = true;
  }

  /* Petals and pollen by day, fireflies by night. They fill the air round the camera and wrap as it moves. */
  const n = 520, seeds = new Float32Array(n * 4), r = stream(99);
  for (let i = 0; i < n * 4; i++) seeds[i] = r.next();
  const air = new THREE.BufferGeometry();
  air.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); air.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  const drifting = new THREE.Points(air, new THREE.ShaderMaterial({
    uniforms: { ...U, uScale: scale, uRain: U.uWet }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      ${COMMON}
      attribute vec4 aSeed; uniform float uScale; varying float vKind; varying float vA; varying float vTurn; varying vec3 vC;
      void main() {
        vec3 box = vec3(30., 6.5, 26.); float petal = step(aSeed.w, .55); vKind = petal;
        vec3 q = aSeed.xyz * box; float t = uTime;
        q += petal > .5 ? vec3(t * (.55 + aSeed.w) * uWind, -t * (.32 + aSeed.x * .25), t * .22) : vec3(sin(t * .35 + aSeed.y * 40.) * 1.2, sin(t * .5 + aSeed.x * 50.) * .5, cos(t * .3 + aSeed.z * 45.) * 1.1);
        vec3 low = vec3(uFocus.x, 3., uFocus.z - 3.) - box * .5; q = low + mod(q - low, box);
        q.x += sin(t * 1.7 + aSeed.y * 30.) * .25 * petal;
        float s = springAt(q.xz), size;
        if (petal > .5) { vA = smoothstep(.3 + aSeed.x * .45, .5 + aSeed.x * .45, s) * (1. - uWet * .6) * (1. - uNight * .45); size = .085; vC = mix(vec3(1., .66, .76), vec3(1., .93, .92), aSeed.x); }
        else {
          float blink = pow(.5 + .5 * sin(t * (1.1 + aSeed.x) + aSeed.y * 60.), 5.);
          q.y = mix(q.y * .5 + .3, .35 + aSeed.y * 1.5, uNight); vA = mix(.22 * smoothstep(.2, .6, s) + uStreak * .5, blink * (.35 + .65 * s), uNight) * (1. - uWet);
          size = mix(.05 + uStreak * .05, .16, uNight); vC = mix(mix(vec3(1., .93, .7) * .7, uStreakColour, min(1., uStreak * 1.3)), vec3(1., .86, .32) * 1.5, uNight);
        }
        vTurn = t * (1. + aSeed.y * 2.) + aSeed.x * 20.;
        vec4 v = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * v; vA *= smoothstep(2.5, 5., -v.z); gl_PointSize = size * uScale / -v.z;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uZenith, uHorizon, uSunColour; varying float vKind; varying float vA; varying float vTurn; varying vec3 vC;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.; if (vA < .01) discard;
        if (vKind > .5) { p = mat2(cos(vTurn), -sin(vTurn), sin(vTurn), cos(vTurn)) * p; p.x *= 1.35 + abs(sin(vTurn * 1.3)) * 1.6; float a = smoothstep(1., .75, length(p) + max(0., p.y) * .3) * vA; gl_FragColor = vec4(vC * ((uZenith + uHorizon) * .3 + uSunColour * .3), a); ${SHOWN} gl_FragColor.rgb *= a; }
        else { float d = length(p); gl_FragColor = vec4(vC * 1.7, 1.); ${SHOWN} gl_FragColor = vec4(gl_FragColor.rgb * (exp(-d * d * 9.) + exp(-d * 3.2) * .25) * smoothstep(1., .7, d) * vA, 0.); }
      }`,
  }));
  drifting.frustumCulled = false; drifting.renderOrder = 7; drifting.layers.set(1);
  sky.add(drifting);

  /* Rain, as short streaks. */
  const drops = 1300, line = new Float32Array(drops * 2 * 4);
  for (let i = 0; i < drops; i++) { const s = [r.next(), r.next(), r.next()]; for (const end of [0, 1]) line.set([...s, end], (i * 2 + end) * 4); }
  const wet = new THREE.BufferGeometry();
  wet.setAttribute('position', new THREE.BufferAttribute(new Float32Array(drops * 6), 3)); wet.setAttribute('aSeed', new THREE.BufferAttribute(line, 4));
  const rain = new THREE.LineSegments(wet, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime, uWet; uniform vec3 uFocus; attribute vec4 aSeed; varying float vA;
      void main() { vec3 box = vec3(34., 13., 30.); vec3 q = aSeed.xyz * box + vec3(uTime * 2.4, -uTime * (15. + aSeed.x * 5.), 0.); vec3 low = vec3(uFocus.x, 6., uFocus.z + 1.) - box * .5; q = low + mod(q - low, box); q += vec3(-.09, .62, 0.) * aSeed.w; vA = uWet * (1. - aSeed.w) * .5; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
    fragmentShader: 'varying float vA; uniform vec3 uHorizon; void main() { gl_FragColor = vec4(uHorizon * 1.2 + .15, vA);' + SHOWN + '}',
  }));
  rain.frustumCulled = false; rain.renderOrder = 8; rain.layers.set(1);
  sky.add(rain);

  /* The ribbon behind the farmer. */
  const LONG = 54, strands = 3, ribbon = new THREE.BufferGeometry(), rp = new Float32Array(strands * LONG * 2 * 3), ra = new Float32Array(strands * LONG * 2 * 2), ri: number[] = [];
  for (let s = 0; s < strands; s++) for (let i = 0; i < LONG; i++) { const a = (s * LONG + i) * 2; ra.set([i / (LONG - 1), s, i / (LONG - 1), s + 0.5], a * 2); if (i) ri.push(a - 2, a - 1, a, a - 1, a + 1, a); }
  ribbon.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage)); ribbon.setAttribute('aAlong', new THREE.BufferAttribute(ra, 2)); ribbon.setIndex(ri);
  const strength = { value: 0 };
  const band = new THREE.Mesh(ribbon, new THREE.ShaderMaterial({
    uniforms: { ...U, uShow: strength }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec2 aAlong; varying vec2 vS; void main() { vS = aAlong; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uTime, uShow; uniform vec3 uStreakColour; varying vec2 vS;
      void main() { float across = abs(fract(vS.y + .001) * 4. - 1.), t = vS.x; vec3 rainbow = .55 + .45 * cos(6.283 * (vec3(0., .33, .67) + t * 1.1 + floor(vS.y) * .2 - uTime * .22)); vec3 c = mix(uStreakColour, rainbow, smoothstep(.72, 1., uShow));
        float a = pow(1. - t, 1.5) * smoothstep(0., .05, t) * (1. - across * across * .75) * smoothstep(.45, .95, uShow); gl_FragColor = vec4(c * 1.25, 1.); ${SHOWN} gl_FragColor = vec4(gl_FragColor.rgb * a, a * .25); }`,
  }));
  band.frustumCulled = false; band.renderOrder = 6; band.layers.set(1);
  group.add(band);
  const past: THREE.Vector3[] = Array.from({ length: LONG }, () => new THREE.Vector3(0, -99, 0));
  let since = 0;
  function trail(at: THREE.Vector3, dt: number, show: number) {
    strength.value += (show - strength.value) * Math.min(1, dt * 3);
    band.visible = strength.value > 0.45;
    since += dt;
    if (past[0].y < -50 || past[0].distanceTo(at) > 9) past.forEach(p => p.copy(at));
    past[0].copy(at);
    if (since > 0.016) { since = 0; for (let i = LONG - 1; i > 0; i--) past[i].lerp(past[i - 1], 0.62); }
    if (!band.visible) return;
    const now = U.uTime.value;
    for (let s = 0; s < strands; s++) for (let i = 0; i < LONG; i++) {
      const p = past[i], t = i / LONG, y = p.y + 0.45 + s * 0.3 + Math.sin(now * 2.6 - i * 0.24 + s * 2.1) * 0.24 * t, side = Math.cos(now * 1.9 - i * 0.2 + s * 2) * 0.34 * t, w = 0.035 + 0.06 * Math.sin(Math.PI * Math.min(1, t * 1.4)), k = (s * LONG + i) * 6;
      rp[k] = p.x + side; rp[k + 1] = y - w; rp[k + 2] = p.z + side * 0.5; rp[k + 3] = p.x + side; rp[k + 4] = y + w; rp[k + 5] = p.z + side * 0.5;
    }
    ribbon.attributes.position.needsUpdate = true;
  }
  return { group, sky, burst, update(dt: number) { update(dt); rain.visible = U.uWet.value > 0.03; }, trail, resize(tall: number, fov: number) { scale.value = tall / (2 * Math.tan(fov * Math.PI / 360)); } };
}
export type Sparks = ReturnType<typeof createSparks>;

/** The campfire's flame: three crossed sheets of rising noise. */
export function createFlame() {
  const material = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uTime; uniform sampler2D uPaint; varying vec2 vUv;
      void main() { vec2 p = vec2(vUv.x * 2. - 1., vUv.y); float n = texture2D(uPaint, vec2(vUv.x * .35, vUv.y * .3 - uTime * .42)).g, m = texture2D(uPaint, vec2(vUv.x * .8 + .4, vUv.y * .5 - uTime * .7)).g;
        p.x += (n - .5) * 1.1 * p.y; float shape = (1. - p.y) * .78 * smoothstep(-.02, .18, p.y + .1) + (m - .5) * .5 * p.y; float a = smoothstep(0., .28, shape - abs(p.x)); vec3 c = mix(vec3(1.6, .22, .03), vec3(2.6, 1.25, .3), smoothstep(.1, .55, shape - abs(p.x))); gl_FragColor = vec4(c, 1.); ${SHOWN} gl_FragColor = vec4(gl_FragColor.rgb * a, a * .35); }`,
  });
  const group = new THREE.Group();
  for (let i = 0; i < 3; i++) { const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.05).translate(0, 0.5, 0), material); sheet.rotation.y = i * 1.047; sheet.renderOrder = 5; sheet.layers.set(1); group.add(sheet); }
  return group;
}
