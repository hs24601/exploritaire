// The camera: it follows the farmer, frames whatever they are doing, and never quite stands still.
import * as THREE from 'three';
import { HOME, inPond, POND } from '../../furrow/rules/data';
import { project, type Farm } from '../../furrow/rules/farm';
import { height } from './land';
import { clamp } from './noise';

/** turn: which way round, 0 looks north. tilt: how far down. far: how far back. lift raises the point being looked at. */
interface Shot { x: number; z: number; turn: number; tilt: number; far: number; lift: number }
const DEG = Math.PI / 180;

export function createCamera(calm: boolean) {
  const camera = new THREE.PerspectiveCamera(39, 16 / 9, 0.3, 420);
  camera.layers.enable(1); camera.layers.enable(2);
  const now: Shot = { x: HOME[0], z: HOME[1], turn: 0, tilt: 24 * DEG, far: 12, lift: 0.6 };
  const hand = { turn: 0, tilt: 0, far: 1, rest: 9, held: false };
  let push = 0, special: { shot: Shot; left: number; spin: number } | null = null, placed = false, first = true;
  const focus = new THREE.Vector3();
  /** 0 for a wide picture, 1 for a phone held upright. */
  let upright = 0;

  function frame(farm: Farm, at: THREE.Vector3, going: THREE.Vector3, walking: boolean, time: number): Shot {
    if (farm.asleep) return { x: 11.2, z: 2.4, turn: Math.sin(time * 0.05) * 7 * DEG, tilt: 2.5 * DEG, far: 14.4, lift: 2.15 };
    const { job } = farm.task, x = at.x, z = at.z;
    if (walking) return { x: x + going.x * 1.3, z: z + going.z * 0.8, turn: clamp(-going.x * 9, -9, 9) * DEG, tilt: 7.5 * DEG, far: 11.6, lift: 1.7 };
    if (job === 'fish' && inPond(x, z, 2.6)) return { x: x + (POND.x - x) * 0.36, z: z + (POND.y - z) * 0.3, turn: (x < POND.x - 3 ? -24 : x > POND.x + 1.5 ? 20 : 6) * DEG, tilt: 13 * DEG, far: 12.6, lift: 1 };
    if (job === 'build') { const spot = project(farm)?.spot ?? [x, z]; return { x: (x + spot[0]) / 2, z: (z + spot[1]) / 2, turn: Math.sin(time * 0.24) * 14 * DEG, tilt: 13 * DEG, far: 11, lift: 1.6 }; }
    if (job === 'chop') return { x: x - 0.4, z, turn: 11 * DEG, tilt: 7 * DEG, far: 11, lift: 2.1 };
    if (job === 'mine') return { x, z: z - 0.4, turn: -9 * DEG, tilt: 12 * DEG, far: 11.2, lift: 1.6 };
    if (job === 'show') return { x: 12, z: 11.6, turn: Math.sin(time * 0.16) * 13 * DEG, tilt: 6.5 * DEG, far: 12.2, lift: 2.2 };
    if (['hoe', 'sow', 'water', 'pick'].includes(job) && z > 4.6 && z < 10) return { x: x * 0.75 + 11.5 * 0.25, z: z * 0.8 + 7 * 0.2, turn: clamp((11.5 - x) * 1.8, -8, 8) * DEG, tilt: 18 * DEG, far: 12.4, lift: 1.2 };
    return { x, z, turn: 0, tilt: 9 * DEG, far: 11.8, lift: 1.7 };
  }

  /** Hold on something for a few seconds: a new building, a new day. */
  function show(shot: Partial<Shot> & { x: number; z: number }, seconds: number, spin = 0) {
    if (calm) return;
    special = { shot: { turn: 0, tilt: 16 * DEG, far: 9.5, lift: 1, ...shot }, left: seconds, spin };
  }
  function update(dt: number, time: number, farm: Farm, at: THREE.Vector3, heading: number, walking: boolean) {
    let want = frame(farm, at, focus.set(Math.sin(heading), 0, Math.cos(heading)), walking, calm ? 0 : time);
    let ease = farm.asleep ? 1.1 : walking ? 2.3 : 1.7;
    if (special) {
      special.left -= dt; special.shot.turn += special.spin * dt;
      if (special.left <= 0) special = null; else { want = special.shot; ease = 1.9; }
    }
    // After a look around, the camera drifts back once the farmer is on the move.
    if (!hand.held) { hand.rest += dt; if (hand.rest > 3.5) { const k = 1 - Math.exp(-dt * (walking ? 0.9 : 0.25)); hand.turn -= hand.turn * k; hand.tilt -= hand.tilt * k; hand.far += (1 - hand.far) * k; } }
    push = Math.max(0, push - dt * 1.6);
    const k = placed ? 1 - Math.exp(-dt * ease) : 1;
    placed = true;
    for (const key of ['x', 'z', 'turn', 'tilt', 'far', 'lift'] as const) now[key] += (want[key] - now[key]) * k;
    if (first) { first = false; if (!calm) { now.far += 5; now.tilt -= 9 * DEG; now.lift += 1.2; } }
    const sway = calm ? 0 : 1, turn = now.turn + hand.turn + Math.sin(time * 0.17) * 1.5 * DEG * sway, tilt = clamp(now.tilt + upright * 5 * DEG + hand.tilt + Math.sin(time * 0.23 + 1) * 0.6 * DEG * sway, 2 * DEG, 74 * DEG);
    const far = now.far * hand.far * (1 - push * 0.045) * (upright ? 1.05 + upright * 0.17 : clamp(1.62 / camera.aspect, 0.92, 1.2)), ground = height(now.x, now.z);
    focus.set(now.x, ground + now.lift, now.z);
    camera.position.set(focus.x + Math.sin(turn) * Math.cos(tilt) * far, focus.y + Math.sin(tilt) * far, focus.z + Math.cos(turn) * Math.cos(tilt) * far);
    camera.position.y = Math.max(camera.position.y, height(camera.position.x, camera.position.z) + 0.55);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
  }
  return {
    camera, focus, update, show,
    /** A small lean in when a streak steps up. */
    nudge() { if (!calm) push = 1; },
    cut() { placed = false; special = null; },
    get turn() { return Math.atan2(camera.position.x - focus.x, camera.position.z - focus.z); },
    grab(on: boolean) { hand.held = on; hand.rest = 0; },
    drag(dx: number, dy: number) { hand.turn = clamp(hand.turn - dx * 0.0052, -2.6, 2.6); hand.tilt = clamp(hand.tilt + dy * 0.0036, -0.36, 0.85); hand.rest = 0; },
    zoom(by: number) { hand.far = clamp(hand.far * by, 0.5, 2); hand.rest = 0; },
    home() { hand.rest = 99; hand.turn = Math.atan2(Math.sin(hand.turn), Math.cos(hand.turn)); },
    size(wide: number, tall: number, hidden: number) {
      camera.aspect = wide / tall;
      // An upright picture opens the lens rather than backing away, so the farmer never gets small.
      upright = clamp((1.35 - camera.aspect) / 0.9); camera.fov = 39 + upright * 21;
      // The cards cover the foot of the page, so the middle of the picture sits above them.
      camera.setViewOffset(wide, tall, 0, hidden * (0.3 + upright * 0.04), wide, tall);
    },
  };
}
export type Cam = ReturnType<typeof createCamera>;
