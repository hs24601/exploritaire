// Beside the cards: who the next card will move, the stock, and the three plans the town would like.
import type { PointerEvent } from 'react';
import { Star } from '../../furrow/ui/bits';
import { DRAW_TIME, SITES, TOWER_AT, powerOf, type Kind } from '../rules/data';
import { answering, costOf, planOf, sites, type Town } from '../rules/town';
import { Glyph, GoodArt, PlanArt } from './bits';

/** Who will answer the next card. A longer streak rings louder, and more of the town hears. */
export function Hears({ town, run }: { town: Town; run: number }) {
  const power = powerOf(run + 1);
  return <div className="fw-now bt-hears" aria-live="polite" title="Everyone who hears the bell does one thing. A streak makes it louder.">
    <Glyph name="bell" /><b>{answering(town, power)}</b><span>of {town.folk.length} hear</span><Star power={power} />
  </div>;
}

export function Pile({ refTo, onDown, onKey }: { refTo: (el: HTMLElement | null) => void; onDown: (event: PointerEvent) => void; onKey: () => void }) {
  return <button type="button" className="fw-stock" aria-label="New foundation cards" title={`New foundation cards. The bell rests: the streak ends and ${DRAW_TIME} minutes go by`}
    onPointerDown={onDown} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onKey(); } }}>
    {[0, 1, 2].map(n => <i key={n} style={{ '--n': n } as React.CSSProperties} />)}
    <span ref={refTo} className="fw-card is-back" /><b><Glyph name="bell" /></b>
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
