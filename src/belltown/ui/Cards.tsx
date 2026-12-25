// The golf table as Belltown lays it: every card carries a token of the trade of someone in line for the next shift.
import { memo, useMemo, type CSSProperties, type PointerEvent } from 'react';
import { rankLabel } from '../../furrow/rules/data';
import { Face } from '../../furrow/ui/Tray';
import { WILD, type Rank, type Table } from '../../hollow/rules/table';
import { FEATS, TIMES, powerOf } from '../rules/data';
import { tokenOf, worthOf, type Game, type Token } from '../rules/game';
import { FeatMark, Glyph, TRADE_NAMES, TradeArt } from './bits';

/** A master card has a gilt corner, and wears its mark on the front. */
export const TokenMark = ({ trade, n, feat }: Token) => <><em className={`bt-token is-${trade}${feat ? ' is-feat' : ''}`}><TradeArt trade={trade} /><b key={n}>{n}</b></em>{feat && <span className="bt-feat"><FeatMark feat={feat} /></span>}</>;
/** A card of this shift, face up. */
export const CardFace = ({ rank, token }: { rank: Rank; token?: Token }) => <><Face rank={rank} />{token && <TokenMark {...token} />}</>;

type Deal = Pick<Game, 'seed' | 'shift' | 'run'>;
/** What a card at the front would bring just now changes with the streak and the shift. */
export const useDeal = ({ seed, shift, run }: Deal): Deal => useMemo(() => ({ seed, shift, run }), [seed, shift, run]);

export const Columns = memo(({ table, deal, refs, onDown, onKey }: {
  table: Table; deal: Deal; refs: (column: number, el: HTMLButtonElement | null) => void; onDown: (event: PointerEvent, column: number, rank: Rank, token: Token) => void; onKey: (column: number) => void;
}) => <div className="fw-columns bt-columns">
  {table.columns.map((cards, column) => <div key={column} className="fw-column" style={{ '--c': column } as CSSProperties}>
    {cards.map((card, row) => {
      const front = row === cards.length - 1, plain = tokenOf(deal, card.id), token = front ? { ...plain, n: worthOf(deal, card.id) } : plain, felled = front && deal.shift.felled?.includes(card.id);
      return <button key={card.id} type="button" title={front && token.feat ? `${FEATS[token.trade].name}. ${FEATS[token.trade].tells}` : undefined} className={`fw-card${front ? '' : ' is-covered'}${token.feat ? ' has-feat' : ''}${felled ? ' is-felled' : ''}`} style={{ '--row': row } as CSSProperties} tabIndex={front ? 0 : -1} aria-hidden={!front}
        ref={front ? el => refs(column, el) : undefined} aria-label={`Column ${column + 1}, ${rankLabel(card.rank)}, ${token.n} ${TRADE_NAMES[token.trade]}${token.feat ? `. ${FEATS[token.trade].name}` : ''}`} onPointerDown={event => { if (front) onDown(event, column, card.rank, token); }}
        onKeyDown={event => { if (front && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onKey(column); } }}><Face rank={card.rank} /><TokenMark key={deal.shift.no} {...token} /></button>;
    })}
  </div>)}
</div>);

/** The streak, how many times over it counts, and what lies ahead on it. */
export function Rail({ run, eased, steps }: { run: number; eased: boolean; steps: number[] }) {
  const power = powerOf(run, steps), now = TIMES[power], from = steps[power - 2] ?? 0, along = power > steps.length ? 1 : (power - 1 + (run - from) / (steps[power - 1] - from)) / steps.length;
  const ahead = (i: number) => (i === 1 && !eased ? <Glyph name="wild" /> : i === 2 ? <Glyph name="plan" /> : null);
  return <div className={`fw-streak bt-streak is-${power}`} role="img" aria-label={`Streak of ${run}. Every token counts ${now} times`}>
    <b key={run}>{run}</b>
    <div className="fw-rail"><i style={{ width: `${along * 100}%` }} />
      {steps.map((step, i) => <span key={i} className={`fw-mark is-${i + 2}${run >= step ? ' is-on' : ''}`} style={{ left: `${((i + 1) / steps.length) * 100}%` }}><small>&times;{TIMES[i + 2]}</small>{ahead(i)}</span>)}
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
