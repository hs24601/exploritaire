// The finishing passes: soft shade in corners, glow, shafts of sun, a shallow focus, and the final colour.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U } from './shared';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false }));
const target = (options: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...options });
const LEVELS = 5;
interface Tone { lift: number; focus: number; dream: number; warm: number; fade: number }

// Keeps hues true and rolls the brightest light off gently.
const FILM = 'vec3 film(vec3 c) { float peak = max(c.r, max(c.g, c.b)); if (peak > .72) { float over = peak - .72, held = .72 + .28 * over / (over + .42); c *= held / peak; c = mix(c, vec3(held), 1. - 1. / (.16 * (peak - held) + 1.)); } return c; }';
/** The same colour as the full finish, worked out as each surface is drawn. Edges are smoothed by the screen's own buffer, which costs a phone almost nothing. */
export function createPlainFinish(renderer: THREE.WebGLRenderer) {
  const own = 'vec3 CustomToneMapping( vec3 color ) { return color; }', chunk = THREE.ShaderChunk as Record<string, string>;
  chunk.tonemapping_pars_fragment = chunk.tonemapping_pars_fragment.replace(own, `${FILM}
    vec3 CustomToneMapping(vec3 c) {
      c = pow(max(film(c * toneMappingExposure), 0.), vec3(1. / 2.2)); float l = dot(c, vec3(.3, .59, .11));
      c = mix(vec3(l), c, 1.16); c = mix(c, c * c * (3. - 2. * c), .30);
      return c + vec3(.030, .012, -.022) * smoothstep(.35, .9, l) + vec3(-.012, .0, .030) * smoothstep(.5, .0, l);
    }`);
  // Four looks at the shadow map, blended, in place of the twenty-odd of three's soft shadows.
  chunk.shadowmap_pars_fragment = chunk.shadowmap_pars_fragment.replace('shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );', `
    vec2 cell = shadowCoord.xy * shadowMapSize - .5, part = fract(cell), at = (floor(cell) + .5) / shadowMapSize, one = 1. / shadowMapSize;
    shadow = mix(mix(texture2DCompare(shadowMap, at, shadowCoord.z), texture2DCompare(shadowMap, at + vec2(one.x, 0.), shadowCoord.z), part.x),
      mix(texture2DCompare(shadowMap, at + vec2(0., one.y), shadowCoord.z), texture2DCompare(shadowMap, at + one, shadowCoord.z), part.x), part.y);`);
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  return {
    resize() {},
    render(world: THREE.Scene, eye: THREE.PerspectiveCamera, tone: Tone) { renderer.toneMappingExposure = tone.lift * tone.fade * 1.04; renderer.setRenderTarget(null); renderer.render(world, eye); },
    dispose() {},
  };
}

export function createFinish(renderer: THREE.WebGLRenderer, samples: number, corners: boolean) {
  const scene = target({ depthBuffer: true, samples });
  scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const down = Array.from({ length: LEVELS }, () => target()), up = Array.from({ length: LEVELS - 1 }, () => target());
  const shade = [target({ type: THREE.UnsignedByteType }), target({ type: THREE.UnsignedByteType })], shafts = target();
  const size = new THREE.Vector2(), v2 = () => ({ value: new THREE.Vector2() }), tex = () => ({ value: null as THREE.Texture | null });

  const reduce = pass({ tMap: tex(), uTexel: v2(), uFirst: { value: 0 } }, /* glsl */`
    varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel; uniform float uFirst;
    vec3 at(float x, float y) { vec3 c = texture2D(tMap, vUv + vec2(x, y) * uTexel).rgb; return uFirst > .5 ? min(c, vec3(9.)) / (1. + max(c.r, max(c.g, c.b)) * .12) : c; }
    void main() { vec3 c = at(0., 0.) * .25 + (at(-1., -1.) + at(1., -1.) + at(-1., 1.) + at(1., 1.)) * .125 + (at(-2., 0.) + at(2., 0.) + at(0., -2.) + at(0., 2.)) * .0625; gl_FragColor = vec4(c, 1.); }`);
  const grow = pass({ tMap: tex(), tUnder: tex(), uTexel: v2() }, /* glsl */`
    varying vec2 vUv; uniform sampler2D tMap, tUnder; uniform vec2 uTexel;
    void main() { vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(tMap, vUv + vec2(x, y) * uTexel).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.) / 16.; gl_FragColor = vec4(mix(texture2D(tUnder, vUv).rgb, c, .62), 1.); }`);
  const camera = { uNear: { value: 0.3 }, uFar: { value: 420 }, uInverse: { value: new THREE.Matrix4() } };
  const DEPTH = 'uniform sampler2D tDepth; uniform float uNear, uFar; float farAt(vec2 uv) { float z = texture2D(tDepth, uv).r * 2. - 1.; return 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }';
  // Corners and undersides, from depth alone, at half size.
  const corner = pass({ tDepth: tex(), uTexel: v2(), uScale: v2(), ...camera }, /* glsl */`
    varying vec2 vUv; uniform vec2 uTexel, uScale; ${DEPTH}
    vec3 spot(vec2 uv) { float d = farAt(uv); return vec3((uv * 2. - 1.) * uScale * d, -d); }
    void main() {
      float d = farAt(vUv); if (d > 60.) { gl_FragColor = vec4(1.); return; }
      vec3 p = spot(vUv), r = spot(vUv + vec2(uTexel.x, 0.)) - p, l = p - spot(vUv - vec2(uTexel.x, 0.)), t = spot(vUv + vec2(0., uTexel.y)) - p, b = p - spot(vUv - vec2(0., uTexel.y));
      vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
      float turn = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283, dark = 0.;
      for (int i = 0; i < 9; i++) {
        float k = (float(i) + .5) / 9., a = turn + float(i) * 2.39996; vec2 off = vec2(cos(a), sin(a)) * sqrt(k) * .62 / (uScale * d) * .5;
        vec3 q = spot(vUv + off) - p; float far = length(q); dark += max(0., dot(q, n) / far - .12) * smoothstep(1.1, .25, far);
      }
      gl_FragColor = vec4(vec3(clamp(1. - dark / 9. * 1.9, 0., 1.)), 1.);
    }`);
  const soften = pass({ tMap: tex(), tDepth: tex(), uTexel: v2(), ...camera }, /* glsl */`
    varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel; ${DEPTH}
    void main() { float d = farAt(vUv), sum = 0., w = 0.; for (int x = -2; x <= 1; x++) for (int y = -2; y <= 1; y++) { vec2 uv = vUv + (vec2(x, y) + .5) * uTexel; float k = exp(-abs(farAt(uv) - d) * 2.5); sum += texture2D(tMap, uv).r * k; w += k; } gl_FragColor = vec4(vec3(sum / max(w, .001)), 1.); }`);
  // Shafts: how much open sky lies between here and the sun.
  const shaft = pass({ tDepth: tex(), uAt: v2(), uAspect: { value: 1 }, ...camera }, /* glsl */`
    varying vec2 vUv; uniform vec2 uAt; uniform float uAspect; ${DEPTH}
    void main() { vec2 step1 = (uAt - vUv) / 26.; vec2 uv = vUv + step1 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); float light = 0.; for (int i = 0; i < 26; i++) { vec2 q = clamp(uv, .001, .999); light += smoothstep(60., 130., farAt(q)) * (1. - float(i) / 40.); uv += step1; } float d = length((vUv - uAt) * vec2(uAspect, 1.)); gl_FragColor = vec4(vec3(light / 18. * exp(-d * 1.7)), 1.); }`);
  const last = pass({ tScene: tex(), tGlow: tex(), tSoft: tex(), tShade: tex(), tShaft: tex(), tDepth: tex(), uLift: { value: 1 }, uFocusAt: { value: 11 }, uShaft: { value: 0 }, uShaftColour: { value: new THREE.Color() }, uCorners: { value: +corners }, uAspect: { value: 1 }, uDream: { value: 0 }, uTime: U.uTime, uWarm: { value: 0 }, uNight: U.uNight, uStreak: U.uStreak, uFade: { value: 1 }, ...camera }, /* glsl */`
    varying vec2 vUv; uniform sampler2D tScene, tGlow, tSoft, tShade, tShaft; uniform float uLift, uFocusAt, uShaft, uCorners, uAspect, uDream, uTime, uWarm, uNight, uStreak, uFade; uniform vec3 uShaftColour; ${DEPTH}
    ${FILM}
    void main() {
      float d = farAt(vUv); vec3 c = texture2D(tScene, vUv).rgb;
      float ao = uCorners > .5 ? texture2D(tShade, vUv).r : 1.; c *= mix(vec3(.50, .47, .56), vec3(1.), ao);
      float blur = smoothstep(uFocusAt * 1.55, uFocusAt * 4.6, d) * .62 + smoothstep(uFocusAt * .62, uFocusAt * .3, d) * .9;
      c = mix(c, texture2D(tSoft, vUv).rgb * 1.02, clamp(blur, 0., .85) * step(d, 330.));
      vec3 glow = texture2D(tGlow, vUv).rgb; c = mix(c, glow, .085 + .05 * uNight + .035 * uStreak);
      c += max(glow - .62, 0.) * .32;
      c += uShaftColour * uShaft * texture2D(tShaft, vUv).r;
      c = film(c * uLift);
      c = pow(c, vec3(1. / 2.2));
      float l = dot(c, vec3(.3, .59, .11));
      c = mix(vec3(l), c, 1.12 + .10 * uStreak);
      c = mix(c, c * c * (3. - 2. * c), .30);
      c += (vec3(.030, .012, -.022) * smoothstep(.35, .9, l) + vec3(-.012, .0, .030) * smoothstep(.5, .0, l)) * (1. + uWarm);
      vec2 q = (vUv - vec2(.5, .56)) * vec2(min(uAspect, 1.9) * .72, 1.); float edge = smoothstep(.36, 1.02, length(q)); c *= 1. - edge * (.36 + .16 * uDream);
      c += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61., vec2(12.9898, 78.233))) * 43758.5) - .5) * .014;
      gl_FragColor = vec4(c * uFade, 1.);
    }`);
  type M = THREE.ShaderMaterial;
  const run = (quad: FullScreenQuad, to: THREE.WebGLRenderTarget | null, values: Record<string, unknown>) => {
    const { uniforms } = quad.material as M;
    for (const [key, value] of Object.entries(values)) { const own = uniforms[key]; if (own.value instanceof THREE.Vector2 && value instanceof THREE.Vector2) own.value.copy(value); else own.value = value; }
    renderer.setRenderTarget(to); quad.render(renderer);
  };
  const at = new THREE.Vector3(), texel = new THREE.Vector2(), look = new THREE.Vector2(), ray = new THREE.Vector3();

  function resize(w: number, h: number) {
    size.set(w, h);
    scene.setSize(w, h);
    let x = w, y = h;
    down.forEach((t, i) => { x = Math.max(2, Math.round(x / 2)); y = Math.max(2, Math.round(y / 2)); t.setSize(x, y); if (i < LEVELS - 1) up[i].setSize(x, y); });
    shade.forEach(t => t.setSize(Math.round(w / 2), Math.round(h / 2)));
    shafts.setSize(Math.round(w / 4), Math.round(h / 4));
  }
  function render(world: THREE.Scene, eye: THREE.PerspectiveCamera, tone: Tone, useCorners: boolean) {
    renderer.setRenderTarget(scene);
    renderer.clear();
    renderer.render(world, eye);
    const depth = scene.depthTexture!;
    camera.uNear.value = eye.near; camera.uFar.value = eye.far;
    const from = (t: THREE.WebGLRenderTarget) => texel.set(1 / t.width, 1 / t.height);
    down.forEach((t, i) => { const source = i ? down[i - 1] : scene; run(reduce, t, { tMap: source.texture, uTexel: from(source), uFirst: i ? 0 : 1 }); });
    for (let i = LEVELS - 2; i >= 0; i--) { const source = i === LEVELS - 2 ? down[LEVELS - 1] : up[i + 1]; run(grow, up[i], { tMap: source.texture, tUnder: down[i].texture, uTexel: from(source) }); }
    if (useCorners) {
      look.set(Math.tan(eye.fov * Math.PI / 360) * eye.aspect, Math.tan(eye.fov * Math.PI / 360));
      run(corner, shade[0], { tDepth: depth, uTexel: from(shade[0]), uScale: look });
      run(soften, shade[1], { tMap: shade[0].texture, tDepth: depth, uTexel: from(shade[0]) });
    }
    // Sun or moon in front of the camera?
    eye.getWorldDirection(ray);
    const ahead = ray.dot(U.uSun.value);
    let shining = 0;
    if (ahead > 0.15) {
      at.copy(eye.position).addScaledVector(U.uSun.value, 200).project(eye);
      shining = THREE.MathUtils.smoothstep(ahead, 0.15, 0.6) * (1 - U.uWet.value) * 0.2;
      run(shaft, shafts, { tDepth: depth, uAt: texel.set(at.x * 0.5 + 0.5, at.y * 0.5 + 0.5), uAspect: eye.aspect });
    }
    const m = last.material as M;
    m.uniforms.uShaftColour.value.copy(U.uGlow.value).multiplyScalar(0.7).add(U.uSunColour.value);
    run(last, null, { tScene: scene.texture, tGlow: up[0].texture, tSoft: down[1].texture, tShade: shade[1].texture, tShaft: shafts.texture, tDepth: depth, uLift: tone.lift, uFocusAt: tone.focus, uShaft: shining, uCorners: +useCorners, uAspect: eye.aspect, uDream: tone.dream, uWarm: tone.warm, uFade: tone.fade });
  }
  return { resize, render, dispose() { [scene, ...down, ...up, ...shade, shafts].forEach(t => t.dispose()); } };
}
