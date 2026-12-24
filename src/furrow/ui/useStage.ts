// Moves the farmer, Banks and the camera. Cards can arrive faster than feet, so each walker keeps a
// queue of tiles and hurries to use it up. Nothing here changes the game.
import { useLayoutEffect, useRef, type RefObject } from 'react';
import { HOME, TALL, WIDE, type Tile } from '../rules/data';

export interface Walker { x: number; y: number; queue: Tile[]; look: Tile | null; heading: number; flip: boolean; walking: boolean }
const walker = (): Walker => ({ x: HOME[0], y: HOME[1], queue: [], look: null, heading: 0, flip: false, walking: false });
export interface Scene { hero: Walker; mate: Walker; night: boolean; cam: { x: number; y: number } | null; wake: () => void; place: (at: Tile, mate: Tile | null) => void }

/** Columns of a walking sheet: S, SE, E, NE, N. Westward headings mirror the eastward ones. */
function face(w: Walker, dx: number, dy: number) {
  if (Math.hypot(dx, dy) < 0.01) return;
  const turn = Math.round(Math.atan2(Math.abs(dx), dy) / (Math.PI / 4));
  w.heading = Math.min(4, turn);
  if (dx) w.flip = dx < 0;
}
/** Tiles a second: an easy walk, faster when more ground is waiting. */
function advance(w: Walker, dt: number) {
  let left = 0, from: Tile = [w.x, w.y];
  for (const tile of w.queue) { left += Math.hypot(tile[0] - from[0], tile[1] - from[1]); from = tile; }
  let go = Math.max(6, left / 0.42) * dt;
  w.walking = left > 0.02;
  while (go > 0 && w.queue.length) {
    const [tx, ty] = w.queue[0], dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
    if (d <= go) { w.x = tx; w.y = ty; w.queue.shift(); go -= d; if (d > 0.02) face(w, dx, dy); continue; }
    w.x += (dx / d) * go; w.y += (dy / d) * go; go = 0;
    face(w, dx, dy);
  }
  if (!w.queue.length && w.look) face(w, w.look[0] - w.x, w.look[1] - w.y);
}

export function useStage(host: RefObject<HTMLElement | null>, world: RefObject<HTMLElement | null>, hero: RefObject<HTMLElement | null>, mate: RefObject<HTMLElement | null>) {
  const scene = useRef<Scene>(null as unknown as Scene);
  scene.current ??= { hero: walker(), mate: walker(), night: false, cam: null, wake: () => {}, place: () => {} };
  // Runs before the page's own layout effect, which places both walkers on the first frame.
  useLayoutEffect(() => {
    const s = scene.current;
    let frame = 0, last = 0;
    const paint = (el: HTMLElement | null, w: Walker, tile: number) => {
      if (!el) return;
      el.style.transform = `translate3d(${(w.x + 0.5) * tile}px, ${(w.y + 0.86) * tile}px, 0)`;
      el.style.zIndex = String(Math.round(w.y * 10) + 14);
      el.style.setProperty('--heading', String(w.heading));
      el.classList.toggle('is-walking', w.walking);
      el.classList.toggle('is-west', w.flip);
    };
    const tick = (time: number) => {
      const dt = Math.min(0.05, last ? (time - last) / 1000 : 0.016);
      last = time;
      const view = host.current, land = world.current;
      if (!view || !land) return;
      const tile = land.offsetWidth / WIDE, wide = view.clientWidth, tall = view.clientHeight;
      advance(s.hero, dt);
      advance(s.mate, dt);
      paint(hero.current, s.hero, tile);
      paint(mate.current, s.mate, tile);
      // Asleep, the view settles between the den and the field so the crops can be seen growing.
      const focus = s.night ? { x: 12, y: 5.6 } : { x: s.hero.x + 0.5, y: s.hero.y };
      const clamp = (n: number, room: number) => Math.min(0, Math.max(room, n));
      const to = { x: clamp(wide / 2 - focus.x * tile, wide - WIDE * tile), y: clamp(tall * 0.56 - focus.y * tile, tall - TALL * tile) };
      const near = s.cam && Math.hypot(to.x - s.cam.x, to.y - s.cam.y) < 0.4;
      const ease = 1 - Math.exp(-dt * 3.6);
      s.cam = !s.cam || near ? to : { x: s.cam.x + (to.x - s.cam.x) * ease, y: s.cam.y + (to.y - s.cam.y) * ease };
      land.style.transform = `translate3d(${s.cam.x}px, ${s.cam.y}px, 0)`;
      frame = near && !s.hero.walking && !s.mate.walking ? 0 : requestAnimationFrame(tick);
    };
    s.wake = () => { if (!frame) { last = 0; frame = requestAnimationFrame(tick); } };
    s.place = (at, beside) => {
      Object.assign(s.hero, { x: at[0], y: at[1], queue: [] });
      if (beside) Object.assign(s.mate, { x: beside[0], y: beside[1], queue: [] });
      s.cam = null;
      s.wake();
    };
    s.wake();
    const resized = () => { s.cam = null; s.wake(); };
    const watch = new ResizeObserver(resized);
    if (host.current) watch.observe(host.current);
    return () => { cancelAnimationFrame(frame); frame = 0; watch.disconnect(); s.wake = () => {}; };
  }, [host, world, hero, mate]);
  return scene;
}
