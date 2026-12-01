// Idle village golf (idle.html): an endless game of golf that powers an unattended
// village. The village takes most of the screen; the active worksite's table sits beside
// it. Kin choose their own work; each site's crew plays until its stock is spent, then
// the table moves on to the next site on its own.
import { useCallback, useEffect, useState } from 'react';
import { DragLayer } from '../village/ui/drag';
import { Icon } from '../village/ui/icons';
import {
  KIN, RESOURCES, SITES, WEATHER, clockLabel, clockMinutes, drawTo, endShift, goalText, newGame,
  playHand, playPile, shelveIdea, shiftOver, validSave, type HandDrop, type IdleState, type Receipt, type Target,
} from './rules/idle';
import * as rules from './rules/idle';
import { IdleBoard } from './ui/IdleBoard';
import { IdleMap } from './ui/IdleMap';
import { RES_ICON, SITE_ICON } from './ui/IdleCard';
import { useIdleAutoSolve } from './ui/useIdleAutoSolve';
import { cancelFlight, flyReceipt, targetSelector } from './ui/receiptFlight';

const SAVE_KEY = 'exploritaire.idle.v2';
/** How long a finished table lingers before the crew packs up and the next site deals. */
const NEXT_SITE_MS = 3000;
const RES_NAME = { wood: 'Wood', food: 'Food', stone: 'Stone' } as const;

function load(): IdleState {
  const q = new URLSearchParams(window.location.search);
  if (q.has('new')) return newGame();
  const seed = Number(q.get('seed'));
  if (Number.isFinite(seed) && seed > 0) return newGame(seed);
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const s = raw ? JSON.parse(raw) : null;
    if (validSave(s)) return s;
  } catch { /* private mode or a bad save */ }
  return newGame();
}

export function IdleApp() {
  const [state, setState] = useState<IdleState>(load);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch { /* private mode */ }
  }, [state]);
  // Dev handle for layout checks and playtests.
  useEffect(() => { (window as unknown as { __idle: unknown }).__idle = { state, set: setState, rules }; }, [state]);

  const night = state.phase === 'night';
  const table = state.table;
  const over = shiftOver(state);

  // Out of stock and out of moves: the crew's daylight is spent. Move on by itself after a beat.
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
  const auto = useIdleAutoSolve(state, menu || over, useCallback((m: Receipt) => play(m.pile, m.target), [play]));
  useEffect(() => () => cancelFlight(), []);

  const shift = state.agenda[state.shiftIndex];
  const left = table ? Math.max(0, table.stock.length) : 0;

  return (
    <DragLayer>
      <div className={`vg-app il-app${night ? ' is-night' : ''}`}>
        <header className="il-hud">
          <div className="il-day">
            <span className="il-day-n">Day {state.day}</span>
            <span className="il-clock"><Icon name={night ? 'moon' : 'sun'} size={18} />{clockLabel(clockMinutes(state))}</span>
            <span className="il-weather" title={WEATHER[state.weather].note}>{night ? 'Night' : WEATHER[state.weather].name}</span>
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
          <button type="button" className="vg-iconbtn il-auto" data-auto-solve title="Auto: tap to play the best next card, hold to keep playing (or tap / hold Ctrl). Never draws."
            aria-label="Auto-solve" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); auto.press('pointer'); }}
            onPointerUp={() => auto.release('pointer')} onPointerCancel={() => auto.release('pointer')} onLostPointerCapture={() => auto.release('pointer')}>
            <Icon name="chain" size={20} />
          </button>
          <div className="il-menu">
            <button type="button" className="vg-iconbtn" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name="menu" /></button>
            {menu && (
              <div className="il-menu-pop" role="menu">
                <button type="button" className="vg-btn is-small is-danger" onClick={() => { setState(newGame()); setMenu(false); }}>New village</button>
              </div>
            )}
          </div>
        </header>

        <main className="il-main">
          <section className="il-village" aria-label="The village">
            <IdleMap state={state} />
            <div className="il-under">
              <div className="il-panel il-charter">
                <div className="il-panel-head"><h2>Charter</h2></div>
                <ul>
                  {state.goals.map(g => (
                    <li key={g.kind} className={g.done ? 'is-done' : undefined}>
                      <span className="il-check" aria-hidden="true">{g.done ? '✓' : ''}</span>{goalText(g)}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="il-panel il-log" aria-live="polite">
                {state.log.slice(-4).reverse().map(l => <p key={l.id} className={`is-${l.tone}`}>{l.text}</p>)}
              </div>
            </div>
          </section>

          <section className="il-table" aria-label="Worksite table">
            {table && (
              <header className="il-table-head">
                <h2 className="il-site-title"><Icon name={SITE_ICON[table.site]} size={20} />{SITES[table.site].name}</h2>
                {shift && shift.combos.length > 0 && <span className="il-combos" title="Crew combo: extra stock">{shift.combos.join(' · ')}</span>}
                <span className="il-daylight" role="meter" aria-label={`Daylight: ${table.used} of ${table.budget} stock spent`} aria-valuenow={table.used} aria-valuemin={0} aria-valuemax={table.budget}
                  title={`${left} stock left. Each draw spends a share of the crew's ${night ? 'night' : 'day'}.`}>
                  <i style={{ width: `${(100 * table.used) / Math.max(1, table.budget)}%` }} />
                </span>
              </header>
            )}
            <div className={`il-felt${over ? ' is-over' : ''}`}>
              <IdleBoard state={state}
                onPlay={play}
                onDraw={t => setState(s => drawTo(s, t))}
                onHand={playCard}
                onShelve={() => setState(shelveIdea)} />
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
    </DragLayer>
  );
}
