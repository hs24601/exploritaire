// The lie of the land: a wide green bowl with the bell in the middle, a pond to the east, and one road in from the south.
import * as THREE from 'three';
import { stone } from '../../furrow3d/engine/craft';
import { height, slope, type Ground, type Point } from '../../furrow3d/engine/land';
import { clamp, layered, smooth, stream } from '../../furrow3d/engine/noise';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Woods } from '../../furrow3d/engine/trees';
import { CENTRE, GATE, POND } from '../rules/data';

const [CX, CZ] = CENTRE;
const ROAD: Point[] = [[17.9, 27], [17.6, 20], [17, 14.5], [17.2, 9.5], [CX, CZ]];
export const TOWN: Ground = {
  lanes: [ROAD], pond: POND, brook: [[40.6, -6], [38.6, -4.7], [36.8, -2.8], [35, -1], [33.2, 0.2]], falls: [39.4, 0.3, -5],
  worn: [1, 1, 33, 24], meadow: { x0: -9, x1: 43, z0: -11, z1: 24 },
  rise(x, z, y) {
    const far = Math.hypot(x - CX, z - CZ);
    y *= 1 - 0.8 * smooth(17, 12.5, far);
    y = slope(x, z, y, { north: smooth(-7.6, -14, z), west: smooth(1.5, -12, x), east: smooth(36.5, 47, x), south: 0 });
    // Cliffs behind the falls.
    return y + smooth(38.2, 40.2, x + (layered(z * 0.6, 1, 2, 9) - 0.5)) * smooth(3, -2, z) * smooth(49, 43, x) * 2.4;
  },
  bare: (x, z, rough) => ({ dirt: smooth(0, 0.5, 1 - Math.hypot(x - CX, z - CZ) / 4 + rough * 0.4), soil: 0, stone: 0 }),
};
export const WOODS: Woods = {
  blossoms: [[2.2, 1.2, 1], [33.6, 7.4, 1.05], [0.4, 9.8, 1.15], [9.4, -8.6, 1], [26.2, -5.4, 0.9], [35.6, 12.6, 1.1], [5.6, 19.6, 0.9], [29.4, 18.8, 0.95], [-2.6, 15, 1.2], [36.8, 2.6, 0.8]],
  edge: [[1.2, 4.6, 1.1], [0.2, 0.2, 1.2], [3.6, -5.4, 1.1], [6.4, -7.6, 1], [13.4, -9, 1.15], [18, -9.4, 1], [22.6, -8.4, 1.1], [30, -5.6, 1.05], [35, 4.6, 0.95], [34.6, 15.8, 1.1], [0.4, 13.2, 1.1], [2, 17.8, 1], [32.4, 19.6, 0.9]],
  stand: [], old: null,
  clear: (x, z) => (x > -1 && x < 36.5 && z > -8.8 && z < 26) || (z > 15 && x > -8 && x < 43) || (x > 28 && x < 42 && z > -9 && z < 8),
};
/** Boulders about the edges, and slabs behind the falls. */
export function createBoulders(material: THREE.Material) {
  const r = stream(61), parts: THREE.BufferGeometry[] = [];
  const put = (x: number, z: number, s: number, sink = 0.5) => parts.push(stone(r, [s * 1.2, s, s], 12).rotateY(r.next() * 6).translate(x, height(x, z) + s * (1 - sink) * 0.6, z));
  for (let i = 0; i < 7; i++) put(39.8 + r.between(-0.5, 1.3), -8 + i * 1.3, r.between(0.8, 1.4), 0.35);
  for (const [x, z, s] of [[26, 2.6, 0.34], [27.2, 3.6, 0.46], [34.6, 2.8, 0.4], [25.8, -1.8, 0.4], [33.4, -2.4, 0.5], [30.8, 4, 0.3], [3.8, 13.8, 0.44], [31.4, 12.4, 0.4], [10.2, -6.2, 0.36], [2.6, 7.4, 0.6], [19.8, 19.4, 0.24], [15.2, 18.6, 0.2], [15.6, 20.6, 0.3]]) put(x, z, s);
  for (let i = 0; i < 22; i++) { const x = r.between(-14, 48), z = r.between(-16, 20); if (WOODS.clear(x, z)) continue; put(x, z, r.between(0.4, 1.3)); }
  const mesh = new THREE.Mesh(mergeGeometries(parts)!, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Paths nobody planned: the ground wears bare round each building and between it and the green. */
export function createPaths() {
  const DOTS = 512, x0 = 0, z0 = -11, wide = 34, canvas = document.createElement('canvas');
  canvas.width = canvas.height = DOTS;
  const c = canvas.getContext('2d', { willReadFrequently: false })!, texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false; texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter; texture.colorSpace = THREE.NoColorSpace;
  const to = (x: number, z: number): [number, number] => [(x - x0) / wide * DOTS, (z - z0) / wide * DOTS];
  let known = '';
  return {
    texture, at: new THREE.Vector3(x0, z0, 1 / wide),
    /** worn: 0 marked out, 1 in daily use. */
    draw(places: { at: [number, number]; worn: number }[]) {
      const key = places.map(p => `${p.at[0].toFixed(1)}${p.worn.toFixed(1)}`).join();
      if (key === known) return;
      known = key;
      c.fillStyle = '#000'; c.fillRect(0, 0, DOTS, DOTS); c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
      for (const { at, worn } of places) {
        const [x, y] = to(...at), r = (1.7 + worn * 0.25) / wide * DOTS, glow = c.createRadialGradient(x, y, r * 0.55, x, y, r);
        glow.addColorStop(0, `rgba(255,0,0,${0.55 + worn * 0.25})`); glow.addColorStop(1, 'rgba(255,0,0,0)');
        c.fillStyle = glow; c.fillRect(x - r, y - r, r * 2, r * 2);
        if (!worn) continue;
        // A lane bends a little on its way in.
        const [mx, my] = to(CX + (at[0] - CX) * 0.24, CZ + (at[1] - CZ) * 0.24), side = Math.sin(at[0] * 7.1) * 9, dx = mx - x, dy = my - y, d = Math.hypot(dx, dy) || 1;
        for (const [w, a] of [[17, 0.16], [12, 0.24], [7, 0.4]]) { c.strokeStyle = `rgba(255,0,0,${a * clamp(worn)})`; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + mx) / 2 - dy / d * side, (y + my) / 2 + dx / d * side, mx, my); c.stroke(); }
      }
      c.globalCompositeOperation = 'source-over';
      texture.needsUpdate = true;
    },
  };
}
export const ROAD_IN: [number, number][] = [[GATE[0], GATE[1] + 4], [17.4, 17], [17.1, 12]];
