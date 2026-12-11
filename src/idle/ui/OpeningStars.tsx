import { useEffect, useRef, type MouseEvent } from 'react';
import { mountGridTableau, type GridRender } from '../../book/gridTableau.js';
import { createWorldRailAutoPlay } from '../../book/worldRailAutoPlay';
import { isTextEditingTarget } from '../../proto/keyboardInput';
import { createSkyRenderer } from '../../stellar/skyRenderer';
import { createStarfieldMotes, createStarfieldRefraction } from './starfieldRefraction';
import '../../stellar/stellarCombat.css';
import { OPENING_RECEIPTS, type StellarOpening } from '../rules/idle';

export function OpeningStars({ seed, paused, saved, receipts, onCheckpoint }: {
  seed: number;
  paused: boolean;
  saved?: StellarOpening;
  receipts: number;
  onCheckpoint: (checkpoint: StellarOpening) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const start = useRef<(event?: MouseEvent<HTMLButtonElement>) => void>(() => {});
  const latest = useRef({ paused, saved, receipts, onCheckpoint });
  latest.current = { paused, saved, receipts, onCheckpoint };

  useEffect(() => {
    const skyCanvas = canvas.current!;
    const gridStage = stage.current!;
    const gridBoard = board.current!;
    const sky = createSkyRenderer(skyCanvas);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const refract = reduced ? null : createStarfieldRefraction(skyCanvas);
    const motes = reduced ? null : createStarfieldMotes(skyCanvas);
    const controller = new AbortController();
    const signal = controller.signal;
    let count = latest.current.receipts;
    let pending = false;
    let ctrlStartedAt: number | null = null;
    let origin: { x: number; y: number } | null = null;
    let scale = 1;
    let automated = false;
    let frame = 0;
    let lastFrame = 0;
    let lastTick = performance.now();
    let pointer: { x: number; y: number } | null = null;
    let tapTime = -Infinity;
    const cursorNode = cursor.current!;
    const localPoint = (clientX: number, clientY: number) => {
      const bounds = skyCanvas.getBoundingClientRect();
      return { x: clientX - bounds.left, y: clientY - bounds.top };
    };
    const auto = createWorldRailAutoPlay(() => {
      if (latest.current.paused || document.hidden) return 'complete';
      automated = true;
      try {
        if (grid.state.phase === 'pick' && !latest.current.saved) start.current();
        return grid.autoStep(false) ? 'played' : 'complete';
      }
      finally { automated = false; }
    }, .42);
    const paint = (view: GridRender) => {
      scale = view.scale;
      gridBoard.querySelectorAll<HTMLElement>('.card').forEach(node => {
        if (node.dataset.id === view.foundation?.id) node.dataset.foundation = 'true';
        else delete node.dataset.foundation;
      });
      if (pending) {
        pending = false;
        latest.current.onCheckpoint(structuredClone({ state: view.state, cards: view.cards, receipts: count }));
      }
    };
    const grid = mountGridTableau({
      stage: gridStage, board: gridBoard, seed, resume: latest.current.saved,
      denseBackfill: true, stockButton: true, unlimitedStock: true, preferReceiptStock: true,
      opaqueOverlaps: true, padding: 10, minScale: .12,
      paused: () => latest.current.paused || count >= OPENING_RECEIPTS,
      onRender: paint,
      onCard(card, kind) {
        if (!automated) auto.stop();
        const now = performance.now();
        const rect = gridBoard.querySelector<HTMLElement>(`[data-id="${CSS.escape(card.id)}"]`)?.getBoundingClientRect();
        const from = rect && localPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        if (kind === 'start') sky.startChain(card.rank, now, reduced ? undefined : origin ?? from);
        if (kind === 'play') count++;
        if (kind === 'stock') sky.settle(null, null, { x: 0, y: 0 }, now);
        pending = true;
      },
    });
    start.current = event => {
      if (latest.current.paused || grid.state.phase !== 'pick') return;
      const bounds = skyCanvas.getBoundingClientRect();
      const clientX = event?.detail ? event.clientX : bounds.x + bounds.width / 2;
      const clientY = event?.detail ? event.clientY : bounds.y + bounds.height / 2;
      origin = localPoint(clientX, clientY);
      const closest = [...gridBoard.querySelectorAll<HTMLElement>('.card.pickable')].reduce<{
        id: string; distance: number;
      } | null>((best, card) => {
        const b = card.getBoundingClientRect();
        const distance = Math.hypot(clientX - b.x - b.width / 2, clientY - b.y - b.height / 2);
        return !best || distance < best.distance ? { id: card.dataset.id!, distance } : best;
      }, null);
      if (!closest) return;
      gridBoard.dataset.dealing = '';
      const activated = grid.activate(closest.id);
      if (!activated) {
        delete gridBoard.dataset.dealing;
        return;
      }
      const now = performance.now();
      if (!reduced) {
        tapTime = now;
        gridBoard.querySelectorAll<HTMLElement>('.card:not(.gone)').forEach(card => {
          const b = card.getBoundingClientRect();
          const dx = clientX - b.x - b.width / 2;
          const dy = clientY - b.y - b.height / 2;
          card.animate([{ translate: `${dx / scale}px ${dy / scale}px`, opacity: 0 },
            { translate: '0 0', opacity: 1 }], {
            duration: 430, delay: Math.min(340, Math.hypot(dx, dy) * .7), easing: 'cubic-bezier(.18,.75,.25,1)', fill: 'backwards',
          });
        });
      }
      delete gridBoard.dataset.dealing;
    };
    const resize = () => {
      sky.resize(true);
      const w = skyCanvas.clientWidth, h = skyCanvas.clientHeight;
      sky.setLayout({ chart: { x: w * .14, y: h * .13, w: w * .72, h: h * .12 },
        foe: { x: 0, y: 0, r: 0 }, hero: { x: w / 2, y: h / 2 } });
      sky.frame(performance.now());
    };
    const observer = new ResizeObserver(resize);
    observer.observe(skyCanvas);
    resize();
    const tapSurface = skyCanvas.parentElement!;
    tapSurface.addEventListener('pointermove', event => {
      if (event.pointerType === 'mouse' && !latest.current.saved && !latest.current.paused) {
        pointer = localPoint(event.clientX, event.clientY);
      }
    }, { signal });
    tapSurface.addEventListener('pointerleave', () => {
      pointer = null;
      cursorNode.style.opacity = '0';
    }, { signal });
    const tick = (now: number) => {
      if (!auto.held || ctrlStartedAt === null) {
        ctrlStartedAt = null;
        auto.update(Math.min(.05, (now - lastTick) / 1000));
      } else if (now - ctrlStartedAt >= 280) {
        // Let a browser shortcut cancel Ctrl before playing the first card.
        auto.update((now - ctrlStartedAt) / 1000);
        ctrlStartedAt = null;
      }
      lastTick = now;
      if (!document.hidden && now - lastFrame >= 32) {
        if (pointer && !latest.current.saved && !latest.current.paused) {
          cursorNode.style.translate = `${pointer.x}px ${pointer.y}px`;
          cursorNode.style.opacity = '1';
        } else if (cursorNode.style.opacity !== '0') cursorNode.style.opacity = '0';
        sky.frame(now);
        if (pointer && !latest.current.saved && !latest.current.paused) {
          refract?.(pointer, now * .009);
          motes?.(pointer, Math.min(.08, (now - lastFrame) / 1000));
        }
        const tapAge = now - tapTime;
        if (origin && tapAge < 650) refract?.(origin, tapAge * .018, 1.6 * (1 - tapAge / 650));
        lastFrame = now;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const ctrlOwner = (event: KeyboardEvent) =>
      event.code === 'ControlLeft' || event.code === 'ControlRight' ? event.code
        : event.key === 'Control' ? 'Control' : null;
    window.addEventListener('keydown', event => {
      const owner = ctrlOwner(event);
      if (!owner) { if (auto.held) auto.stop(); return; }
      if (latest.current.paused || event.repeat || event.altKey || event.metaKey || event.shiftKey
        || event.isComposing || isTextEditingTarget(event.target)) return;
      event.preventDefault();
      if (!auto.held) ctrlStartedAt = performance.now();
      auto.press(owner);
    }, { signal, capture: true });
    window.addEventListener('keyup', event => {
      const owner = ctrlOwner(event);
      if (owner) auto.release(owner);
    }, { signal, capture: true });
    window.addEventListener('pointerdown', event => {
      if (!(event.target as Element | null)?.closest?.('[data-auto-solve]')) auto.stop();
    }, { signal, capture: true });
    window.addEventListener('blur', auto.stop, { signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) auto.stop(); }, { signal });
    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
      observer.disconnect();
      grid.dispose();
    };
  }, [seed]);

  return (
    <div className="stellar il-stellar" data-started={!!saved} data-active={!paused} data-quality="low">
      <canvas ref={canvas} className="stellar-sky" aria-hidden="true" />
      <div ref={cursor} className="il-starfield-cursor" aria-hidden="true" />
      <div ref={stage} className="stellar-stage" aria-label="Stellar tableau" inert={paused}>
        <div ref={board} className="stellar-board" />
      </div>
      {!saved && !paused && <button type="button" className="il-starfield-tap" aria-label="Tap the starfield to deal"
        onClick={event => start.current(event)}>
        <svg viewBox="0 0 40 46" width="40" height="46" aria-hidden="true">
          <path d="M14 22V10a4 4 0 0 1 8 0v11l2-2c2-1 4 0 5 2 4-1 6 2 6 5v5c0 8-5 13-12 13h-3c-4 0-7-2-9-5l-6-9a4 4 0 0 1 6-5l3 3" />
          <path d="M7 14l-3-3M30 12l3-3M18 3V1" />
        </svg>
      </button>}
      {saved && <div className="il-stellar-count" role="status">
        {receipts >= OPENING_RECEIPTS ? 'First iteration complete' : `${receipts} / ${OPENING_RECEIPTS} receipts`}
      </div>}
    </div>
  );
}
