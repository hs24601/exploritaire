// Small shared pieces: art, icons, costs, portraits and the floating notes that follow each move.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BUILDINGS, CROPS, GOOD_NAMES, GOODS, KIN, type Cost, type Good, type KinId, type RoomKind } from '../rules/data';
import type { Plot } from '../rules/town';
import { isRipe } from '../rules/town';
import type { Fx, Game } from '../rules/game';

const ART = `${import.meta.env.BASE_URL}assets/runtime/hollow/v1/`;
export const art = (name: string) => `${ART}${name}.webp`;
export const Art = ({ name, className, alt = '' }: { name: string; className?: string; alt?: string }) =>
  <img src={art(name)} className={className} alt={alt} draggable={false} />;

export type Glyph = 'claw' | 'slam' | 'root' | 'drain' | 'shield' | 'heart' | 'drop' | 'dig' | 'basket' | 'axe' | 'pick' | 'moon' | 'sun' | 'rain' | 'menu' | 'sound' | 'mute' | 'play' | 'close' | 'bed' | 'star'
  | 'fight' | 'brute' | 'cache' | 'spring' | 'lost' | 'boss' | 'stairs' | 'pack' | 'paw' | 'flower' | 'bolt';
const PATHS: Record<Glyph, ReactNode> = {
  claw: <path d="M6 4c1 6 1 11-2 16M12 3c1 6 1 12-1 18M18 4c1 6 0 11-1 16" />,
  slam: <path d="M12 3v11m0 0l-5-5m5 5l5-5M4 20h16M7 17l-2-2m12 2l2-2" />,
  root: <path d="M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9" />,
  drain: <path d="M12 4c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9 15h6" />,
  shield: <path d="M12 3l7 3v6c0 5-3 7.5-7 9-4-1.5-7-4-7-9V6z" />,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor" />,
  drop: <path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" />,
  dig: <path d="M4 20l9-9M11 5l8 8M13 3c4 0 7 3 8 7" />,
  basket: <path d="M3 10h18l-2 10H5zM7 10c0-8 10-8 10 0M9 14v3m6-3v3" />,
  axe: <path d="M5 21L14 8M11 4c3-2 8 0 9 5-3 0-5 1-6 3z" />,
  pick: <path d="M5 20L15 9M8 4c6 0 11 4 12 11" />,
  moon: <path d="M19 15A8 8 0 0 1 9 5a7 7 0 1 0 10 10z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></>,
  rain: <path d="M7 14a4 4 0 1 1 1-8 5 5 0 0 1 9 2 3 3 0 0 1 0 6zM8 17l-1 3m5-3l-1 3m5-3l-1 3" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  sound: <path d="M4 10v4h4l5 4V6L8 10zM16 9c1.5 2 1.5 4 0 6M18.5 6.5c3 3.5 3 7.5 0 11" />,
  mute: <path d="M4 10v4h4l5 4V6L8 10zM16 10l5 5m0-5l-5 5" />,
  play: <path d="M5 6l6 6-6 6zM13 6l6 6-6 6z" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  bed: <path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5" />,
  star: <path d="M12 3l2.7 6 6.3.6-4.8 4.2 1.5 6.2L12 16.7 6.3 20l1.5-6.2L3 9.6 9.3 9z" />,
  fight: <path d="M6 4c1 6 1 11-2 16M12 3c1 6 1 12-1 18M18 4c1 6 0 11-1 16" />,
  brute: <path d="M5 20c-2-7 0-14 7-14s9 7 7 14M8 7L5 3m11 4l3-4M9 12h.5m5 0h.5M9 17h6" />,
  cache: <path d="M6 9c-3 3-2 9 1 11h10c3-2 4-8 1-11zM7 9V6h10v3M5 14h14" />,
  spring: <path d="M3 15c3-3 6 3 9 0s6 3 9 0M3 20c3-3 6 3 9 0s6 3 9 0M8 10c-2-2 1-3 0-6m5 6c-2-2 1-3 0-6m5 6c-2-2 1-3 0-6" />,
  lost: <path d="M12 21c-5-3-8-6-8-10a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 4-3 7-8 10zM12 10v5" />,
  boss: <path d="M12 3v5M4 5l5 5m11-5l-5 5M6 21c0-9 12-9 12 0M12 14v7M8.5 11a3.5 3.5 0 0 1 7 0" />,
  stairs: <path d="M4 5h5v5h5v5h5v5M12 4v0M17 9l3 3-3 0" />,
  pack: <path d="M6 9c0-3 2-5 6-5s6 2 6 5v11H6zM9 20v-6h6v6M9 9h6" />,
  paw: <><circle cx="7" cy="9" r="1.8" /><circle cx="12" cy="7" r="1.8" /><circle cx="17" cy="9" r="1.8" /><path d="M12 12c4 0 6 6 3 7-2 .5-4 .5-6 0-3-1-1-7 3-7z" /></>,
  flower: <><circle cx="12" cy="12" r="2.5" /><path d="M12 9.5c-3-6 3-6 0 0zm2.4 1.7c5-4 7 1 0 0zm-.9 2.9c6 2 2 6 0 0zm-3 0c-2 6-6 2 0 0zm-.9-2.9c-7 1-5-4 0 0z" /></>,
  bolt: <path d="M13 3L5 14h6l-1 7 8-11h-6z" />,
};
export const Icon = ({ name }: { name: Glyph }) => <svg className="hl-icon" viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>;
export const ROOM_ICON: Record<RoomKind, Glyph> = { fight: 'fight', brute: 'brute', cache: 'cache', spring: 'spring', lost: 'lost', boss: 'boss' };

export const GoodIcon = ({ good }: { good: Good | 'seed' }) => <Art name={good} className="hl-good-icon" />;
export function CostRow({ cost, have }: { cost: Cost; have?: Cost }) {
  return <span className="hl-cost">{GOODS.filter(good => cost[good]).map(good =>
    <span key={good} className={have && (have[good] ?? 0) < cost[good]! ? 'is-short' : ''} title={GOOD_NAMES[good]}><GoodIcon good={good} />{cost[good]}</span>)}</span>;
}
export const Face = ({ id, className = '' }: { id: KinId; className?: string }) =>
  <span className={`hl-face ${className}`}><Art name={`${id}-face`} alt={KIN[id].name} /></span>;
export const Pips = ({ n, of, kind }: { n: number; of: number; kind: 'ap' | 'stamina' | 'heart' }) =>
  <span className={`hl-pips is-${kind}`} role="img" aria-label={`${n} of ${of}`}>{Array.from({ length: Math.max(n, of) }, (_, i) => <i key={i} className={i < n ? 'is-on' : ''} />)}</span>;

/** What stands in a plot, drawn the same in town and on the table's stage. */
export function PlotArt({ plot }: { plot: Plot }) {
  const { crop } = plot;
  const ripe = isRipe(plot);
  const grown = !crop ? '' : ripe ? { turnip: 'turnip', berry: 'bush-ripe', pumpkin: 'pumpkin', starbloom: 'starbloom' }[crop]
    : plot.grown === 0 ? 'sprout' : { turnip: 'turnip-leaves', berry: 'bush', pumpkin: 'pumpkin-leaves', starbloom: 'starbloom-bud' }[crop];
  return <span className={`hl-plot-art${plot.wet ? ' is-wet' : ''}`}>
    <Art name={plot.wet ? 'plot-wet' : 'plot-dry'} className="hl-soil" />
    {crop && <Art name={grown} className={`hl-crop is-${crop}${ripe ? ' is-ripe' : ''}`} />}
  </span>;
}
export const plotName = (plot: Plot) => (!plot.crop ? 'Bare soil' : `${CROPS[plot.crop].name}, ${isRipe(plot) ? `${plot.left} ripe` : plot.wet ? 'watered' : 'dry'}`);
export const buildingArt = (id: keyof typeof BUILDINGS) => `b-${id}`;

export interface Pop extends Fx { key: string }
/** The last second or so of things that happened, kept alive while their notes float away. */
export function usePops(game: Game): Pop[] {
  const [pops, setPops] = useState<Pop[]>([]);
  const seen = useRef(game.beat);
  useEffect(() => {
    if (seen.current === game.beat) return;
    seen.current = game.beat;
    if (!game.fx.length) return;
    const fresh = game.fx.map((fx, i) => ({ ...fx, key: `${game.beat}-${i}` }));
    setPops(list => [...list.slice(-14), ...fresh]);
    const timer = window.setTimeout(() => setPops(list => list.filter(pop => !fresh.some(f => f.key === pop.key))), 1200);
    return () => { void timer; };
  }, [game]);
  return pops;
}
export const Pops = ({ pops }: { pops: Pop[] }) => <>{pops.map((pop, i) =>
  <span key={pop.key} className={`hl-pop is-${pop.tone}`} style={{ '--lift': pops.length - i - 1 } as React.CSSProperties}>{pop.text}</span>)}</>;
