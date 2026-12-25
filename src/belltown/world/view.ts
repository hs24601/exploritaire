// The town's camera: it hangs over the green, takes in as much as has been built, and leans toward whatever has just gone up.
import * as THREE from 'three';
import { height } from '../../furrow3d/engine/land';
import { clamp } from '../../furrow3d/engine/noise';
import { CENTRE, LOTS } from '../rules/data';

interface Shot { x: number; z: number; turn: number; tilt: number; far: number; lift: number }
const DEG = Math.PI / 180;
/** Room round a lot's middle that has to show while a plan looks for a place. */
const LOT_ROOM = 1.5;

export function createView(calm: boolean) {
  const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.5, 420);
  camera.layers.enable(1); camera.layers.enable(2);
  const now: Shot = { x: CENTRE[0], z: CENTRE[1], turn: 0, tilt: 30 * DEG, far: 18, lift: 0.8 }, hand = { turn: 0, tilt: 0, far: 1, x: 0, z: 0 };
  const focus = new THREE.Vector3(), ray = new THREE.Raycaster(), dot = new THREE.Vector2(), hit = new THREE.Vector3(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let push = 0, special: { shot: Shot; left: number; spin: number } | null = null, placed = false, first = true, upright = 0, wide = 2, tall = 2, plan = 0, held = false, still = 0;
  const whole: Shot = { x: CENTRE[0], z: CENTRE[1], turn: 0, tilt: 48 * DEG, far: 27, lift: 0 };

  /** Moves the shot used for planning just far enough off that every lot lies between the head of the page and the cards. */
  function fit(top: number, bottom: number) {
    const eye = camera.clone(), spots = LOTS.flatMap(({ at: [x, z] }) => [[x - LOT_ROOM, z], [x + LOT_ROOM, z], [x, z - LOT_ROOM], [x, z + LOT_ROOM]]);
    whole.tilt = (48 + upright * 12) * DEG;
    for (whole.far = 18; whole.far < 70; whole.far += 1) {
      const reach = whole.far * distance();
      eye.position.set(CENTRE[0], Math.sin(whole.tilt) * reach, CENTRE[1] + Math.cos(whole.tilt) * reach); eye.lookAt(CENTRE[0], 0, CENTRE[1]); eye.updateMatrixWorld();
      // Sliding the camera along the green barely changes the picture's size, so one try tells how far to slide.
      const fits: number[] = [];
      for (let slide = -20; slide <= 20; slide += 0.5) if (spots.every(([x, z]) => { hit.set(x, height(x, z), z - slide).project(eye); const px = (hit.x + 1) / 2 * wide, py = (1 - hit.y) / 2 * tall; return px > 6 && px < wide - 6 && py > top && py < bottom; })) fits.push(slide);
      if (fits.length) { whole.z = CENTRE[1] + fits[fits.length >> 1]; return; }
    }
  }
  const distance = () => upright ? 1 + upright * 0.1 : clamp(1.62 / camera.aspect, 0.92, 1.15);
  /** Where on the ground a point of the page lies. */
  function ground(x: number, y: number): THREE.Vector3 | null {
    ray.setFromCamera(dot.set((x / wide) * 2 - 1, 1 - (y / tall) * 2), camera);
    return ray.ray.intersectPlane(floor, hit);
  }
  return {
    camera, focus, ground,
    /** size: how far from the green the town reaches, or nothing when there is only a camp. planning: a plan is in hand, so hold still over the whole of it. */
    update(dt: number, time: number, size: number, planning: boolean, night: boolean) {
      const roomy = size ? Math.max(8, size + 1.4) : 1.5;
      let want: Shot = planning ? whole
        : night ? { x: CENTRE[0], z: CENTRE[1] + 0.6, turn: Math.sin(time * 0.05) * 10 * DEG, tilt: 17 * DEG, far: 15.5, lift: 1.5 }
          // Hero alone stays in the picture between the fallen tree and the bell, on a narrow page too.
          : { x: CENTRE[0] - (size ? 0 : 1.7 + upright * 1.5), z: CENTRE[1] + 0.8, turn: Math.sin(time * 0.045) * 9 * DEG, tilt: 29 * DEG, far: 12.5 + roomy * 0.86 + (size ? 0 : upright * 3), lift: 0.7 };
      let ease = planning ? 4 : 1.5;
      if (special && !planning) { special.left -= dt; special.shot.turn += special.spin * dt; if (special.left <= 0) special = null; else { want = special.shot; ease = 2; } }
      still = held ? 0 : still + dt;
      // Left alone for a while, a turned or tilted view eases home. How close you stand is yours to keep.
      if (still > 9) { const k = 1 - Math.exp(-dt * 0.3); hand.turn -= hand.turn * k; hand.tilt -= hand.tilt * k; }
      plan += ((planning ? 1 : 0) - plan) * (1 - Math.exp(-dt * 5));
      push = Math.max(0, push - dt * 1.7);
      const k = placed ? 1 - Math.exp(-dt * ease) : 1;
      placed = true;
      for (const key of ['x', 'z', 'turn', 'tilt', 'far', 'lift'] as const) now[key] += (want[key] - now[key]) * k;
      if (first) { first = false; if (!calm) { now.far += 9; now.tilt -= 12 * DEG; now.lift += 1.5; } }
      const own = 1 - plan, sway = calm ? 0 : own, turn = now.turn + hand.turn * own + Math.sin(time * 0.13) * 1.2 * DEG * sway, tilt = clamp(now.tilt + hand.tilt * own + upright * 4 * DEG * own + Math.sin(time * 0.19 + 1) * 0.5 * DEG * sway, 5 * DEG, 80 * DEG);
      const near = 1 + (hand.far - 1) * own, far = now.far * near * (1 - push * 0.03) * distance();
      focus.set(now.x + hand.x * own, 0, now.z + hand.z * own); focus.y = height(focus.x, focus.z) * 0.5 + now.lift;
      camera.position.set(focus.x + Math.sin(turn) * Math.cos(tilt) * far, focus.y + Math.sin(tilt) * far, focus.z + Math.cos(turn) * Math.cos(tilt) * far);
      camera.position.y = Math.max(camera.position.y, height(camera.position.x, camera.position.z) + 0.8);
      camera.lookAt(focus); camera.updateMatrixWorld();
    },
    show(shot: Partial<Shot> & { x: number; z: number }, seconds: number, spin = 0) { if (!calm) special = { shot: { turn: 0, tilt: 20 * DEG, far: 12, lift: 1, ...shot }, left: seconds, spin }; },
    get busy() { return !!special; },
    nudge() { if (!calm) push = 1; },
    cut() { placed = false; special = null; },
    get turn() { return Math.atan2(camera.position.x - focus.x, camera.position.z - focus.z); },
    grab(on: boolean) { held = on; if (on) special = null; },
    drag(dx: number, dy: number) { hand.turn = Math.atan2(Math.sin(hand.turn - dx * 0.005), Math.cos(hand.turn - dx * 0.005)); hand.tilt = clamp(hand.tilt + dy * 0.0036, -0.42, 0.8); still = 0; },
    /** Closing in goes toward the spot under the pointer; backing off drifts home to the green. */
    zoom(by: number, x?: number, y?: number) {
      const was = hand.far; hand.far = clamp(hand.far * by, 0.42, 1.45); still = 0;
      const spot = by < 1 && x !== undefined && y !== undefined ? ground(x, y) : null;
      if (spot) { const k = 1 - hand.far / was; hand.x += (spot.x - focus.x) * k; hand.z += (spot.z - focus.z) * k; } else if (by > 1) { const k = clamp((hand.far - 0.42) / 0.58) < 1 ? 1 - 0.75 * (by - 1) * 1.6 : 0; hand.x *= k; hand.z *= k; }
      const off = Math.hypot(hand.x, hand.z); if (off > 11) { hand.x *= 11 / off; hand.z *= 11 / off; }
    },
    home() { hand.turn = hand.tilt = hand.x = hand.z = 0; hand.far = 1; },
    /** top: the page head's height. hidden: how much the cards cover at the foot. */
    size(w: number, h: number, hidden: number, top: number) {
      wide = w; tall = h; camera.aspect = w / h;
      upright = clamp((1.35 - camera.aspect) / 0.9); camera.fov = 36 + upright * 22;
      camera.setViewOffset(w, h, 0, hidden * (0.36 + upright * 0.08), w, h);
      fit(top, h - hidden);
    },
  };
}
