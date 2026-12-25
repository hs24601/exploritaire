// Beside the cards: what this shift has collected, the stock, and the three plans the town would like.
import type { CSSProperties, PointerEvent } from 'react';
import { rankLabel } from '../../furrow/rules/data';
import { Face as Rank } from '../../furrow/ui/Tray';
import { LOAD, SITES, TOWER_AT, type Kind, type Trade } from '../rules/data';
import type { Game, Shift } from '../rules/game';
import { MARKS, abroad, costOf, planOf, sites, someone, type Town } from '../rules/town';
import { artOf, knows, reach } from '../rules/trip';
import { FILLS, ROLES } from '../rules/wilds';
import { Count, Glyph, GoodArt, PlanArt, TRADE_NAMES, TradeArt } from './bits';
import { Face } from './Folk';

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
  const { cards, party, left } = shift, pulls = left === 0 ? 0 : shift.pulls;
  return <button type="button" className={`fw-stock bt-pull${pulls ? '' : ' is-bell'}`} style={{ '--wind': 1 - Math.exp(-cards / 14) } as React.CSSProperties} aria-label={pulls ? `New foundation cards. ${pulls} left this shift` : party ? 'Sound the horn' : 'Ring the bell'} title={pulls ? 'New foundation cards. The streak ends' : party ? 'Sound the horn: the party spends what you collected' : 'Ring the bell: this shift goes to work, and the next one lines up'}
    onPointerDown={onDown} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onKey(); } }}>
    {Array.from({ length: Math.min(4, pulls) }, (_, n) => <i key={n} style={{ '--n': n } as React.CSSProperties} />)}
    {!!left && <small className={`bt-count${left < 6 ? ' is-low' : ''}`} title={`${left} more cards before the horn`} aria-label={`${left} more cards before the horn`}><Glyph name="card" />{left}</small>}
    <span ref={refTo} className={`fw-card ${pulls ? 'is-back' : 'bt-rope'}`} /><b>{pulls || <em key={struck}><Glyph name={party ? 'horn' : 'bell'} /></em>}</b>
  </button>;
}

/** On the road everyone has a foundation of their own. It says what counts for more in their hands, and how close their art is. */
export function Own({ game, seat, was, aimed, refTo }: { game: Game; seat: number; was: Game['seats'][number] | null; /** The next card is meant for them. */ aimed: boolean; refTo: (el: HTMLElement | null) => void }) {
  const { shift, trip, town } = game, rank = game.seats[seat], id = shift.crew[seat], person = id === undefined ? undefined : town.folk[id], arm = shift.hands?.[seat], known = person ? knows(person) : 0;
  const fuel = (trip?.party.find(f => f.id === id)?.fuel ?? 0) + (shift.dealt?.[seat].fuel ?? 0), lit = person ? reach(person, fuel) : 0, next = FILLS[Math.min(known, lit + 1) - 1] ?? 0, from = lit < known ? FILLS[lit - 1] ?? 0 : 0, full = known > 0 && lit === known;
  return <div className={`fw-seat bt-own${aimed ? ' is-aimed' : ''}${full ? ' is-lit' : ''}`} data-drop="seat" data-index={seat} ref={refTo} aria-label={person ? `${person.name} holds ${rankLabel(rank)}. ${arm ? `${TRADE_NAMES[arm]} count for half again here. ` : ''}${lit ? `${artOf(person, lit).name} is ready` : `${fuel} of ${next} flames`}` : `Nobody stands here. It holds ${rankLabel(rank)}`}>
    {was !== null && <span className="fw-card is-was"><Rank rank={was} /></span>}
    <span className={`fw-card${was !== null ? ' is-coming' : ''}`}><Rank rank={rank} /></span>
    {person && <><span className="bt-who" title={`${person.name}, ${ROLES[person.calling].name.toLowerCase()}. ${arm ? `In their hands ${TRADE_NAMES[arm]} count for half again` : ''}`}><Face person={person} /></span>{arm && <span className="bt-arm"><TradeArt trade={arm} /></span>}
      <span className="bt-art" title={lit ? `${artOf(person, lit).name}: ${artOf(person, lit).tells.toLowerCase()}` : `${artOf(person, 1).name} needs ${FILLS[0]} flames`}><i style={{ '--much': full ? 1 : Math.min(1, (fuel - from) / Math.max(1, next - from)) } as CSSProperties} /><b key={lit}>{lit ? artOf(person, lit).name : <TradeArt trade="flame" />}</b></span></>}
  </div>;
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

/** What someone does with their days. */
export const DOES: Record<Trade, string> = { food: 'gathers food', wood: 'cuts wood', stone: 'breaks stone', build: 'builds' };
/** Someone on the road, in the opening. Once the bell has brought them they can be taken in like a plan: every card holds one more for each. */
function Comer({ town, who, onDown, onKey }: { town: Town; who: number; onDown: (event: PointerEvent, who: number) => void; onKey: (who: number) => void }) {
  const person = someone({ ...town }, who), trade = person.love as Trade, here = town.calls > 0;
  return <li><button type="button" className={`bt-plan bt-comer${here ? ' is-here' : ''}`} disabled={!here} title={here ? `${person.name} ${DOES[trade]}. Every card holds ${LOAD} more` : `${person.name} is on the road, and comes when the bell rings`} aria-label={`${person.name}, who ${DOES[trade]}. ${here ? `Every card holds ${LOAD} more` : 'Still on the road'}`}
    onPointerDown={event => onDown(event, who)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onKey(who); } }}>
    <Face person={person} /><span><b>{person.name}</b><small>{here ? <><i><TradeArt trade={trade} /></i><i>+{LOAD}</i></> : <><i><TradeArt trade={trade} /></i><i><Glyph name="bell" /></i></>}</small></span>
  </button></li>;
}

export function Plans({ town, onDown, onKey, onComer, onTake }: { town: Town; onDown: (event: PointerEvent, kind: Kind) => void; onKey: (kind: Kind) => void; onComer: (event: PointerEvent, who: number) => void; onTake: (who: number) => void }) {
  const busy = sites(town).length >= SITES, road = abroad(town);
  return <ul className={`bt-plans${busy ? ' is-busy' : ''}`} aria-label="Plans">{town.offer.map(kind => {
    const plan = planOf(town, kind), cost = costOf(town, kind);
    return <li key={kind}><button type="button" className="bt-plan" disabled={busy} title={busy ? 'Three sites are open. One must finish first' : plan.tells} aria-label={`${plan.name}. ${plan.tells}. ${cost.wood} wood${cost.stone ? `, ${cost.stone} stone` : ''}`}
      onPointerDown={event => onDown(event, kind)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onKey(kind); } }}>
      <PlanArt kind={kind === 'tower' && town.bell > 1 ? 'great' : kind} />
      <span><b>{plan.name}</b><small><i><GoodArt good="wood" />{cost.wood}</i>{cost.stone > 0 && <i><GoodArt good="stone" />{cost.stone}</i>}</small></span>
    </button></li>;
  })}{road.map(who => <Comer key={who} town={town} who={who} onDown={onComer} onKey={onTake} />)}{!road.length && town.offer.length < 3 && <Dream town={town} />}</ul>;
}
