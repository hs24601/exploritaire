// Ctrl auto-solve (GAME.md standing rule, 2026-11-25): tap either Ctrl to play exactly the
// first receipt of the best known legal sequence; hold it to keep replanning and playing until
// the last Ctrl is released or legal moves run out. The Auto button does the same for touch.
// Receipts go through the ordinary play path (with their flight). Stock draws stay manual.
// Manual input, focus loss and a hidden tab stop it.
import { useEffect, useRef } from 'react';
import { createWorldRailAutoPlay } from '../../book/worldRailAutoPlay';
import { isTextEditingTarget } from '../../proto/keyboardInput';
import { planReceipts, type IdleState, type Receipt } from '../rules/idle';

const isCtrl = (event: KeyboardEvent) => event.code === 'ControlLeft' || event.code === 'ControlRight';
type Auto = ReturnType<typeof createWorldRailAutoPlay>;

export interface AutoControl { press: (owner: string) => void; release: (owner: string) => void }

export function useIdleAutoSolve(state: IdleState, blocked: boolean, play: (m: Receipt) => void): AutoControl {
  const live = useRef({ state, blocked, play });
  live.current = { state, blocked, play };
  const auto = useRef<Auto | null>(null);
  const pressedAt = useRef(0);

  useEffect(() => {
    const a = createWorldRailAutoPlay(() => {
      if (live.current.blocked) return 'complete';
      const [move] = planReceipts(live.current.state);
      if (!move) return 'complete';
      live.current.play(move);
      return 'played';
    }, .18);
    auto.current = a;
    let last = performance.now();
    let heldStarted = false;
    const down = (event: KeyboardEvent) => {
      if (!isCtrl(event)) { if (a.held) a.stop(); return; }
      if (event.repeat || event.altKey || event.shiftKey || event.metaKey || event.isComposing || isTextEditingTarget(event.target) || live.current.blocked) return;
      if (!a.held) { pressedAt.current = performance.now(); heldStarted = false; }
      a.press(event.code);
    };
    const up = (event: KeyboardEvent) => { if (isCtrl(event)) a.release(event.code); };
    const cancel = () => a.stop();
    const manual = (event: PointerEvent) => { if (!(event.target as Element | null)?.closest?.('[data-auto-solve]')) a.stop(); };
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = (now - last) / 1000;
      last = now;
      if (a.mode === 'idle' && !a.held) { heldStarted = false; return; }
      if (live.current.blocked || document.hidden) { cancel(); return; }
      if (a.held && !heldStarted) {
        // Wait briefly in case Ctrl is the start of a browser shortcut.
        if (now - pressedAt.current < 280) return;
        heldStarted = true;
        a.update((now - pressedAt.current) / 1000);
      } else a.update(delta);
    }, 25);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', cancel);
    window.addEventListener('pointerdown', manual, true);
    document.addEventListener('visibilitychange', cancel);
    return () => {
      clearInterval(timer);
      cancel();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('pointerdown', manual, true);
      document.removeEventListener('visibilitychange', cancel);
    };
  }, []);

  return {
    press: owner => { if (!auto.current || live.current.blocked) return; if (!auto.current.held) pressedAt.current = performance.now(); auto.current.press(owner); },
    release: owner => auto.current?.release(owner),
  };
}
