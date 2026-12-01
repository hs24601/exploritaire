// The village, the larger half of the screen: painted ground (the village.html bake), the
// four worksites, buildings and the kin themselves. Each kin goes where they chose to
// work. The crew at the table acts out every receipt at its site (a hop, a tool swing, the
// payout floating up and a mote carried home to the stores), crews waiting their turn work
// at a slow idle, finished crews walk home to rest, and a builder hammers at the site.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { MAP_COLS, MAP_ROWS, SAPLING, tileAt } from '../../village/rules/map';
import { ambientAt } from '../../village/rules/light';
import { bakeGround, bakeTile, loadMapArt, tokenWash } from '../../village/ui/mapPaint';
import { BUILDING_ICON } from '../../village/ui/buildingArt';
import { Icon } from '../../village/ui/icons';
import {
  BUILDINGS, BUILD_WORK, DAY_MINUTES, IDEA_ORDER, KIN, SITES, SITE_ORDER, clockMinutes, costText, type IdleState, type KinId, type SiteId,
} from '../rules/idle';
import { SITE_ICON, SiteGlyph, SlimeBlob } from './IdleCard';

/** Rest spots around the Curious Sapling (the stores sit under it). */
const HOME: { x: number; y: number }[] = [{ x: SAPLING.x - 0.55, y: SAPLING.y + 0.75 }, { x: SAPLING.x + 0.55, y: SAPLING.y + 0.75 }, { x: SAPLING.x, y: SAPLING.y + 1.2 }];

type KinPlace = { kin: KinId; x: number; y: number; mode: 'acting' | 'working' | 'building' | 'resting' | 'asleep'; site?: SiteId };

function places(s: IdleState): KinPlace[] {
  const active = s.table?.site;
  return s.kin.map((k, n) => {
    const t = s.tasks[k];
    const awake = KIN[k].night === (s.phase === 'night');
    if (!awake || !t || t.kind === 'rest') return { kin: k, ...HOME[n % HOME.length], mode: awake ? 'resting' : 'asleep' };
    if (t.kind === 'build') {
      const c = s.construction;
      if (!c) return { kin: k, ...HOME[n % HOME.length], mode: 'resting' };
      const p = tileAt(c.tile);
      return { kin: k, x: p.x + 0.62, y: p.y + 0.3, mode: 'building' };
    }
    const shift = s.agenda.find(a => a.site === t.site);
    if (shift?.done) return { kin: k, ...HOME[n % HOME.length], mode: 'resting' };
    const crewIndex = shift ? shift.crew.indexOf(k) : 0;
    const p = SITES[t.site].tile;
    return { kin: k, x: p.x + (crewIndex ? 0.78 : -0.32), y: p.y + 0.12 + crewIndex * 0.08, mode: t.site === active ? 'acting' : 'working', site: t.site };
  });
}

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

  const minutes = clockMinutes(state);
  const a = ambientAt(Math.min(minutes, DAY_MINUTES), DAY_MINUTES, state.phase === 'night');
  const dark = Math.max(0, Math.min(0.6, 1 - a.ambient));
  const box = (x: number, y: number, scale = 1): CSSProperties => ({
    left: (x + (1 - scale) / 2) * tile, top: (y + (1 - scale) / 2) * tile, width: tile * scale, height: tile * scale,
  });
  const c = state.construction;
  const active = state.table?.site;
  const pulse = state.pulse;
  const kinAt = places(state);
  const store = { x: (SAPLING.x + 0.5) * tile, y: (SAPLING.y + 0.5) * tile };

  return (
    <div className="il-map-wrap" ref={wrap}>
      {tile > 0 && (
        <div className={`il-map${state.phase === 'night' ? ' is-night' : ''}`} style={{ width: MAP_COLS * tile, height: MAP_ROWS * tile, '--tile': `${tile}px` } as CSSProperties}>
          <canvas ref={canvas} className="il-ground" aria-hidden="true" />
          <span className="il-water" style={box(SITES.pond.tile.x, SITES.pond.tile.y, 1.5)} aria-hidden="true" />
          <span className="il-quarry" style={box(SITES.quarry.tile.x - 0.1, SITES.quarry.tile.y - 0.1, 1.2)} aria-hidden="true"><i /><i /><i /></span>
          <img className="il-sapling" src="/assets/runtime/village/ground/curious-sapling-overhead-seedling-v2.png" alt="" draggable={false} style={box(SAPLING.x, SAPLING.y, 0.9)} />

          {SITE_ORDER.map(id => {
            const p = SITES[id].tile;
            const shift = state.agenda.find(sh => sh.site === id);
            const status = id === active ? 'is-active' : shift?.done ? 'is-done' : shift ? 'is-waiting' : '';
            return (
              <span key={id} className={`il-site-mark ${status}`} style={{ left: (p.x + 0.5) * tile, top: (p.y + 1.02) * tile }}
                title={shift ? `${SITES[id].name}: ${shift.crew.map(k => KIN[k].name).join(' and ')}${shift.done ? ` finished (+${shift.earned} ${SITES[id].resource})` : id === active ? ' at the table now' : ' waiting their turn'}` : `${SITES[id].name}: no one today`}>
                <Icon name={SITE_ICON[id]} size={16} /><span>{SITES[id].name}</span>
              </span>
            );
          })}
          {active && <span className="il-site-ring" style={box(SITES[active].tile.x, SITES[active].tile.y, 1.5)} aria-hidden="true" />}

          {state.buildings.map(b => {
            const t = tileAt(b.tile);
            return (
              <span key={b.tile} className="vg-token il-token" style={{ ...box(t.x, t.y, 0.74), backgroundImage: `url(${tokenWash(IDEA_ORDER.indexOf(b.building))})` }}
                title={`${BUILDINGS[b.building].name}: ${BUILDINGS[b.building].effect}`}>
                <Icon name={BUILDING_ICON[b.building]} size={Math.max(16, Math.round(tile * 0.36))} />
              </span>
            );
          })}
          {c && (() => {
            const t = tileAt(c.tile);
            const pct = c.paid ? Math.round((100 * c.work) / BUILD_WORK) : 0;
            return (
              <span className="il-build" style={box(t.x, t.y, 0.8)} title={c.paid ? `The kin are building the ${BUILDINGS[c.building].name} (${pct}%)` : `${BUILDINGS[c.building].name}: waiting for ${costText(BUILDINGS[c.building].cost)}`}>
                <span className="vg-token is-ghost il-token" style={{ width: '100%', height: '100%', backgroundImage: `url(${tokenWash(IDEA_ORDER.indexOf(c.building))})` }}>
                  <Icon name={BUILDING_ICON[c.building]} size={Math.max(16, Math.round(tile * 0.36))} />
                </span>
                <svg className="il-build-ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" pathLength={100} strokeDasharray={`${pct} 100`} /></svg>
              </span>
            );
          })()}

          {kinAt.map((p, n) => {
            const acting = pulse && pulse.kin === p.kin && p.mode === 'acting';
            return (
              <span key={p.kin} className={`il-kin is-${p.mode}`} style={{ ...box(p.x, p.y, 0.5), animationDelay: `${n * -600}ms` }}
                title={`${KIN[p.kin].name}: ${p.mode === 'asleep' ? 'asleep' : p.mode === 'resting' ? 'resting at home' : p.mode === 'building' ? 'building' : `at the ${SITES[p.site!].name}`}`}>
                <img key={acting ? pulse!.id : 'still'} className={acting ? 'is-hop' : undefined} src={KIN[p.kin].portrait} alt={KIN[p.kin].name} draggable={false} />
                {(p.mode === 'acting' || p.mode === 'working') && p.site && (
                  <span key={acting ? `tool-${pulse!.id}` : 'tool'} className={`il-tool${acting ? ' is-swing' : ''}`} aria-hidden="true"><SiteGlyph site={p.site} size={Math.max(14, Math.round(tile * 0.2))} /></span>
                )}
                {p.mode === 'building' && <span className="il-tool is-hammer" aria-hidden="true"><Icon name="village" size={Math.max(14, Math.round(tile * 0.2))} /></span>}
                {p.mode === 'asleep' && <i className="il-z" aria-hidden="true">z</i>}
              </span>
            );
          })}

          {pulse && (() => {
            const p = SITES[pulse.site].tile;
            const from = { x: (p.x + 0.5) * tile, y: (p.y + 0.4) * tile };
            return (
              <>
                <span key={`t${pulse.id}`} className={`il-map-pop${pulse.strike ? ' is-strike' : ''}`} style={{ left: from.x, top: from.y - tile * 0.2 }}>{pulse.text}</span>
                {!pulse.strike && <span key={`m${pulse.id}`} className="il-mote" style={{ left: from.x, top: from.y, '--dx': `${store.x - from.x}px`, '--dy': `${store.y - from.y}px` } as CSSProperties} aria-hidden="true" />}
              </>
            );
          })()}
          {state.combat && active && <span className="il-map-slime" style={box(SITES[active].tile.x + 0.55, SITES[active].tile.y - 0.35, 0.62)} title="A slime is attacking"><SlimeBlob className="is-attacking" /></span>}

          <div className="il-shade" style={{ background: `rgba(${a.shade.r}, ${a.shade.g}, ${a.shade.b}, ${dark.toFixed(3)})` }} aria-hidden="true" />
          {state.phase === 'night' && <div className="il-fireglow" style={{ ...box(SAPLING.x - 1.5, SAPLING.y - 1, 1), width: tile * 4, height: tile * 3 }} aria-hidden="true" />}
          <header className="vg-scene-title il-scene-title"><h1><em>Hollow</em></h1></header>
        </div>
      )}
    </div>
  );
}
