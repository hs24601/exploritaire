import { useEffect, useRef, type RefObject } from 'react';
import { createFireballPaint } from '../../book/fireballPaint';
import { createSpellPaintTransfer } from '../../book/spellPaintTransfer';
import { CIR_CONSTELLATION_ART, OPENING_RECEIPTS } from '../rules/idle';

// Registered landmarks in the supplied 512px painting, winding around the phoenix silhouette.
export const CIR_STARS = [
  [410, 360], [441, 391], [391, 406], [350, 431], [293, 441], [253, 481],
  [226, 454], [240, 399], [205, 369], [175, 325], [122, 284], [85, 217],
  [69, 151], [80, 88], [123, 131], [165, 104], [195, 148], [228, 128],
  [300, 211], [323, 270], [370, 174], [411, 134],
] as const;
const INK_MASK = `${import.meta.env.BASE_URL}assets/runtime/book/paint/ink-transition-sprite.png`;
type Rect = { x: number; y: number; width: number; height: number };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function square(x: number, y: number, size: number): Rect {
  return { x: x - size / 2, y: y - size / 2, width: size, height: size };
}

export function CirConstellation({ receipts, restored, hand, onImprinted }: {
  receipts: number; restored: boolean;
  hand: RefObject<HTMLDivElement | null>; onImprinted: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ receipts, onImprinted });
  live.current = { receipts, onImprinted };

  useEffect(() => {
    const surface = canvas.current!;
    const ctx = surface.getContext('2d');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!ctx) { live.current.onImprinted(); return; }
    const paint = createFireballPaint(CIR_CONSTELLATION_ART, INK_MASK);
    const transfer = createSpellPaintTransfer();
    const arrivals = CIR_STARS.map(() => -Infinity);
    let frame = 0, last = 0, shown = 0, finalAt = 0, revealed = false, dirty = true;
    let lastPhase = '';
    void paint.loaded.then(() => { dirty = true; });
    let width = 0, height = 0, dpr = 1;
    const resize = () => {
      const bounds = surface.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      surface.width = Math.round(width * dpr);
      surface.height = Math.round(height * dpr);
      dirty = true;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(surface);
    resize();

    const sparkle = (x: number, y: number, radius: number, alpha: number, cross = false) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#fff0bc';
      ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
      if (cross) {
        ctx.fillRect(x - radius * 3, y - .45, radius * 6, .9);
        ctx.fillRect(x - .45, y - radius * 3, .9, radius * 6);
      }
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 32 || document.hidden) return;
      const dt = last ? Math.min(.18, (now - last) / 1000) : 0;
      last = now;
      const { receipts: earned } = live.current;
      const lit = Math.min(CIR_STARS.length, earned);
      if (!dirty && lit === shown && (revealed || (lit < OPENING_RECEIPTS && now - arrivals[lit - 1] > 850))) return;
      dirty = false;
      if (shown !== lit) {
        for (; shown < lit; shown++) arrivals[shown] = reduced || restored ? -Infinity : now;
        surface.dataset.lit = String(lit);
      }
      if (!lit) return;
      if (lit === OPENING_RECEIPTS && !finalAt) {
        finalAt = now;
        transfer.receipt();
        transfer.exhausted();
      }
      const completeNow = restored || reduced || !!paint.error || (!paint.ready && !!finalAt && now - finalAt > 8500);
      transfer.update(dt, completeNow || (paint.ready && now - finalAt > 260), completeNow);
      const state = transfer.state;
      if (lastPhase !== state.phase) surface.dataset.paintPhase = lastPhase = state.phase;
      if (!revealed && state.phase === 'complete') {
        revealed = true;
        live.current.onImprinted();
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const compact = width < 760;
      const previewSize = Math.min(width * (compact ? .64 : .28), height * (compact ? .29 : .47), 445);
      const finished = lit === OPENING_RECEIPTS;
      const zoom = reduced || restored ? Number(finished) : Math.max(0, Math.min(1, (now - finalAt) / 850)) * Number(finished);
      const size = mix(previewSize, Math.min(width * .82, height * .7, 640), zoom);
      const source = square(mix(compact ? width / 2 : width - previewSize / 2 - 15, width / 2, zoom),
        mix(compact ? previewSize / 2 : height * .37, height * .43, zoom), size);
      const bounds = hand.current?.querySelector('.il-kin-card-art')?.getBoundingClientRect();
      const destination = bounds ? square(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2,
        Math.min(bounds.width, bounds.height)) : square(width / 2, height - 96, 92);

      if (state.phase === 'sky-etch' || state.phase === 'sky-paint') paint.draw(ctx, source, state.skyStroke, state.skyFill);
      else if (!finished) paint.draw(ctx, source, lit / CIR_STARS.length * .38, 0);

      const fading = state.phase === 'transfer' ? mix(1, .23, state.progress) :
        revealed || state.phase === 'card-etch' || state.phase === 'card-paint' ? .23 : 1;
      const points = CIR_STARS.map(([x, y]) => [source.x + x / 512 * size, source.y + y / 512 * size]);
      ctx.beginPath();
      points.slice(0, lit).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      if (finished) ctx.closePath();
      ctx.strokeStyle = `rgba(255,176,87,${.5 * fading})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      ctx.shadowColor = '#ff9a42';
      ctx.shadowBlur = 12;
      for (const [index, [x, y]] of points.entries()) {
        if (index >= lit) continue;
        const age = (now - arrivals[index]) / 760;
        sparkle(x, y, index === 0 ? 2.5 : 1.6, fading, true);
        if (age < 1) for (let ray = 0; ray < 8; ray++) {
          const angle = index * 2.4 + ray * .785;
          const distance = age * (12 + ray * 4);
          sparkle(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, 1 + ray % 3 * .4, 1 - age, ray % 3 === 0);
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowBlur = 0;

      if (state.phase === 'transfer') {
        const t = state.progress, eased = t * t * (3 - 2 * t);
        const flight = square(mix(source.x + size / 2, destination.x + destination.width / 2, eased),
          mix(source.y + size / 2, destination.y + destination.height / 2, eased) - Math.sin(t * Math.PI) * 72,
          mix(size, destination.width, eased));
        ctx.globalAlpha = 1 - t * .25;
        paint.draw(ctx, flight, 1, 1);
        const [endX, endY] = [destination.x + destination.width / 2, destination.y + destination.height / 2];
        ctx.globalCompositeOperation = 'lighter';
        ctx.shadowBlur = 11;
        for (let j = 0; j < 110; j++) {
          const [x, y] = points[j % CIR_STARS.length];
          const step = Math.max(0, Math.min(1, (t - j / 110 * .23) / .77));
          const swirl = Math.sin(step * Math.PI) * (18 + j % 9 * 5);
          const angle = j * 2.4 + step * 8;
          sparkle(mix(x, endX, step) + Math.cos(angle) * swirl, mix(y, endY, step) + Math.sin(angle) * swirl,
            .7 + j % 5 * .45, (1 - step * .65) * Math.min(1, t * 8), j % 5 === 0);
        }
      } else if (state.phase === 'card-etch' || state.phase === 'card-paint') {
        ctx.globalAlpha = 1;
        paint.draw(ctx, destination, state.cardStroke, state.cardFill);
        ctx.globalCompositeOperation = 'lighter';
        ctx.shadowBlur = 12;
        const t = state.phase === 'card-etch' ? state.progress * .4 : .4 + state.progress * .6;
        for (let j = 0; j < 44; j++) {
          const radius = destination.width * (.35 + t * .95) * (1 + j % 5 * .07);
          const angle = j * 2.4 + t;
          sparkle(destination.x + destination.width / 2 + Math.cos(angle) * radius,
            destination.y + destination.height / 2 + Math.sin(angle) * radius, .8 + j % 4 * .46, (1 - t) * .85, j % 4 === 0);
        }
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); paint.dispose(); };
  }, [hand, restored]);

  return <canvas ref={canvas} className="il-cir-constellation" aria-hidden="true" />;
}
