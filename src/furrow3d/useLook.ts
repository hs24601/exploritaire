// Looking around by hand: drag to turn, pinch or roll the wheel to move closer, double-click to come home.
import { useRef, type MouseEvent, type PointerEvent, type WheelEvent } from 'react';

export interface Look { grab(on: boolean): void; drag(dx: number, dy: number): void; zoom(by: number, x?: number, y?: number): void; home(): void }
export function useLook(view: Look | undefined) {
  const held = useRef(new Map<number, { x: number; y: number }>());
  /** Where the fingers are, on average, and how far apart. */
  const hold = () => {
    const all = [...held.current.values()], x = all.reduce((sum, p) => sum + p.x, 0) / all.length, y = all.reduce((sum, p) => sum + p.y, 0) / all.length;
    return { x, y, gap: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 };
  };
  const up = (event: PointerEvent) => { held.current.delete(event.pointerId); if (!held.current.size) view?.grab(false); };
  return {
    onPointerDown(event: PointerEvent) {
      if (event.button > 0 && event.button !== 2) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      held.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      view?.grab(true);
    },
    onPointerMove(event: PointerEvent) {
      if (!held.current.has(event.pointerId)) return;
      const was = hold();
      held.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const now = hold();
      view?.drag(now.x - was.x, now.y - was.y);
      if (was.gap > 20 && now.gap > 20) { const box = event.currentTarget.getBoundingClientRect(); view?.zoom(was.gap / now.gap, now.x - box.left, now.y - box.top); }
    },
    onPointerUp: up, onPointerCancel: up,
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
    onDoubleClick: () => view?.home(),
    onWheel: (event: WheelEvent) => { const box = event.currentTarget.getBoundingClientRect(); view?.zoom(event.deltaY > 0 ? 1.08 : 0.926, event.clientX - box.left, event.clientY - box.top); },
  };
}
