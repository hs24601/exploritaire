// Hens in the yard, butterflies over the meadow, and birds far off.
import * as THREE from 'three';
import { COOP_AT } from '../../furrow/rules/data';
import { ball, join, rod, tinted } from './craft';
import { height } from './land';
import { stream } from './noise';
import { COMMON, SHOWN, U } from './shared';

function henShape(hex: string, wing: string) {
  const body = join([
    ball(0.2, hex, { scale: [0.82, 0.85, 1.15], move: [0, 0.27, 0], foot: 0.3 }), tinted(new THREE.ConeGeometry(0.13, 0.3, 6), hex, { turn: [-2.2, 0, 0], move: [0, 0.4, -0.24] }),
    ball(0.12, wing, { scale: [0.34, 0.75, 1.15], move: [0.155, 0.29, -0.01] }, 1), ball(0.12, wing, { scale: [0.34, 0.75, 1.15], move: [-0.155, 0.29, -0.01] }, 1),
    ...[-0.06, 0.06].flatMap(x => [rod(0.012, 0.012, 0.14, '#e59a32', { move: [x, 0.07, 0.01] }, 5), tinted(new THREE.ConeGeometry(0.035, 0.07, 3), '#e59a32', { turn: [Math.PI / 2, 0, 0], move: [x, 0.012, 0.04] })]),
  ]);
  const head = join([
    ball(0.085, hex, { scale: [0.9, 1.1, 0.95], move: [0, 0.16, 0.05], foot: 0 }), rod(0.055, 0.095, 0.17, hex, { turn: [0.25, 0, 0], move: [0, 0.06, 0.02] }, 7), tinted(new THREE.ConeGeometry(0.026, 0.08, 4), '#f0a83a', { turn: [Math.PI / 2, 0, 0], move: [0, 0.155, 0.155] }),
    ...[-0.02, 0.02, 0.055].map((z, i) => ball(0.026, '#d93a35', { move: [0, 0.255 - i * 0.008, z] }, 1)), ball(0.022, '#d93a35', { scale: [0.7, 1.5, 0.7], move: [0, 0.095, 0.125] }, 1), ball(0.013, '#1c1512', { move: [0.068, 0.18, 0.085], foot: 0 }, 1), ball(0.013, '#1c1512', { move: [-0.068, 0.18, 0.085], foot: 0 }, 1),
  ]);
  return { body, head };
}

export function createCreatures(material: THREE.Material) {
  const group = new THREE.Group(), r = stream(8);
  const hens = [['#f7efe0', '#e3d3b8'], ['#c9793e', '#9c5527'], ['#f3e7cf', '#d9c09a']].map(([hex, wing], i) => {
    const root = new THREE.Group(), { body, head } = henShape(hex, wing), torso = new THREE.Mesh(body, material), neck = new THREE.Group(), face = new THREE.Mesh(head, material);
    neck.position.set(0, 0.36, 0.17); neck.add(face); root.add(torso, neck);
    torso.castShadow = face.castShadow = true; torso.receiveShadow = true;
    root.visible = false; root.position.set(COOP_AT[0] - 0.8 + i * 0.8, 0, COOP_AT[1] - 0.2);
    group.add(root);
    return { root, neck, to: root.position.clone(), wait: i * 1.3, peck: 0, turn: i * 2, step: 0, fright: 0 };
  });

  const count = 16, wings = new THREE.InstancedBufferGeometry(), seeds = new Float32Array(count * 4);
  wings.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.05, 0.11, 0, -0.085, 0.09, 0, 0.0, 0, 0, 0.0, 0.09, 0, 0.0, 0.065, 0, 0.07, 0, 0, -0.05, -0.09, 0, 0.0, -0.11, 0, -0.085, 0, 0, 0.0, -0.065, 0, 0.07, -0.09, 0, 0.0], 3));
  for (let i = 0; i < seeds.length; i++) seeds[i] = r.next();
  wings.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  wings.instanceCount = count;
  const flutter = new THREE.Mesh(wings, new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      ${COMMON}
      attribute vec4 aSeed; varying vec3 vC; varying float vR;
      void main() {
        float t = uTime * .5 + aSeed.x * 60.; vec2 home = vec2(2. + aSeed.y * 30., 2. + aSeed.z * 11.);
        vec2 p = home + vec2(sin(t * .7) * 2.2 + sin(t * 1.9) * .7, cos(t * .6) * 1.7 + sin(t * 2.3) * .5); float y = .75 + .35 * sin(t * 2.1) + .15 * sin(t * 5.);
        float a = t * .9 + sin(t * 1.3); float flap = sin(uTime * (17. + aSeed.w * 6.)) * 1.05; vec3 q = position; q.y = abs(q.x) * sin(flap); q.x *= cos(flap); q.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * q.xz;
        float here = smoothstep(.35 + aSeed.w * .35, .5 + aSeed.w * .35, springAt(p)) * (1. - uNight) * step(uWet, .1); q *= here * 1.15; vR = length(position.xz) * 9.;
        vC = aSeed.w < .4 ? vec3(1., .78, .2) : aSeed.w < .7 ? vec3(.95, .95, 1.) : vec3(.5, .62, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(q + vec3(p.x, y, p.y), 1.);
      }`,
    fragmentShader: 'uniform vec3 uZenith, uHorizon, uSunColour; varying vec3 vC; varying float vR; void main() { gl_FragColor = vec4(vC * (1. - .65 * smoothstep(.75, .95, vR)) * ((uZenith + uHorizon) * .3 + uSunColour * .28), 1.);' + SHOWN + '}',
  }));
  flutter.frustumCulled = false; flutter.layers.set(1);

  const flock = new THREE.InstancedBufferGeometry(), ids = Float32Array.from({ length: 11 }, (_, i) => i);
  flock.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.35, 1.5, 0, 0.25, 0, 0, 0.3, 0, 0, -0.35, 0, 0, 0.3, -1.5, 0, 0.25], 3));
  flock.setAttribute('aId', new THREE.InstancedBufferAttribute(ids, 1));
  flock.instanceCount = 11;
  const birds = new THREE.Mesh(flock, new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide, transparent: true,
    vertexShader: `uniform float uTime, uNight, uWet; attribute float aId; varying vec3 vW;
      void main() { float lap = fract(uTime / 74.) * 2. - 1.; vec3 q = position * .55; q.y += abs(position.x) * sin(uTime * 5.5 + aId * 1.7) * .3; float side = mod(aId, 2.) * 2. - 1., row = floor((aId + 1.) * .5);
        vec3 p = vec3(lap * 95. + 17. - row * 1.7, 15. + sin(uTime * .3 + aId) * .6 + sin(uTime * .1) * 2., -30. + side * row * 1.5); q = q.zyx; gl_Position = projectionMatrix * viewMatrix * vec4(p + q, 1.); vW = p; if (uNight > .5 || uWet > .3) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: 'uniform vec3 uHorizon; varying vec3 vW; void main() { gl_FragColor = vec4(uHorizon * .28, .8);' + SHOWN + '}',
  }));
  birds.frustumCulled = false; birds.layers.set(1);
  group.add(flutter, birds);

  return {
    group,
    sync(coop: boolean) { for (const hen of hens) hen.root.visible = coop; },
    update(dt: number, now: number, near: THREE.Vector3, asleep: boolean) {
      if (!hens[0].root.visible) return;
      for (const hen of hens) {
        const { position } = hen.root, dx = hen.to.x - position.x, dz = hen.to.z - position.z, d = Math.hypot(dx, dz);
        const close = Math.hypot(near.x - position.x, near.z - position.z);
        if (close < 0.75 && hen.fright <= 0) { hen.fright = 1; hen.to.set(position.x + (position.x - near.x) * 1.4, 0, position.z + (position.z - near.z) * 1.2); hen.wait = 0; }
        hen.fright = Math.max(0, hen.fright - dt * 0.8);
        if (asleep) { hen.neck.rotation.x = 0.7; hen.neck.position.y = 0.3; position.y = height(position.x, position.z) - 0.07; continue; }
        hen.neck.position.y = 0.36;
        if (d > 0.05) {
          const v = (0.5 + hen.fright * 2) * dt;
          position.x += dx / d * Math.min(d, v); position.z += dz / d * Math.min(d, v);
          const want = Math.atan2(dx, dz); hen.turn += Math.atan2(Math.sin(want - hen.turn), Math.cos(want - hen.turn)) * Math.min(1, dt * 8);
          hen.step += dt * (9 + hen.fright * 12); hen.neck.rotation.x = Math.sin(hen.step) * 0.16;
          hen.root.rotation.z = Math.sin(hen.step) * 0.05;
        } else {
          hen.wait -= dt; hen.peck += dt * 7;
          const down = Math.sin(now * 0.9 + hen.turn * 3) > 0.1 ? Math.max(0, Math.sin(hen.peck)) : 0;
          hen.neck.rotation.x = down * 1.5; hen.root.rotation.z = 0;
          if (hen.wait < 0) { hen.wait = 1.5 + Math.random() * 4; hen.to.set(COOP_AT[0] - 1.5 + Math.random() * 3.2, 0, COOP_AT[1] - 0.75 + Math.random() * 1.7); }
        }
        position.y = height(position.x, position.z) + Math.abs(Math.sin(hen.step)) * 0.02 * +(d > 0.05) + hen.fright * hen.fright * 0.18;
        hen.root.rotation.y = hen.turn;
      }
    },
  };
}
