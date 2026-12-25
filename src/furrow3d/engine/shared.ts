// What every surface in the valley agrees on: the sun, the air, the wind, and how far spring has come.
import * as THREE from 'three';
import { paintTexture } from './noise';

/** One set of values, read by every material. The clock, the season and the camera write to it once a frame. */
export const U = {
  uTime: { value: 0 },
  uWind: { value: 1 },
  /** Spring here and now, 0 to 1, and the season the newest wave of it brings. */
  uSpring: { value: 0.2 }, uNext: { value: 0.2 },
  /** x, z, how far the wave has spread, and how soft its edge is. */
  uWave: { value: new THREE.Vector4(0, 0, -10, 4) },
  uSun: { value: new THREE.Vector3(0.3, 0.8, 0.3) },
  uSunColour: { value: new THREE.Color(1, 1, 1) },
  uZenith: { value: new THREE.Color(0.2, 0.4, 0.8) },
  uHorizon: { value: new THREE.Color(0.7, 0.8, 0.9) },
  uGlow: { value: new THREE.Color(1, 0.8, 0.5) },
  /** How thick the air is, and how much mist lies in the low places. */
  uAir: { value: 0.012 }, uMist: { value: 0 },
  uWet: { value: 0 }, uNight: { value: 0 },
  uHero: { value: new THREE.Vector3() },
  /** Where the camera is looking: anything tall in between thins out. */
  uFocus: { value: new THREE.Vector3() },
  /** How strong the streak is just now, 0 to 1. */
  uStreak: { value: 0 },
  uStreakColour: { value: new THREE.Color(1, 0.8, 0.4) },
  /** A ring of light running out over the ground: x, z, how far it has gone, how bright it still is. */
  uPulse: { value: new THREE.Vector4(0, 0, 0, 0) }, uPulseColour: { value: new THREE.Color(1, 1, 1) },
  uWaveGlow: { value: 0 },
  uPaint: { value: null as THREE.Texture | null },
};
export const readyPaint = () => { U.uPaint.value ??= paintTexture(); };

export const COMMON = /* glsl */`
uniform float uTime, uWind, uSpring, uNext, uAir, uMist, uWet, uNight, uStreak, uWaveGlow;
uniform vec4 uWave, uPulse;
uniform vec3 uPulseColour, uStreakColour;
uniform vec3 uSun, uSunColour, uZenith, uHorizon, uGlow, uHero, uFocus;
uniform sampler2D uPaint;
float springAt(vec2 p) {
  float edge = uWave.z + (texture2D(uPaint, p * .045).r - .5) * 5.;
  return mix(uSpring, uNext, 1. - smoothstep(edge - uWave.w, edge, distance(p, uWave.xy)));
}
// Snow lies longest in patches; up is how flat the surface is.
float snowAt(vec2 p, float up) {
  float s = springAt(p);
  float patchy = texture2D(uPaint, p * .037).r * .62 + texture2D(uPaint, p * .16).g * .38;
  float line = mix(.36, 1.12, smoothstep(.0, .62, s));
  return smoothstep(line, line + .07, patchy) * smoothstep(.35, .75, up);
}
// Light the ground gives off: the front of a wave of spring, a streak's ring, and the glow round the farmer.
vec3 stirred(vec2 p) {
  float n = texture2D(uPaint, p * .4 + uTime * .02).g, d = distance(p, uWave.xy) - uWave.z - (texture2D(uPaint, p * .045).r - .5) * 5.;
  vec3 c = vec3(1., .86, .42) * uWaveGlow * exp(-d * d * (d > 0. ? 1.6 : .22)) * (.3 + n * 1.1);
  float r = distance(p, uPulse.xy) - uPulse.z;
  c += uPulseColour * uPulse.w * exp(-r * r * (r > 0. ? 14. : 2.6)) * (.35 + n);
  float near = distance(p, uHero.xz);
  return c + uStreakColour * uStreak * uStreak * exp(-near * near * .22) * .16 * (.5 + n);
}
vec3 skyAt(vec3 d) {
  float h = max(d.y, 0.), s = max(dot(d, uSun), 0.);
  vec3 c = mix(uZenith, uHorizon, pow(1. - h, 4.2));
  return c + uGlow * (pow(s, 5.) * .5 * (1. - h) + pow(s, 48.) * .55);
}
// Distance fades things into the sky behind them; mist pools in low ground.
vec3 haze(vec3 colour, vec3 world, vec3 eye) {
  vec3 ray = world - eye; float far = length(ray); ray /= far;
  float low = exp(-max(world.y + .3, 0.) * .85) * uMist * smoothstep(9., 40., far) * (.55 + .9 * texture2D(uPaint, world.xz * .02 + uTime * .004).r);
  float f = 1. - exp(-pow(far * uAir, 1.5));
  vec3 air = skyAt(normalize(vec3(ray.x, abs(ray.y) * .35 + .02, ray.z)));
  return mix(colour, air, clamp(f + low, 0., .97));
}
`;

/** The last two steps of any shader written by hand. They do nothing when the finishing passes follow, and give the final colour when the picture is drawn straight to the screen. */
export const SHOWN = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export interface Patch {
  /** Names the shader so identical ones are shared. */
  key: string;
  uniforms?: Record<string, THREE.IUniform>;
  vertexHead?: string;
  /** Runs once the local normal is known; may change objectNormal. */
  normal?: string;
  /** Runs before the vertex is placed; may change transformed. */
  vertex?: string;
  /** Runs after vWorld is known. */
  placed?: string;
  head?: string;
  /** May change diffuseColor. */
  colour?: string;
  /** May change outgoingLight; sun is the direct light that reached the surface. */
  light?: string;
  /** Lets the surface thin out when it stands between the camera and the farmer. */
  thin?: boolean;
  /** Leaves and blades are lit the same from both sides. */
  soft?: boolean;
}

const THIN = /* glsl */`
  { vec3 toHero = uFocus - cameraPosition, toHere = vWorld - cameraPosition;
    float along = dot(toHere, toHero) / dot(toHero, toHero);
    float off = length(toHere - toHero * along);
    float hide = smoothstep(1.5, 1.15, off) * smoothstep(.95, .9, along) * step(.35, vWorld.y - uFocus.y + .65);
    vec2 cell = mod(floor(gl_FragCoord.xy), 4.);
    float dither = fract(dot(cell, vec2(.25, .5625)) + .5 * mod(cell.x + cell.y, 2.) * .37);
    if (hide * 1.02 > dither) discard; }
`;

/** Teaches one of three's lit materials about the season, the air and the paint. */
export function paint<T extends THREE.Material>(material: T, patch: Patch): T {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, U, patch.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${COMMON}\nvarying vec3 vWorld;\n${patch.vertexHead ?? ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${patch.normal ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${patch.vertex ?? ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          w = instanceMatrix * w;
        #endif
        vWorld = (modelMatrix * w).xyz; }
        ${patch.placed ?? ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\nvarying vec3 vWorld;\n${patch.head ?? ''}`)
      .replace('#include <normal_fragment_begin>', patch.soft ? 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;' : '#include <normal_fragment_begin>')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${patch.thin ? THIN : ''}\n${patch.colour ?? ''}`)
      .replace('#include <opaque_fragment>', `{ vec3 sun = reflectedLight.directDiffuse;\n${patch.light ?? ''} }\noutgoingLight = haze(outgoingLight, vWorld, cameraPosition);\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => patch.key;
  return material;
}

/** The matching shadow, for surfaces whose shape is changed on the way to the screen. */
export function paintShadow(patch: Patch, options: THREE.MeshDepthMaterialParameters = {}): THREE.MeshDepthMaterial {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, ...options });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, U, patch.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${patch.vertexHead ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${patch.vertex ?? ''}`);
  };
  material.customProgramCacheKey = () => `${patch.key}-shadow`;
  return material;
}
