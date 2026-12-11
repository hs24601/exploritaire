// Idle village golf (idle.html): an endless game of golf that powers an unattended
// village. The village takes most of the screen; the active worksite's table sits beside
// it. Kin choose their own work; each site's crew plays until the table stalls, then
// the table moves on to the next site on its own.
import { useCallback, useEffect, useRef, useState } from 'react';
import { DragLayer } from '../village/ui/drag';
import { Icon } from '../village/ui/icons';
import { TimeOfDayTrack } from '../village/ui/TimeOfDayTrack';
import { FpsCounter } from '../proto/components/FpsCounter';
import { MapViewToggle, useMapView } from '../village/ui/VillageMap';
import { PuzzleAtmosphere } from '../village/ui/PuzzleAtmosphere';
import {
  DAY_MINUTES, KIN, RESOURCES, SITES, WEATHER, clockLabel, clockMinutes, endShift, newOpening,
  saveStellarOpening,
  playHand, playPile, shelveIdea, shiftOver, validSave, type HandDrop, type IdleState, type StellarOpening, type Receipt, type Target,
} from './rules/idle';
import * as rules from './rules/idle';
import { CirJourney } from './ui/CirJourney';
import { CameraSettings } from './ui/CameraSettings';
import { IdleBoard } from './ui/IdleBoard';
import { IdleHand } from './ui/IdleHand';
import { IdleMap } from './ui/IdleMap';
import { RES_ICON, SITE_ICON } from './ui/IdleCard';
import { useIdleAutoSolve } from './ui/useIdleAutoSolve';
import { cancelFlight, flyReceipt, targetSelector } from './ui/receiptFlight';

const SAVE_KEY = 'exploritaire.idle.lost-glen.v1';
const LEGACY_SAVE_KEY = 'exploritaire.idle.v2';
/** How long a finished table lingers before the crew packs up and the next site deals. */
const NEXT_SITE_MS = 3000;
const ignore = () => {};
const RES_NAME = { wood: 'Wood', food: 'Food', stone: 'Stone' } as const;

function load(q: URLSearchParams): IdleState {
  if (q.get('state') === '000') return newOpening();
  if (q.get('state') === '001') return rules.openingCheckpoint();
  if (q.get('state') === '002') return rules.firstDarknessCheckpoint();
  if (q.has('new')) return newOpening();
  const seed = Number(q.get('seed'));
  if (Number.isFinite(seed) && seed > 0) return newOpening(seed);
  if (q.has('fresh')) return newOpening();
  if (!q.has('resume')) return newOpening();
  // Carry over progress from early Lost Glen builds while preserving the old shift save.
  for (const key of [SAVE_KEY, LEGACY_SAVE_KEY]) {
    try {
      const raw = localStorage.getItem(key);
      const saved = raw ? JSON.parse(raw) : null;
      if (validSave(saved) && saved.awakening) {
        if (saved.awakening.cirPlayed) return saved;
        const stellar = saved.awakening.stellar;
        return stellar ? saveStellarOpening(saved, stellar) : { ...saved, hand: [], receipts: 0,
          awakening: { ...saved.awakening, cleared: false } };
      }
    } catch { /* private mode or a bad save */ }
  }
  return newOpening();
}

export function IdleApp() {
  const [query] = useState(() => new URLSearchParams(window.location.search));
  const fresh = query.has('fresh') || query.has('state') || !query.has('resume');
  const [state, setState] = useState(() => load(query));
  const [menu, setMenu] = useState(false);
  const restoredCompletion = useRef(!!state.awakening?.cleared);
  const checkpoint = useCallback((stellar: StellarOpening) => setState(current => saveStellarOpening(current, stellar)), []);
  const [previewTime, setPreviewTime] = useState<number | null>(null);
  useEffect(() => {
    if (fresh) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch { /* private mode */ }
  }, [fresh, state]);
  // Dev handle for layout checks and playtests.
  useEffect(() => { (window as unknown as { __idle: unknown }).__idle = { state, set: setState, rules }; }, [state]);

  const mapView = useMapView();
  const night = state.phase === 'night';
  const opening = state.awakening;
  const minutes = previewTime ?? clockMinutes(state);
  const sceneryNight = previewTime === null ? night : minutes >= DAY_MINUTES;
  const table = state.table;
  const over = !opening && shiftOver(state);

  // A stalled table gives the player a moment to play a hand card. Move on by itself after a beat.
  useEffect(() => {
    if (!over) return;
    const t = setTimeout(() => setState(s => (shiftOver(s) ? endShift(s) : s)), NEXT_SITE_MS);
    return () => clearTimeout(t);
  }, [over, state]);

  // Every accepted receipt flies its card (tap, drag, Ctrl and Auto alike), then the rules resolve at once.
  const play = useCallback((pile: number, t: Target) => {
    flyReceipt(`[data-receipt-source="pile-${pile}"]`, targetSelector(t));
    setState(s => playPile(s, pile, t));
  }, []);
  const playCard = useCallback((id: number, d: HandDrop) => {
    const card = state.hand.find(c => c.id === id);
    if (card?.kind === 'number' && (d.kind === 'foundation' || d.kind === 'idea')) flyReceipt(`[data-receipt-source="hand-${id}"]`, targetSelector(d));
    setState(s => playHand(s, id, d));
  }, [state.hand]);
  const auto = useIdleAutoSolve(state, menu || over || !!opening, useCallback((m: Receipt) => play(m.pile, m.target), [play]));
  useEffect(() => () => cancelFlight(), []);

  const shift = state.agenda[state.shiftIndex];
  const left = table ? Math.max(0, table.stock.length) : 0;

  if (opening) return <DragLayer><CirJourney state={state} setState={setState} view={mapView}
    checkpoint={checkpoint} restored={restoredCompletion.current} />
    <CameraSettings context={{ checkpoint: query.get('state') ?? (query.has('resume') ? 'resume' : '000'), seed: state.seed,
      receipts: state.receipts, journeyStage: opening.journeyStage ?? null, tile: opening.tile,
      destination: opening.destination ?? null, puzzleOpen: !!state.table }} /></DragLayer>;
  return (
    <DragLayer>
      <div className={`vg-app il-app${sceneryNight ? ' is-night' : ''}`}>
        <header className="il-hud">
          <div className="il-day">
            <div className="il-day-row">
            <span className="il-day-n">Day {state.day}</span>
            <span className="il-clock"><Icon name={sceneryNight ? 'moon' : 'sun'} size={18} />{clockLabel(minutes)}</span>
            {previewTime === null
              ? <span className="il-weather" title={WEATHER[state.weather].note}>{night ? 'Night' : WEATHER[state.weather].name}</span>
              : <button type="button" className="il-live-time" onClick={() => setPreviewTime(null)} aria-label="Return to live time">Live</button>}
            </div>
            <TimeOfDayTrack minutes={minutes} daylight={DAY_MINUTES} onTime={setPreviewTime} />
          </div>
          <ol className="il-agenda" aria-label="Today's worksites">
            {state.agenda.map((a, i) => (
              <li key={a.site} className={i === state.shiftIndex ? 'is-now' : a.done ? 'is-done' : undefined}
                title={`${SITES[a.site].name}: ${a.crew.map(k => KIN[k].name).join(' and ')}, ${a.budget} stock${a.done ? `, +${a.earned} ${SITES[a.site].resource}` : ''}`}>
                <Icon name={SITE_ICON[a.site]} size={18} />
                <span className="il-agenda-crew">{a.crew.map(k => <img key={k} src={KIN[k].portrait} alt={KIN[k].name} draggable={false} />)}</span>
              </li>
            ))}
          </ol>
          <div className="il-stores">
            {RESOURCES.map(r => (
              <span key={r} className={`vg-store is-${r === 'wood' ? 'lumber' : r}`} title={RES_NAME[r]}>
                <Icon name={RES_ICON[r]} size={18} /><b>{state.res[r]}</b>
              </span>
            ))}
          </div>
          <button type="button" className="vg-iconbtn il-auto" data-auto-solve title="Auto: tap to play the best next card, hold to keep playing (or tap / hold Ctrl)."
            aria-label="Auto-solve" aria-keyshortcuts="Control" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); auto.press('pointer'); }}
            onPointerUp={() => auto.release('pointer')} onPointerCancel={() => auto.release('pointer')} onLostPointerCapture={() => auto.release('pointer')}>
            <Icon name="chain" size={20} />
          </button>
          <FpsCounter className="vg-fps il-fps" />
          <MapViewToggle view={mapView} />
          <CameraSettings inline context={{ seed: state.seed, day: state.day, site: table?.site ?? null }} onOpenChange={setMenu}>
                <button type="button" className="vg-btn is-small" onClick={() => {
                  const url = new URL(window.location.href);
                  url.searchParams.delete('new');
                  url.searchParams.set('fresh', String(Date.now()));
                  window.location.assign(url);
                }}>Fresh preview</button>
                <button type="button" className="vg-btn is-small is-danger" onClick={() => { setState(newOpening()); setMenu(false); }}>New village</button>
          </CameraSettings>
        </header>

        <div className="il-stage">
          <main className="il-main">
            <section className="il-village" aria-label="Lost Glen">
              <IdleMap state={state} view={mapView} minutes={minutes} armed={false} onSummon={ignore} onMove={ignore} />
            </section>

            <section className="il-table" aria-label="Worksite table">
              <div className={`il-felt${over ? ' is-over' : ''}`}>
                {table && (
                  <header className="vg-scene-title il-scene-title il-table-head">
                  <h2 className="il-site-title">{table && <Icon name={SITE_ICON[table.site]} size={20} />}<em>{SITES[table.site].name}</em></h2>
                    {shift && shift.combos.length > 0 && <span className="il-combos" title="Crew combo: extra stock">{shift.combos.join(' · ')}</span>}
                    {table && <span className="il-daylight" role="meter" aria-label={`Daylight: ${table.used} of ${table.budget} stock spent`} aria-valuenow={table.used} aria-valuemin={0} aria-valuemax={table.budget}
                      title={`${left} stock left. Each Wild spends a share of the crew's ${night ? 'night' : 'day'}.`}>
                      <i style={{ width: `${(100 * table.used) / Math.max(1, table.budget)}%` }} />
                    </span>}
                  </header>
                )}
                {table && (
                  <PuzzleAtmosphere clock={{ day: state.day, minutes, night: sceneryNight, daylight: DAY_MINUTES }}>
                    <div className={`il-worksite-scenery is-${table.site}`}>
                      <span className="il-scenery-far" />
                      <span className="il-scenery-near" />
                    </div>
                    <div className="il-scenery-shade" />
                  </PuzzleAtmosphere>
                )}
                <div className="il-board-layer">
                  <IdleBoard state={state} onPlay={play} onShelve={() => setState(shelveIdea)} />
                </div>
                {over && shift && (
                  <div className="il-wrap-up" role="status">
                    <p>{SITES[shift.site].name} is done for the {night ? 'night' : 'day'}: <b>+{shift.earned} {SITES[shift.site].resource}</b></p>
                    <button type="button" className="vg-btn is-small" onClick={() => setState(s => (shiftOver(s) ? endShift(s) : s))}>
                      {state.shiftIndex + 1 < state.agenda.length ? `On to ${SITES[state.agenda[state.shiftIndex + 1].site].name}` : night ? 'Sleep until dawn' : 'Supper'}
                    </button>
                  </div>
                )}
              </div>
            </section>
          </main>
        </div>
        <IdleHand state={state} onHand={playCard} armed={false} onArm={ignore} onSummon={ignore} />
      </div>
    </DragLayer>
  );
}
