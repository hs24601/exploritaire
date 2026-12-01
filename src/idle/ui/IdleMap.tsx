// The village, watched rather than worked: the painted village ground (same bake as
// village.html), the buildings the kin have put up, the one going up now, and the
// kin themselves at work by day or asleep by the fire at night. Light follows the clock.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { FEATURES, GATE, MAP_COLS, MAP_ROWS, SAPLING, tileAt, tileIndex } from '../../village/rules/map';
import { ambientAt } from '../../village/rules/light';
import { bakeGround, bakeTile, loadMapArt, tokenWash } from '../../village/ui/mapPaint';
import { BUILDING_ICON } from '../../village/ui/buildingArt';
import { Icon } from '../../village/ui/icons';
import { BUILDINGS, BUILD_MINUTES, CYCLE, DAY_MINUTES, IDEA_ORDER, KIN, awake, costText, type IdleState, type KinId } from '../rules/idle';
import { SlimeBlob } from './IdleCard';

/** Where each kin works by day (their liked feature), or keeps watch at night. */
const WORK_TILE: Record<KinId, { x: number; y: number }> = {
  mochi: FEATURES.berries.node,
  banks: FEATURES.forest.node,
  cir: { x: SAPLING.x + 1, y: SAPLING.y + 1 },
};

export function IdleMap({ state }: { state: IdleState }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [tile, setTile] = useState(0);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setTile(Math.floor(Math.min(e.contentRect.width / MAP_COLS, e.contentRect.height / MAP_ROWS))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [artReady, setArtReady] = useState(false);
  useEffect(() => { let live = true; void loadMapArt().then(() => live && setArtReady(true)); return () => { live = false; }; }, []);
  useEffect(() => {
    const c = canvas.current;
    if (!c || tile <= 0) return;
    const src = bakeGround(bakeTile(tile, window.devicePixelRatio || 1));
    c.width = src.width; c.height = src.height;
    c.getContext('2d')!.drawImage(src, 0, 0);
  }, [tile, artReady]);

  const minuteOfDay = ((state.minutes % CYCLE) + CYCLE) % CYCLE;
  const a = ambientAt(Math.min(minuteOfDay, DAY_MINUTES), DAY_MINUTES, state.phase === 'night');
  const dark = Math.max(0, Math.min(0.62, 1 - a.ambient));
  const pos = (x: number, y: number, scale = 1): CSSProperties => ({
    left: (x + (1 - scale) / 2) * tile, top: (y + (1 - scale) / 2) * tile, width: tile * scale, height: tile * scale,
  });
  const c = state.construction;
  const up = awake(state);
  const asleep = state.kin.filter(k => !up.includes(k));

  return (
    <div className="il-map-wrap" ref={wrap}>
      {tile > 0 && (
        <div className={`il-map${state.phase === 'night' ? ' is-night' : ''}`} style={{ width: MAP_COLS * tile, height: MAP_ROWS * tile }}>
          <canvas ref={canvas} className="il-ground" aria-hidden="true" />
          <img className="il-sapling" src="/assets/runtime/village/ground/curious-sapling-overhead-seedling-v2.png" alt="" draggable={false} style={pos(SAPLING.x, SAPLING.y, 0.9)} />
          {state.buildings.map(b => {
            const t = tileAt(b.tile);
            return (
              <span key={b.tile} className="vg-token il-token" style={{ ...pos(t.x, t.y, 0.78), backgroundImage: `url(${tokenWash(IDEA_ORDER.indexOf(b.building))})` }}
                title={`${BUILDINGS[b.building].name}: ${BUILDINGS[b.building].effect}`}>
                <Icon name={BUILDING_ICON[b.building]} size={Math.max(16, Math.round(tile * 0.4))} />
              </span>
            );
          })}
          {c && (() => {
            const t = tileAt(c.tile);
            const pct = c.paid ? Math.round(100 * (1 - c.left / BUILD_MINUTES)) : 0;
            return (
              <span className="il-site" style={pos(t.x, t.y, 0.84)} title={c.paid ? `The kin are building the ${BUILDINGS[c.building].name} (${pct}%)` : `${BUILDINGS[c.building].name}: waiting for ${costText(BUILDINGS[c.building].cost)}`}>
                <span className="vg-token is-ghost il-token" style={{ width: '100%', height: '100%', backgroundImage: `url(${tokenWash(IDEA_ORDER.indexOf(c.building))})` }}>
                  <Icon name={BUILDING_ICON[c.building]} size={Math.max(16, Math.round(tile * 0.4))} />
                </span>
                <svg className="il-site-ring" viewBox="0 0 40 40" aria-hidden="true">
                  <circle cx="20" cy="20" r="17" pathLength={100} strokeDasharray={`${pct} 100`} />
                </svg>
              </span>
            );
          })()}
          {up.map((k, n) => {
            const t = WORK_TILE[k];
            return <img key={k} className="il-kin-standee" src={KIN[k].portrait} alt={KIN[k].name} title={`${KIN[k].name} is at work`}
              style={{ ...pos(t.x + 0.32, t.y + 0.28 + n * 0.02, 0.56), animationDelay: `${n * -700}ms` }} draggable={false} />;
          })}
          {asleep.map((k, n) => (
            <span key={k} className="il-sleeper" style={pos(SAPLING.x - 1 + n * 0.5, SAPLING.y + 0.9, 0.5)} title={`${KIN[k].name} is asleep`}>
              <img src={KIN[k].portrait} alt={KIN[k].name} draggable={false} /><i>z</i>
            </span>
          ))}
          {state.combat && <span className="il-map-slime" style={pos(GATE.x + 0.15, GATE.y - 0.1, 0.8)} title="A slime is attacking the village"><SlimeBlob className="is-attacking" /></span>}
          <header className="vg-scene-title il-scene-title"><h1><em>Hollow</em></h1></header>
          <div className="il-shade" style={{ background: `rgba(${a.shade.r}, ${a.shade.g}, ${a.shade.b}, ${dark.toFixed(3)})` }} aria-hidden="true" />
          {state.phase === 'night' && <div className="il-fireglow" style={{ ...pos(SAPLING.x - 1.5, SAPLING.y - 1, 1), width: tile * 4, height: tile * 3 }} aria-hidden="true" />}
        </div>
      )}
    </div>
  );
}

export const tileOf = (x: number, y: number) => tileIndex(x, y);
