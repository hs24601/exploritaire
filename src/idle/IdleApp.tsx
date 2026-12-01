// Idle village golf (idle.html): an endless game of golf that powers an unattended
// village. The table is on the left, the village it powers on the right.
import { useCallback, useEffect, useState } from 'react';
import { DragLayer } from '../village/ui/drag';
import { Icon } from '../village/ui/icons';
import {
  CYCLE, DAY_MINUTES, ELEMENTS, ELEMENT_NAME, clockLabel, dayOf, drawTo, goalText, newGame,
  playHand, playPile, redeal, shelveIdea, validSave, type HandDrop, type IdleState, type Receipt, type Target,
} from './rules/idle';
import * as rules from './rules/idle';
import { IdleBoard } from './ui/IdleBoard';
import { IdleMap } from './ui/IdleMap';
import { EL_ICON } from './ui/IdleCard';
import { useIdleAutoSolve } from './ui/useIdleAutoSolve';
import { cancelFlight, flyReceipt, targetSelector } from './ui/receiptFlight';

const SAVE_KEY = 'exploritaire.idle.v1';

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
  const minuteOfDay = ((state.minutes % CYCLE) + CYCLE) % CYCLE;
  const phaseLeft = night ? CYCLE - minuteOfDay : DAY_MINUTES - minuteOfDay;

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
  const auto = useIdleAutoSolve(state, menu, useCallback((m: Receipt) => play(m.pile, m.target), [play]));
  useEffect(() => () => cancelFlight(), []);

  return (
    <DragLayer>
      <div className={`vg-app il-app${night ? ' is-night' : ''}`}>
        <header className="il-hud">
          <div className="il-day">
            <span className="il-day-n">Day {dayOf(state.minutes)}</span>
            <span className="il-clock"><Icon name={night ? 'moon' : 'sun'} size={18} />{clockLabel(state.minutes)}</span>
            <span className="il-phase" title={night ? 'Night: most kin sleep, the deal is small and dark' : 'Day: the full crew and a wide deal'}>
              {night ? 'Night' : 'Day'} · {Math.floor(phaseLeft / 60)}h {phaseLeft % 60}m to {night ? 'dawn' : 'dusk'}
            </span>
            {state.freeDraws > 0 && <span className="il-free" title="Sundial: your next draw takes no time">Free draw</span>}
          </div>
          <div className="il-stores">
            {ELEMENTS.map(e => (
              <span key={e} className={`vg-store is-${e === 'wood' ? 'lumber' : e}`} title={ELEMENT_NAME[e]}>
                <Icon name={EL_ICON[e]} size={18} /><b>{state.res[e]}</b>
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
          <section className="il-table" aria-label="Golf table">
            <IdleBoard state={state}
              onPlay={play}
              onDraw={t => setState(s => (s.stock.length ? drawTo(s, t) : redeal(s)))}
              onHand={playCard}
              onShelve={() => setState(shelveIdea)} />
          </section>

          <aside className="il-side">
            <IdleMap state={state} />
            <div className="il-panel il-charter">
              <div className="il-panel-head"><h2>Charter</h2><span className="il-meta">today</span></div>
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
          </aside>
        </main>
      </div>
    </DragLayer>
  );
}
