// The golf table as Belltown lays it: every card carries a token of the trade of someone in line for the next shift.
import { memo, useMemo, type CSSProperties, type PointerEvent } from 'react';
import { rankLabel } from '../../furrow/rules/data';
import { Face } from '../../furrow/ui/Tray';
import { WILD, type Rank, type Table } from '../../hollow/rules/table';
import { TIMES, powerOf } from '../rules/data';
import { featOf, tokenOf, worthOf, type Game, type Token } from '../rules/game';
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
  {table.columns.map((cards, column) => <div key={column} className={`fw-column${table.bound[column] ? ' is-bound' : ''}`} style={{ '--c': column } as CSSProperties}>
    {table.bound[column] && <Roots />}
    {cards.map((card, row) => {
      const front = row === cards.length - 1, plain = tokenOf(deal, card.id), token = front ? { ...plain, n: worthOf(deal, card.id) } : plain, felled = front && deal.shift.felled?.includes(card.id);
      return <button key={card.id} type="button" title={front && token.feat ? `${featOf(token.trade).name}. ${featOf(token.trade).tells}` : undefined} className={`fw-card${front ? '' : ' is-covered'}${token.feat ? ' has-feat' : ''}${felled ? ' is-felled' : ''}`} style={{ '--row': row } as CSSProperties} tabIndex={front ? 0 : -1} aria-hidden={!front}
        ref={front ? el => refs(column, el) : undefined} aria-label={`Column ${column + 1}, ${rankLabel(card.rank)}, ${token.n} ${TRADE_NAMES[token.trade]}${token.feat ? `. ${featOf(token.trade).name}` : ''}`} onPointerDown={event => { if (front) onDown(event, column, card.rank, token); }}
        onKeyDown={event => { if (front && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onKey(column); } }}><Face rank={card.rank} /><TokenMark key={deal.shift.no} {...token} /></button>;
    })}
  </div>)}
</div>);

/** Roots hold a column fast until the one beside it is played from. */
const Roots = () => <svg className="bt-roots" viewBox="0 0 84 104" preserveAspectRatio="none" aria-label="Held by roots. Play the column beside it to free it" role="img"><g fill="none" stroke="#4a2f22" strokeLinecap="round"><path d="M-4 98C22 88 20 58 44 50S74 22 88 8" strokeWidth="11" /><path d="M88 100C62 90 66 66 42 56S14 26-4 18" strokeWidth="9" /><path d="M30 108C34 90 52 84 60 66" strokeWidth="6" /></g><g fill="none" stroke="#8a5f42" strokeLinecap="round"><path d="M-4 95C20 85 18 56 42 48S72 20 86 6" strokeWidth="3" /><path d="M86 97C62 87 64 64 41 54" strokeWidth="2.500" /></g><path d="M20 74l-9-5M56 40l3-11M66 78l10-4" stroke="#d8b98a" strokeWidth="4" strokeLinecap="round" /></svg>;

/** The streak, how many times over it counts, and what lies ahead on it. */
export function Rail({ run, eased, steps, party }: { run: number; eased: boolean; steps: number[]; party?: boolean }) {
  const power = powerOf(run, steps), now = TIMES[power], from = steps[power - 2] ?? 0, along = power > steps.length ? 1 : (power - 1 + (run - from) / (steps[power - 1] - from)) / steps.length;
  // On the road the second step breaks a foe, and the third brings the wild card.
  const ahead = (i: number) => (party ? i === 1 ? <Glyph name="break" /> : i === 2 && !eased ? <Glyph name="wild" /> : null : i === 1 && !eased ? <Glyph name="wild" /> : i === 2 ? <Glyph name="plan" /> : null);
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
