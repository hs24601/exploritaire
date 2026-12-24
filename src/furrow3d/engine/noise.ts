// Noise for shaping the land, and the small tiling texture the shaders read it back from.
import * as THREE from 'three';

const fade = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (n: number, low = 0, high = 1) => Math.min(high, Math.max(low, n));
export const smooth = (from: number, to: number, n: number) => fade(clamp((n - from) / (to - from)));

/** Even, repeatable randomness from whole numbers, 0 to 1. */
export function hash(x: number, y = 0, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** A stream of random numbers that is the same every time for the same seed. */
export function stream(seed: number) {
  let n = 0;
  const next = () => hash(n++, seed, 77);
  return { next, between: (a: number, b: number) => a + (b - a) * next(), pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)] };
}
export type Stream = ReturnType<typeof stream>;

/** Soft bumps about 0 to 1. wrap repeats the pattern every so many cells. */
export function bumps(x: number, y: number, seed = 0, wrap = 0): number {
  const x0 = Math.floor(x), y0 = Math.floor(y), u = fade(x - x0), v = fade(y - y0);
  const at = (ix: number, iy: number) => (wrap ? hash(((ix % wrap) + wrap) % wrap, ((iy % wrap) + wrap) % wrap, seed) : hash(ix, iy, seed));
  return mix(mix(at(x0, y0), at(x0 + 1, y0), u), mix(at(x0, y0 + 1), at(x0 + 1, y0 + 1), u), v);
}
export function layered(x: number, y: number, octaves = 4, seed = 0, wrap = 0): number {
  let total = 0, amp = 0.5, scale = 1, sum = 0;
  for (let i = 0; i < octaves; i++) {
    total += amp * bumps(x * scale, y * scale, seed + i * 17, wrap * scale);
    sum += amp;
    amp *= 0.5;
    scale *= 2;
  }
  return total / sum;
}
/** Sharp crests, for mountains. */
export function ridged(x: number, y: number, octaves = 5, seed = 0): number {
  let total = 0, amp = 0.5, scale = 1, sum = 0, carry = 1;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(bumps(x * scale, y * scale, seed + i * 31) * 2 - 1);
    total += amp * n * n * carry;
    carry = clamp(n * 1.6);
    sum += amp;
    amp *= 0.5;
    scale *= 2.05;
  }
  return total / sum;
}

/** R broad washes, G finer mottling, B brush strokes, A speckle. Repeats without a seam. */
export function paintTexture(size = 256): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = (y * size + x) * 4;
    const wash = layered(u * 4, v * 4, 5, 3, 4);
    data[i] = clamp((wash - 0.5) * 1.7 + 0.5) * 255;
    data[i + 1] = clamp((layered(u * 16, v * 16, 4, 9, 16) - 0.5) * 1.7 + 0.5) * 255;
    // Strokes lean one way and wander with the wash beneath them.
    data[i + 2] = clamp((layered(u * 32 + wash * 3, v * 8, 3, 21, 8 * 4) - 0.5) * 1.8 + 0.5) * 255;
    data[i + 3] = hash(x, y, 5) * 255;
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
