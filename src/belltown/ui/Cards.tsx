// The golf table as Belltown lays it: every card carries a token of the trade of someone in line for the next shift.
import { memo, useMemo, type CSSProperties, type PointerEvent } from 'react';
import { railAt } from '../../furrow/ui/bits';
import { rankLabel } from '../../furrow/rules/data';
import { Face } from '../../furrow/ui/Tray';
import { WILD, type Rank, type Table } from '../../hollow/rules/table';
import { FIND_AT, STREAK_STEPS, TIMES, WILD_AT, powerOf } from '../rules/data';
import { tokenOf, type Game, type Token } from '../rules/game';
import { Glyph, TRADE_NAMES, TradeArt } from './bits';

export const TokenMark = ({ trade, n }: Token) => <em className={`bt-token is-${trade}`}><TradeArt trade={trade} /><b>{n}</b></em>;
/** A card of this shift, face up. */
export const CardFace = ({ rank, token }: { rank: Rank; token?: Token }) => <><Face rank={rank} />{token && <TokenMark {...token} />}</>;

type Deal = Pick<Game, 'seed' | 'shift'>;
/** What the cards carry changes only when a new shift lines up, however often the table does. */
export const useDeal = ({ seed, shift }: Deal): Deal => useMemo(() => ({ seed, shift }), [seed, shift.no, shift.loads]);

export const Columns = memo(({ table, deal, refs, onDown, onKey }: {
  table: Table; deal: Deal; refs: (column: number, el: HTMLButtonElement | null) => void; onDown: (event: PointerEvent, column: number, rank: Rank, token: Token) => void; onKey: (column: number) => void;
}) => <div className="fw-columns bt-columns">
  {table.columns.map((cards, column) => <div key={column} className="fw-column" style={{ '--c': column } as CSSProperties}>
    {cards.map((card, row) => {
      const front = row === cards.length - 1, token = tokenOf(deal, card.id);
      return <button key={card.id} type="button" className={`fw-card${front ? '' : ' is-covered'}`} style={{ '--row': row } as CSSProperties} tabIndex={front ? 0 : -1} aria-hidden={!front}
        ref={front ? el => refs(column, el) : undefined} aria-label={`Column ${column + 1}, ${rankLabel(card.rank)}, ${token.n} ${TRADE_NAMES[token.trade]}`} onPointerDown={event => { if (front) onDown(event, column, card.rank, token); }}
        onKeyDown={event => { if (front && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onKey(column); } }}><Face rank={card.rank} /><TokenMark key={deal.shift.no} {...token} /></button>;
    })}
  </div>)}
</div>);

/** The streak, how many times over it counts, and what lies ahead on it. */
export function Rail({ run, eased }: { run: number; eased: boolean }) {
  const power = powerOf(run), now = TIMES[power];
  const ahead = (step: number) => (step === WILD_AT && !eased ? <Glyph name="wild" /> : step === FIND_AT ? <Glyph name="plan" /> : null);
  return <div className={`fw-streak bt-streak is-${power}`} role="img" aria-label={`Streak of ${run}. Every token counts ${now} times`}>
    <b key={run}>{run}</b>
    <div className="fw-rail"><i style={{ width: `${railAt(run) * 100}%` }} />
      {STREAK_STEPS.map((step, i) => <span key={step} className={`fw-mark is-${i + 2}${run >= step ? ' is-on' : ''}`} style={{ left: `${((i + 1) / STREAK_STEPS.length) * 100}%` }}><small>&times;{TIMES[i + 2]}</small>{ahead(step)}</span>)}
    </div>
  </div>;
}

/** Wild cards in hand. Laid on a foundation, one lets the next card be any at all. */
export function Hand({ wilds, onDown, onKey }: { wilds: number; onDown: (event: PointerEvent) => void; onKey: () => void }) {
  if (!wilds) return null;
  return <div className="bt-hand" aria-label={`${wilds} wild card${wilds > 1 ? 's' : ''}`}>{Array.from({ length: wilds }, (_, n) => <button key={n} type="button" className="fw-card bt-wild" style={{ '--n': n } as CSSProperties} aria-label="Wild card" title="Lay it on a foundation: the next card can be any at all"
    onPointerDown={onDown} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onKey(); } }}><Face rank={WILD} /></button>)}</div>;
}
export const WildFace = () => <span className="fw-card is-held bt-wild"><Face rank={WILD} /></span>;
