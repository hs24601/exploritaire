import { useEffect, useRef } from 'react';
import { createWorldRailAutoPlay } from '../../book/worldRailAutoPlay';
import { isTextEditingTarget } from '../../proto/keyboardInput';
import type { Game } from '../rules/game';
import { plan } from '../rules/solver';

const isCtrl = (event: KeyboardEvent) => event.code === 'ControlLeft' || event.code === 'ControlRight';
/** Ctrl or the Auto button: a tap plays one card, a hold keeps playing. It only ever plays cards, so it can't spend stamina or end anything. */
export function useAuto(live: () => Game, send: (column: number, seat: number) => void, blocked: boolean, waiting: () => boolean) {
  const now = useRef({ live, send, blocked, waiting });
  now.current = { live, send, blocked, waiting };
  const control = useRef<ReturnType<typeof createWorldRailAutoPlay> | null>(null);
  useEffect(() => {
    const auto = createWorldRailAutoPlay(() => {
      if (now.current.blocked) return 'complete';
      if (now.current.waiting()) return 'waiting';
      const next = plan(now.current.live());
      if (!next) return 'complete';
      now.current.send(next.play.column, next.play.seat);
      return 'played';
    }, 0.16);
    control.current = auto;
    let last = performance.now();
    const down = (event: KeyboardEvent) => {
      if (!isCtrl(event)) { auto.stop(); return; }
      if (event.repeat || event.altKey || event.shiftKey || event.metaKey || isTextEditingTarget(event.target) || now.current.blocked) return;
      auto.press(event.code);
    };
    const up = (event: KeyboardEvent) => { if (isCtrl(event)) auto.release(event.code); };
    const stop = () => auto.stop();
    const manual = (event: PointerEvent) => { if (!(event.target as Element | null)?.closest?.('[data-auto-solve]')) stop(); };
    const timer = window.setInterval(() => {
      const at = performance.now(), passed = (at - last) / 1000;
      last = at;
      if (now.current.blocked || document.hidden) { if (auto.held || auto.mode !== 'idle') stop(); return; }
      auto.update(passed);
    }, 25);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', stop);
    window.addEventListener('pointerdown', manual, true);
    return () => {
      clearInterval(timer);
      stop();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', stop);
      window.removeEventListener('pointerdown', manual, true);
    };
  }, []);
  return { press: (owner: string) => { if (!now.current.blocked) control.current?.press(owner); }, release: (owner: string) => control.current?.release(owner) };
}
