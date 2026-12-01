// Idle village golf (idle.html): an endless game of golf that powers an unattended
// village. The table is on the left, the village it powers on the right.
import { useEffect, useState } from 'react';
import { DragLayer } from '../village/ui/drag';
import { Icon } from '../village/ui/icons';
import {
  BUILDINGS, CYCLE, DAY_MINUTES, ELEMENTS, ELEMENT_NAME, KIN, awake, clockLabel, costText, dayOf, drawTo, goalText, newGame,
  playHand, playPile, redeal, shelveIdea, validSave, type IdleState,
} from './rules/idle';
import * as rules from './rules/idle';
import { IdleBoard } from './ui/IdleBoard';
import { IdleMap } from './ui/IdleMap';
import { EL_ICON } from './ui/IdleCard';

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
  const c = state.construction;
  const up = awake(state);

  return (
    <DragLayer>
      <div className={`vg-app il-app${night ? ' is-night' : ''}`}>
        <header className="il-hud">
          <div className="il-brand"><Icon name="village" size={22} /><span>Hollow</span></div>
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
              onPlay={(i, t) => setState(s => playPile(s, i, t))}
              onDraw={t => setState(s => (s.stock.length ? drawTo(s, t) : redeal(s)))}
              onHand={(id, d) => setState(s => playHand(s, id, d))}
              onShelve={() => setState(shelveIdea)} />
          </section>

          <aside className="il-side">
            <IdleMap state={state} />
            <div className="il-panel il-village">
              <div className="il-panel-head"><h2>Village</h2><span className="il-meta">{state.kin.length} kin · {state.buildings.length} built</span></div>
              <p className="il-line">
                <Icon name={night ? 'moon' : 'sun'} size={18} />
                {up.length ? `${up.map(k => KIN[k].name).join(' and ')} at work` : 'Everyone is asleep: the Hearth keeps the table'}
              </p>
              <p className="il-line">
                <Icon name="village" size={18} />
                {c ? (c.paid ? `Building the ${BUILDINGS[c.building].name}: ${Math.ceil(c.left / 60)}h left` : `${BUILDINGS[c.building].name} waits for ${costText(BUILDINGS[c.building].cost)}`)
                  : state.idea ? `Idea on the table: ${BUILDINGS[state.idea.building].name}` : 'No building planned'}
              </p>
            </div>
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
