import { useEffect, useRef } from 'react';
import { createWorldRailAutoPlay } from '../book/worldRailAutoPlay';
import { isTextEditingTarget } from '../proto/keyboardInput';
import { planSeamlessReceipts } from './autoSolve';
import type { Game } from './game';

const isCtrl = (event: KeyboardEvent) => event.code === 'ControlLeft' || event.code === 'ControlRight';

/** Same tap/hold ownership and pacing as Idle and Village, using ordinary receipts. */
export function useAutoSolve(game: Game, blocked: boolean, play: (column: number) => void, waiting = false) {
  const live = useRef({ game, blocked, play, waiting });
  live.current = { game, blocked, play, waiting };
  const control = useRef<ReturnType<typeof createWorldRailAutoPlay> | null>(null);
  const pressedAt = useRef(0);
  const heldStarted = useRef(false);
  useEffect(() => {
    const auto = createWorldRailAutoPlay(() => {
      if (live.current.blocked) return 'complete';
      if (live.current.waiting) return 'waiting';
      const [column] = planSeamlessReceipts(live.current.game);
      if (column === undefined) return 'complete';
      live.current.play(column);
      return 'played';
    }, .18);
    control.current = auto;
    let last = performance.now();
    const down = (event: KeyboardEvent) => {
      if (!isCtrl(event)) { auto.stop(); return; }
      if (event.repeat || event.altKey || event.shiftKey || event.metaKey || event.isComposing ||
        isTextEditingTarget(event.target) || live.current.blocked) return;
      if (!auto.held) { pressedAt.current = performance.now(); heldStarted.current = false; }
      auto.press(event.code);
    };
    const up = (event: KeyboardEvent) => { if (isCtrl(event)) auto.release(event.code); };
    const cancel = () => auto.stop();
    const manual = (event: PointerEvent) => {
      if (!(event.target as Element | null)?.closest?.('[data-auto-solve]')) cancel();
    };
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = (now - last) / 1000;
      last = now;
      if (auto.mode === 'idle' && !auto.held) { heldStarted.current = false; return; }
      if (live.current.blocked || document.hidden || isTextEditingTarget(document.activeElement)) { cancel(); return; }
      if (auto.held && !heldStarted.current) {
        // Preserve Ctrl chords by waiting before the first held receipt.
        if (now - pressedAt.current < 280) return;
        heldStarted.current = true;
        auto.update((now - pressedAt.current) / 1000);
      } else auto.update(delta);
    }, 25);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', cancel);
    window.addEventListener('pointerdown', manual, true);
    document.addEventListener('visibilitychange', cancel);
    return () => {
      clearInterval(timer);
      cancel();
      control.current = null;
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('pointerdown', manual, true);
      document.removeEventListener('visibilitychange', cancel);
    };
  }, []);
  return {
    press: (owner: string) => {
      if (!control.current || live.current.blocked) return;
      if (!control.current.held) { pressedAt.current = performance.now(); heldStarted.current = false; }
      control.current.press(owner);
    },
    release: (owner: string) => control.current?.release(owner),
    stop: () => control.current?.stop(),
  };
}
