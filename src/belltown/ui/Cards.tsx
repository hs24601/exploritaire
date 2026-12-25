// The golf table as Belltown lays it: every card carries a token of the trade of someone in line for the next shift.
import { memo, useMemo, type CSSProperties, type PointerEvent } from 'react';
import { rankLabel } from '../../furrow/rules/data';
import { Face } from '../../furrow/ui/Tray';
import { WILD, type Rank, type Table } from '../../hollow/rules/table';
import { TIMES, powerOf } from '../rules/data';
import { featOf, tokenOf, worthOf, type Game, type Token } from '../rules/game';
import { TRICKS, flies, marked, type Hold } from '../rules/tricks';
import { FeatMark, Glyph, TRADE_NAMES, TradeArt } from './bits';
import { Fly, Frost, Goo, Moon, Roots, Spores, Wall } from './Tricks';

/** A master card has a gilt corner, and wears its mark on the front. */
export const TokenMark = ({ trade, n, feat }: Token) => <><em className={`bt-token is-${trade}${feat ? ' is-feat' : ''}`}><TradeArt trade={trade} /><b key={n}>{n}</b></em>{feat && <span className="bt-feat"><FeatMark feat={feat} /></span>}</>;
/** A card of this shift, face up. */
export const CardFace = ({ rank, token }: { rank: Rank; token?: Token }) => <><Face rank={rank} />{token && <TokenMark {...token} />}</>;

type Deal = Pick<Game, 'seed' | 'shift' | 'run' | 'table'>;
/** What a card at the front would bring just now changes with the streak and the shift. */
export const useDeal = ({ seed, shift, run, table }: Deal): Deal => useMemo(() => ({ seed, shift, run, table }), [seed, shift, run, table]);

/** What holds a column shut. */
const Over = ({ hold }: { hold: Hold }) => (hold.by === 'stone' ? <Wall need={hold.need!} /> : hold.by === 'frost' ? <Frost /> : hold.by === 'root' ? <Roots /> : null);

/** Changes whenever whoever is in line loads the cards anew. */
const stampOf = ({ no, loads }: Game['shift']) => `${no}${loads.map(({ trade, share, n }) => `${trade}${share.toFixed(2)}${n.toFixed(1)}`).join('')}`;
export const Columns = memo(({ table, deal, refs, onDown, onKey, onTurn }: {
  table: Table; deal: Deal; refs: (column: number, el: HTMLButtonElement | null) => void; onDown: (event: PointerEvent, column: number, rank: Rank, token: Token) => void; onKey: (column: number) => void; /** A card that lies face down is turned over. */ onTurn: (column: number) => void;
}) => { const { shift } = deal, stamp = stampOf(shift), moon = shift.trick?.kind === 'dark', lights = flies(shift); return <div className={`fw-columns bt-columns${shift.left === 0 ? ' is-done' : ''}`}>
  {table.columns.map((cards, column) => { const hold = shift.holds?.[column], down = hold?.by === 'dark'; return <div key={column} className={`fw-column${hold && !down ? ' is-bound' : ''}`} style={{ '--c': column } as CSSProperties}>
    {hold && <Over hold={hold} />}{lights.includes(column) && <Fly />}
    {cards.map((card, row) => {
      const front = row === cards.length - 1, plain = tokenOf(deal, card.id), token = front ? { ...plain, n: worthOf(deal, card.id) } : plain, felled = front && shift.felled?.includes(card.id);
      if (moon && (!front || down)) return <button key={card.id} type="button" className={`fw-card is-moon${front ? '' : ' is-covered'}`} style={{ '--row': row } as CSSProperties} tabIndex={front ? 0 : -1} aria-hidden={!front} ref={front ? el => refs(column, el) : undefined} title={front ? TRICKS.dark.tells : undefined} aria-label={`Column ${column + 1}, face down. Turn it over`} onClick={() => { if (front) onTurn(column); }}><Moon /></button>;
      const mark = marked(shift, deal.seed ^ shift.no, card.id), buds = shift.buds?.[card.id] ?? 0, half = shift.halves?.includes(card.id);
      return <button key={card.id} type="button" title={!front ? undefined : hold ? TRICKS[hold.by].tells : mark ? TRICKS[mark].tells : token.feat ? `${featOf(token.trade).name}. ${featOf(token.trade).tells}` : undefined} className={`fw-card${front ? '' : ' is-covered'}${token.feat ? ' has-feat' : ''}${felled ? ' is-felled' : ''}${mark ? ` is-${mark}` : ''}${half ? ' is-half' : ''}${buds ? ` is-bud-${buds}` : ''}${front && !token.n ? ' is-spent' : ''}`} style={{ '--row': row } as CSSProperties} tabIndex={front ? 0 : -1} aria-hidden={!front}
        ref={front ? el => refs(column, el) : undefined} aria-label={`Column ${column + 1}, ${rankLabel(card.rank)}, ${token.n} ${TRADE_NAMES[token.trade]}${token.feat ? `. ${featOf(token.trade).name}` : ''}${mark ? `. ${TRICKS[mark].name}` : ''}${hold ? `. ${TRICKS[hold.by].name}${hold.need ? ` until a streak of ${hold.need}` : ''}` : ''}`} onPointerDown={event => { if (front) onDown(event, column, card.rank, token); }}
        onKeyDown={event => { if (front && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onKey(column); } }}>{mark === 'spore' ? <Face key={card.rank} rank={card.rank} /> : <Face rank={card.rank} />}{mark === 'split' ? <Goo /> : mark === 'spore' ? <Spores /> : null}<TokenMark key={stamp} {...token} /></button>;
    })}
  </div>; })}
</div>; });

/** The streak, how many times over it counts, and what lies ahead on it. */
export function Rail({ run, eased, steps, party, calls }: { run: number; eased: boolean; steps: number[]; party?: boolean; /** In the opening, a good streak brings one more person with the bell. */ calls?: boolean }) {
  const power = powerOf(run, steps), now = TIMES[power], from = steps[power - 2] ?? 0, along = power > steps.length ? 1 : (power - 1 + (run - from) / (steps[power - 1] - from)) / steps.length;
  // On the road the second step breaks a foe, and the third brings the wild card.
  const ahead = (i: number) => (calls !== undefined ? i === 1 && calls ? <Glyph name="folk" /> : null : party ? i === 1 ? <Glyph name="break" /> : i === 2 && !eased ? <Glyph name="wild" /> : null : i === 1 && !eased ? <Glyph name="wild" /> : i === 2 ? <Glyph name="plan" /> : null);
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
