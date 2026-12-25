// Under the farm: seven columns, the streak, the foundations, and what the farmer has in mind.
import { memo, type CSSProperties, type PointerEvent } from 'react';
import { POWER_NAMES, RIBBONS, STREAK_STEPS, powerOf, rankLabel } from '../rules/data';
import { project, type Farm } from '../rules/farm';
import { goal } from '../rules/brain';
import type { Rank, Table } from '../../hollow/rules/table';
import { nextVerb } from '../rules/work';
import type { Game } from '../rules/game';
import { Art, Icon, Star, VERB_ART, art, railAt, taskName, verbName } from './bits';

export const Face = ({ rank }: { rank: Rank }) => <span className="fw-face"><b>{rankLabel(rank)}</b><i aria-hidden="true">{rankLabel(rank)}</i></span>;

export const Columns = memo(({ table, refs, onDown, onKey }: {
  table: Table; refs: (column: number, el: HTMLButtonElement | null) => void; onDown: (event: PointerEvent, column: number, rank: Rank) => void; onKey: (column: number) => void;
}) => <div className="fw-columns">
  {table.columns.map((cards, column) => <div key={column} className="fw-column">
    {cards.map((card, row) => {
      const front = row === cards.length - 1;
      return <button key={card.id} type="button" className={`fw-card${front ? '' : ' is-covered'}`} style={{ '--row': row } as CSSProperties} tabIndex={front ? 0 : -1} aria-hidden={!front}
        ref={front ? el => refs(column, el) : undefined} aria-label={`Column ${column + 1}, ${rankLabel(card.rank)}`} onPointerDown={event => { if (front) onDown(event, column, card.rank); }}
        onKeyDown={event => { if (front && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onKey(column); } }}><Face rank={card.rank} /></button>;
    })}
  </div>)}
</div>);

export function Streak({ run }: { run: number }) {
  const power = powerOf(run);
  return <div className={`fw-streak is-${power}`} role="img" aria-label={`Streak of ${run}${power > 1 ? `, ${POWER_NAMES[power]}` : ''}`}>
    <b key={run}>{run}</b>
    <div className="fw-rail"><i style={{ width: `${railAt(run) * 100}%` }} />
      {STREAK_STEPS.map((step, i) => <span key={step} className={`fw-mark is-${i + 2}${run >= step ? ' is-on' : ''}`} style={{ left: `${((i + 1) / STREAK_STEPS.length) * 100}%` }}><Icon name="star" /></span>)}
    </div>
  </div>;
}

/** What the next card will do, on a plank above the farmer's foundation. */
export function Now({ farm, run }: { farm: Farm; run: number }) {
  const verb = nextVerb(farm), target = goal(farm, farm.task);
  const walking = verb === 'walk';
  const left = farm.asleep || (target?.left ?? 0);
  return <div className="fw-now" aria-live="polite">
    <Art name={VERB_ART[verb]} /><b>{walking ? 'Walk to' : verbName(verb)}</b>
    {walking ? <Art name={VERB_ART[farm.task.job]} alt={taskName(farm, farm.task)} /> : left > 1 && !['chat', 'cast', 'find', 'sell'].includes(verb) ? <em>{left}</em> : null}
    <Star power={powerOf(run + 1)} />
  </div>;
}

export function Seat({ game, seat, was, bare, refTo }: { game: Pick<Game, 'seats'>; seat: number; was: Rank | null; /** Nobody stands behind it yet. */ bare?: boolean; refTo: (el: HTMLElement | null) => void }) {
  const rank = game.seats[seat], name = seat ? 'Banks' : 'Hero';
  return <div className={`fw-seat is-${seat ? 'banks' : 'hero'}`} data-drop="seat" data-index={seat} ref={refTo} aria-label={bare ? `The other foundation holds ${rankLabel(rank)}` : `${name} holds ${rankLabel(rank)}`}>
    {was !== null && <span className="fw-card is-was"><Face rank={was} /></span>}
    <span className={`fw-card${was !== null ? ' is-coming' : ''}`}><Face rank={rank} /></span>
    {!bare && <span className="fw-badge"><img src={art(seat ? 'h:banks-face' : 'h:hero-face')} alt="" draggable={false} /></span>}
  </div>;
}

export function Stock({ farm, refTo, onDown, onKey }: { farm: Farm; refTo: (el: HTMLElement | null) => void; onDown: (event: PointerEvent) => void; onKey: () => void }) {
  const { energy, asleep } = farm;
  return <button type="button" className={`fw-stock${energy || asleep ? '' : ' is-weary'}`} aria-label={`New foundation cards. ${energy} energy left`}
    title={asleep ? 'Turn over: new foundation cards for an hour of sleep' : energy ? 'New foundation cards. Ends the streak, takes 1 energy and half an hour' : 'New foundation cards. Ends the streak and takes an hour'}
    onPointerDown={onDown} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onKey(); } }}>
    {Array.from({ length: Math.min(4, Math.max(1, asleep || energy)) }, (_, n) => <i key={n} style={{ '--n': n } as CSSProperties} />)}
    {/* Only this top card travels when a new foundation card is turned up. */}
    <span ref={refTo} className="fw-card is-back" />
    <b>{asleep ? <Art name="moon" /> : energy}</b>
  </button>;
}

export function Agenda({ farm, list }: { farm: Farm; list: { job: Farm['task']['job']; ref: number }[] }) {
  const next = project(farm);
  const done = next ? farm.site !== null ? 1 - farm.site / next.work : (Math.min(1, farm.wood / next.wood) + (next.stone ? Math.min(1, farm.stone / next.stone) : 0) + (next.coins ? Math.min(1, farm.coins / next.coins) : 0)) / (1 + +!!next.stone + +!!next.coins) : 0;
  const need = next && farm.site === null ? ([['wood', 'h:wood'], ['stone', 'h:stone'], ['coins', 'coin']] as const).filter(([what]) => next[what] > farm[what]) : [];
  return <div className="fw-agenda">
    <ol aria-label="Coming up">{list.map((task, i) => <li key={`${task.job}${task.ref}${i}`}><Art name={VERB_ART[task.job]} />{taskName(farm, task)}</li>)}</ol>
    {next && <div className="fw-project" title={next.done}>
      <Art name={next.id === 'arch' ? 'h:gate' : next.id === 'coop' ? 'coop' : next.id === 'lanterns' ? 'h:b-lantern' : `h:b-${next.id}`} />
      <div><b>{next.name}</b><span>{need.length ? need.slice(0, 2).map(([what, icon]) => <small key={what}><Art name={icon} />{next[what] - farm[what]}</small>) : <span className="fw-bar"><i style={{ width: `${done * 100}%` }} /></span>}</span></div>
    </div>}
    {!next && farm.ribbon > 0 && <div className="fw-project"><Art name="ribbon" className={`fw-ribbon is-${farm.ribbon}`} /><div><b>{RIBBONS[farm.ribbon]} ribbon</b><span>Day {farm.fairDay}</span></div></div>}
  </div>;
}
