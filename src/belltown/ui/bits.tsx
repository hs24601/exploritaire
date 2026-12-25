// Pictures and small pieces of Belltown's page.
import { useEffect, useRef, type ReactNode } from 'react';
import { Art } from '../../furrow/ui/bits';
import type { Good, Kind, Trade } from '../rules/data';

const BASE = `${import.meta.env.BASE_URL}assets/runtime/`;
/** Each plan's picture is taken from the building itself (tools/belltown-art-playwright.cjs). */
export const PlanArt = ({ kind }: { kind: Kind | 'great' }) => <img src={`${BASE}belltown/v1/${kind}.webp`} alt="" draggable={false} />;
export const GOOD_NAMES: Record<Good, string> = { food: 'Food', wood: 'Wood', stone: 'Stone' };
export const GoodArt = ({ good }: { good: Good }) => <Art name={good === 'food' ? 'basket' : `h:${good}`} />;

export const TRADE_NAMES: Record<Trade, string> = { food: 'food', wood: 'wood', stone: 'stone', build: 'building' };
export const TradeArt = ({ trade }: { trade: Trade }) => (trade === 'build' ? <Art name="hammer" /> : <GoodArt good={trade} />);

type Glyph = 'bell' | 'folk' | 'bed' | 'wild' | 'plan';
const PATHS: Record<Glyph, ReactNode> = {
  bell: <><path d="M12 3a1.6 1.6 0 0 1 1.6 1.6c2.9.8 4.2 3.2 4.4 6.4.2 3 .8 4.3 2 5.5H4c1.2-1.2 1.8-2.5 2-5.5.2-3.2 1.5-5.6 4.4-6.4A1.6 1.6 0 0 1 12 3z" fill="currentColor" stroke="none" /><path d="M9.8 19a2.3 2.3 0 0 0 4.4 0z" fill="currentColor" stroke="none" /></>,
  folk: <path d="M12 12.5c2.6 0 4.5-2 4.5-4.7 0-1-.2-2.4-.6-4.3l-2.3 1.7a6 6 0 0 0-3.2 0L8.1 3.5c-.4 1.9-.6 3.3-.6 4.3 0 2.7 1.9 4.7 4.5 4.7zM4.5 21c.3-4.3 3.4-6.7 7.5-6.7s7.2 2.4 7.5 6.7z" fill="currentColor" stroke="none" />,
  wild: <path d="M7 2.5h10A1.5 1.5 0 0 1 18.5 4v16a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 20V4A1.5 1.5 0 0 1 7 2.5zm5 4.3-1.6 3.4-3.7.5 2.7 2.6-.7 3.7 3.3-1.8 3.3 1.8-.7-3.7 2.7-2.6-3.7-.5z" fill="currentColor" fillRule="evenodd" stroke="none" />,
  plan: <path d="M4 4.5h12.5a2 2 0 0 1 2 2V17h1.5a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 17V7.5H4zm3.5 9.7h7.8v-3.6L11.4 7.6 7.500 10.600z" fill="currentColor" fillRule="evenodd" stroke="none" />,
  bed: <path d="M3 6v13M3 16h18v3M21 16v-3.5a3 3 0 0 0-3-3h-7V16M7 13.2a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8z" />,
};
export const Glyph = ({ name, className = '' }: { name: Glyph; className?: string }) => <svg className={`fw-icon ${className}`} viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>;

/** A number that runs to its new value instead of jumping there. */
export function Count({ n }: { n: number }) {
  const el = useRef<HTMLElement>(null), shown = useRef(n);
  useEffect(() => {
    let frame = 0, last = performance.now();
    const run = (at: number) => {
      const left = n - shown.current, step = Math.min(0.1, (at - last) / 1000); last = at;
      shown.current = Math.abs(left) < 0.5 ? n : shown.current + left * (1 - Math.exp(-step * 5));
      if (el.current) el.current.textContent = String(Math.round(shown.current));
      if (shown.current !== n) frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [n]);
  return <b ref={el}>{Math.round(shown.current)}</b>;
}
