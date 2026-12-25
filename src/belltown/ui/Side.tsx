// Beside the cards: what this shift has collected, the stock, and the three plans the town would like.
import type { PointerEvent } from 'react';
import { SITES, TOWER_AT, type Kind } from '../rules/data';
import type { Shift } from '../rules/game';
import { MARKS, costOf, planOf, sites, type Town } from '../rules/town';
import { Count, Glyph, GoodArt, PlanArt, TRADE_NAMES, TradeArt } from './bits';

/** Everything the cards of this shift have given its line to do. The bar is what is left of the shift at work. Out on the road, what they are up against stands beside it. */
export function Tokens({ shift, left, needs = {} }: { shift: Shift; left: number; needs?: { sword?: number; shield?: number } }) {
  const shown = MARKS.filter(trade => shift.got[trade] > 0 || shift.loads.some(load => load.trade === trade));
  return <ul className={`fw-now bt-got${shown.length > 3 ? ' is-many' : ''}${shift.party ? ' is-party' : ''}`} aria-label="Collected for the next shift">
    {shown.map(trade => { const need = trade === 'sword' || trade === 'shield' ? needs[trade] : undefined; return <li key={trade} data-trade={trade} className={need && shift.got[trade] >= need ? 'is-met' : ''} style={need ? { '--much': Math.min(1, shift.got[trade] / need) } as React.CSSProperties : undefined} title={`${shift.got[trade]} ${TRADE_NAMES[trade]}${need ? trade === 'sword' ? `. They have ${need} health between them` : `. They would do ${need} harm` : ''}`}><TradeArt trade={trade} /><Count n={shift.got[trade]} />{need !== undefined && <em />}</li>; })}
    {!shift.party && <i className="bt-left" style={{ scale: `${left} 1` }} />}
  </ul>;
}

/** The stock of this shift. When it has run out, what is left is the bell pull. */
export function Pile({ shift, struck, refTo, onDown, onKey }: { shift: Shift; struck: number; refTo: (el: HTMLElement | null) => void; onDown: (event: PointerEvent) => void; onKey: () => void }) {
  const { pulls, cards, party } = shift;
  return <button type="button" className={`fw-stock bt-pull${pulls ? '' : ' is-bell'}`} style={{ '--wind': 1 - Math.exp(-cards / 14) } as React.CSSProperties} aria-label={pulls ? `New foundation cards. ${pulls} left this shift` : party ? 'Sound the horn' : 'Ring the bell'} title={pulls ? 'New foundation cards. The streak ends' : party ? 'Sound the horn: the party spends what you collected' : 'Ring the bell: this shift goes to work, and the next one lines up'}
    onPointerDown={onDown} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onKey(); } }}>
    {Array.from({ length: Math.min(4, pulls) }, (_, n) => <i key={n} style={{ '--n': n } as React.CSSProperties} />)}
    <span ref={refTo} className={`fw-card ${pulls ? 'is-back' : 'bt-rope'}`} /><b>{pulls || <em key={struck}><Glyph name={party ? 'horn' : 'bell'} /></em>}</b>
  </button>;
}

/** With the lots all taken, the corner shows what the town is working toward: the next bell. */
function Dream({ town }: { town: Town }) {
  const tower = sites(town).find(p => p.kind === 'tower'), want = TOWER_AT[town.bell as 1] ?? 0, { name } = planOf(town, 'tower');
  if (town.bell > 2) return <li className="bt-dream"><PlanArt kind="great" /><span><b>Great bell</b><small>Day {town.sung}</small></span></li>;
  if (!tower) return town.offer.includes('tower') ? null : <li className="bt-dream is-far"><PlanArt kind={town.bell > 1 ? 'great' : 'tower'} /><span><b>{name}</b><small><i><Glyph name="folk" />{town.folk.length}/{want}</i></small></span></li>;
  const { need } = tower, lacks = (['wood', 'stone'] as const).filter(good => need[good] > tower[good]);
  return <li className="bt-dream"><PlanArt kind={town.bell > 1 ? 'great' : 'tower'} /><span><b>{name}</b>
    <span className="fw-bar"><i style={{ width: `${tower.work / need.work * 100}%` }} /></span>
    <small>{lacks.map(good => <i key={good}><GoodArt good={good} />{need[good] - tower[good]}</i>)}</small></span></li>;
}

export function Plans({ town, onDown, onKey }: { town: Town; onDown: (event: PointerEvent, kind: Kind) => void; onKey: (kind: Kind) => void }) {
  const busy = sites(town).length >= SITES;
  return <ul className={`bt-plans${busy ? ' is-busy' : ''}`} aria-label="Plans">{town.offer.map(kind => {
    const plan = planOf(town, kind), cost = costOf(town, kind);
    return <li key={kind}><button type="button" className="bt-plan" disabled={busy} title={busy ? 'Three sites are open. One must finish first' : plan.tells} aria-label={`${plan.name}. ${plan.tells}. ${cost.wood} wood${cost.stone ? `, ${cost.stone} stone` : ''}`}
      onPointerDown={event => onDown(event, kind)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onKey(kind); } }}>
      <PlanArt kind={kind === 'tower' && town.bell > 1 ? 'great' : kind} />
      <span><b>{plan.name}</b><small><i><GoodArt good="wood" />{cost.wood}</i>{cost.stone > 0 && <i><GoodArt good="stone" />{cost.stone}</i>}</small></span>
    </button></li>;
  })}{town.offer.length < 3 && <Dream town={town} />}</ul>;
}
