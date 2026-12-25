// Pictures and small pieces of Belltown's page.
import { useEffect, useRef, type ReactNode } from 'react';
import { Art } from '../../furrow/ui/bits';
import type { Feat, Good, Kind, Love } from '../rules/data';
import type { Mark } from '../rules/town';
import { ARM_FEATS, ARM_NAMES, type Arm, type PlaceId } from '../rules/wilds';

const BASE = `${import.meta.env.BASE_URL}assets/runtime/`;
/** Each plan's picture is taken from the building itself (tools/belltown-art-playwright.cjs). */
export const PlanArt = ({ kind }: { kind: Kind | 'great' }) => <img src={`${BASE}belltown/v1/${kind}.webp`} alt="" draggable={false} />;
export const GOOD_NAMES: Record<Good, string> = { food: 'Food', wood: 'Wood', stone: 'Stone' };
export const GoodArt = ({ good }: { good: Good }) => <Art name={good === 'food' ? 'basket' : `h:${good}`} />;

export const TRADE_NAMES: Record<Mark, string> = { food: 'food', wood: 'wood', stone: 'stone', build: 'building', ...ARM_NAMES };
const isArm = (mark: Mark): mark is Arm => mark in ARM_FEATS;
/** What a card is loaded with: a trade in town, a sword, shield, heart or flame on the road. */
export const TradeArt = ({ trade }: { trade: Mark }) => (isArm(trade) ? <img src={`${BASE}belltown/v1/arm-${trade}.webp`} alt="" draggable={false} /> : trade === 'build' ? <Art name="hammer" /> : <GoodArt good={trade} />);
export const PlaceArt = ({ place }: { place: PlaceId }) => <img src={`${BASE}belltown/v1/place-${place}.webp`} alt="" draggable={false} />;

/** The hat someone wears for what they love. */
export const HatArt = ({ love }: { love: Love }) => <img src={`${BASE}belltown/v1/hat-${love}.webp`} alt="" draggable={false} />;

const FEAT_PATHS: Record<Feat, ReactNode> = {
  // A shoot with two leaves, a log coming down, a keystone in its arch, two boards joined.
  crop: <><path d="M12 21v-9" /><path d="M12 13C12 8.500 9 6 3.800 6c0 4.800 3 7.200 8.200 7zM12 11c0-4 2.800-6.800 8.200-7 .2 5-3 7.500-8.200 7z" fill="currentColor" /></>,
  trunk: <><path d="M4 17.500 14.500 7" strokeWidth="5" /><path d="M15 14.500c2.500.3 4 1.700 4.500 4.500M19.500 19l1.800-3.200M19.500 19l-3.500-1" /></>,
  keystone: <><path d="M8.500 4h7l-1.800 9h-3.400z" fill="currentColor" /><path d="M6 5.500C3.500 8 2.500 12 2.500 20M18 5.500c2.500 2.500 3.500 6.500 3.500 14.500M8 13.500c-1 1.500-1.500 3.500-1.500 6.500M16 13.500c1 1.500 1.500 3.500 1.500 6.500" /></>,
  joint: <><path d="M2 7h7.500v3h3.500v4H9.500v3H2z" fill="currentColor" /><path d="M13 7h9v10h-9M13 7v1M13 16v1" /></>,
};
export const FeatMark = ({ feat }: { feat: Feat }) => <svg className="fw-icon" viewBox="0 0 24 24" aria-hidden="true">{FEAT_PATHS[feat]}</svg>;

type Glyph = 'bell' | 'folk' | 'bed' | 'wild' | 'plan' | 'heart' | 'break' | 'sign' | 'home' | 'horn' | 'strike' | 'slam' | 'sap' | 'bind' | 'card' | 'chest' | 'spring' | 'shrine' | 'brute' | 'fight';
const PATHS: Record<Glyph, ReactNode> = {
  bell: <><path d="M12 3a1.6 1.6 0 0 1 1.6 1.6c2.9.8 4.2 3.2 4.4 6.4.2 3 .8 4.3 2 5.5H4c1.2-1.2 1.8-2.5 2-5.5.2-3.2 1.5-5.6 4.4-6.4A1.6 1.6 0 0 1 12 3z" fill="currentColor" stroke="none" /><path d="M9.8 19a2.3 2.3 0 0 0 4.4 0z" fill="currentColor" stroke="none" /></>,
  folk: <path d="M12 12.5c2.6 0 4.5-2 4.5-4.7 0-1-.2-2.4-.6-4.3l-2.3 1.7a6 6 0 0 0-3.2 0L8.1 3.5c-.4 1.9-.6 3.3-.6 4.3 0 2.7 1.9 4.7 4.5 4.7zM4.5 21c.3-4.3 3.4-6.7 7.5-6.7s7.2 2.4 7.5 6.7z" fill="currentColor" stroke="none" />,
  wild: <path d="M7 2.5h10A1.5 1.5 0 0 1 18.5 4v16a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 20V4A1.5 1.5 0 0 1 7 2.5zm5 4.3-1.6 3.4-3.7.5 2.7 2.6-.7 3.7 3.3-1.8 3.3 1.8-.7-3.7 2.7-2.6-3.7-.5z" fill="currentColor" fillRule="evenodd" stroke="none" />,
  plan: <path d="M4 4.5h12.5a2 2 0 0 1 2 2V17h1.5a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 17V7.5H4zm3.5 9.7h7.8v-3.6L11.4 7.6 7.500 10.600z" fill="currentColor" fillRule="evenodd" stroke="none" />,
  heart: <path d="M12 20.500C5.500 15.800 3 12.400 3 8.900 3 6.200 5 4.300 7.500 4.300c1.900 0 3.500 1 4.500 2.700 1-1.700 2.600-2.700 4.500-2.700C19 4.300 21 6.200 21 8.900c0 3.500-2.500 6.900-9 11.600z" fill="currentColor" stroke="none" />,
  // A star with a crack through it, a signpost, a roof, and a horn.
  break: <path d="M12 1.500l2.600 5.700 6.200-1.700-3 5.600 4.700 4-6.200.9.200 6.500L12 18.200 7.500 22.500l.2-6.500-6.200-.9 4.700-4-3-5.600 6.200 1.700zM13.500 7.500l-3.700 4.700 2.700.8-2.100 4.200 4.600-5-2.700-.9z" fill="currentColor" fillRule="evenodd" stroke="none" />,
  sign: <path d="M11 2h2v2h6l2.500 2.500L19 9h-6v1.500H5L2.500 13 5 15.500h6V22h2v-6.500V10.500 4h-2v6.500H5L2.500 13 5 15.500h6z" fill="currentColor" stroke="none" />,
  home: <path d="M12 3 2.500 11.500h3V20h5v-5.500h3V20h5v-8.500h3z" fill="currentColor" stroke="none" />,
  horn: <path d="M3 9.500v5l3 .3 1.500 5h3l-1.300-4.700L20 19V5L6 9.200zM21 9.500v5a2.500 2.500 0 0 0 0-5z" fill="currentColor" stroke="none" />,
  // What a foe is about to do: one, everyone, put out the flames, hold the cards.
  strike: <path d="M3 21c1-7.500 5-13.500 12-16.500L13.500 2 22 3.500 19.500 12l-1.700-2.700C13 11.500 8 15 3 21z" fill="currentColor" stroke="none" />,
  slam: <path d="M12 2l2.200 6 5.300-3.300-2 5.800 5 1.500-5 1.700 2 5.600-5.300-3.200L12 22l-2.200-5.900-5.300 3.200 2-5.600-5-1.700 5-1.500-2-5.800L9.800 8z" fill="currentColor" stroke="none" />,
  sap: <><path d="M12 3c3.500 4.500 5.500 7.500 5.500 10.500a5.500 5.500 0 0 1-11 0C6.500 10.500 8.500 7.500 12 3z" fill="currentColor" stroke="none" /><path d="M4 20.500 20 4" strokeWidth="2.600" /></>,
  bind: <path d="M7 21c0-5 1-7 5-9s5-5 5-9M4 13c3.500.3 5 2 5.500 5M20 11c-3.500.3-5 2-5.500 5M12 12c-1.500-3-3-4.500-6-5" strokeWidth="2.400" />,
  // What lies down each way of a fork, and a card.
  card: <path d="M6.500 2.500h11A1.500 1.500 0 0 1 19 4v16a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 20V4a1.500 1.500 0 0 1 1.500-1.500z" fill="currentColor" stroke="none" />,
  chest: <path d="M3 10.500C3 6.500 5.500 4.500 8 4.500h8c2.500 0 5 2 5 6v1h-7.500V10h-3v1.500H3zM3 13h7.500v2.500h3V13H21v6.500H3z" fill="currentColor" stroke="none" />,
  spring: <><path d="M12 2.500c3 4 4.700 6.300 4.700 8.800a4.700 4.700 0 0 1-9.400 0c0-2.500 1.700-4.800 4.700-8.800z" fill="currentColor" stroke="none" /><path d="M3 20c2-1.800 4-1.800 6 0s4 1.800 6 0 4-1.800 6 0" strokeWidth="2.200" /></>,
  shrine: <path d="M12 1.500l1.800 3.700 4 .5-3 2.800.8 4L12 10.500l-3.600 2 .8-4-3-2.800 4-.5zM4 21.500V14h3v2.500h10V14h3v7.500h-4.500v-2h-7v2z" fill="currentColor" stroke="none" />,
  fight: <path d="M3 3l3.500.5L16 13l1.500-1.500 1.500 1.500-2 2 3.500 3.500-2 2L15 17l-2 2-1.500-1.500L13 16 3.500 6.500zM21 3l-.5 3.500-5 5-2.500-2.500 4.500-5.500zM8 14l2.500 2.500-1.500 1 1 1.500-1.500 1.500-2-2L3.500 21l-1-1L5 16.500l-2-2L4.500 13 6 14z" fill="currentColor" stroke="none" />,
  brute: <path d="M12 2c5 0 8.500 3.500 8.500 8 0 2.700-1.200 4.500-3 5.800V19H15v-1.500h-1.500V19h-3v-1.500H9V19H6.500v-3.200C4.700 14.500 3.500 12.700 3.500 10 3.500 5.500 7 2 12 2zM8.500 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" fill="currentColor" fillRule="evenodd" stroke="none" />,
  bed: <path d="M3 6v13M3 16h18v3M21 16v-3.5a3 3 0 0 0-3-3h-7V16M7 13.2a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8z" />,
};
export const Glyph = ({ name, className = '' }: { name: Glyph; className?: string }) => <svg className={`fw-icon ${className}`} viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>;

/** Thousands are told in short, so a tally never outgrows its place. */
export const short = (n: number) => (n > 999 ? `${(n / 1000).toFixed(n < 9950 ? 1 : 0)}k` : String(n));
/** A number that runs to its new value instead of jumping there. */
export function Count({ n }: { n: number }) {
  const el = useRef<HTMLElement>(null), shown = useRef(n);
  useEffect(() => {
    let frame = 0, last = performance.now();
    const run = (at: number) => {
      const left = n - shown.current, step = Math.min(0.1, (at - last) / 1000); last = at;
      shown.current = Math.abs(left) < 0.5 ? n : shown.current + left * (1 - Math.exp(-step * 5));
      if (el.current) el.current.textContent = short(Math.round(shown.current));
      if (shown.current !== n) frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [n]);
  return <b ref={el}>{short(Math.round(shown.current))}</b>;
}
