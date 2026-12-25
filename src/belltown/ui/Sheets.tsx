// The evening's slate, and the page that turns when the great bell is hung.
import { Icon, Star } from '../../furrow/ui/bits';
import { GOODS, powerOf } from '../rules/data';
import { beds, comers, type Town } from '../rules/town';
import { Glyph, GoodArt, PlanArt } from './bits';

export function Supper({ town }: { town: Town }) {
  const { today } = town, come = comers(town), spare = beds(town) - town.folk.length;
  return <aside className="fw-slate bt-slate" aria-label={`Day ${town.day} is done`}>
    <h2>Day {town.day}</h2>
    <ul className="fw-sums"><li><Glyph name="bell" /><b>{today.cards}</b></li><li title="Best streak"><Icon name="star" /><b>{today.best}</b><Star power={powerOf(today.best)} /></li>{today.built.length > 0 && <li title="Built today"><PlanArt kind="cottage" /><b>{today.built.length}</b></li>}</ul>
    <ul className="fw-sums">{GOODS.map(good => <li key={good}><GoodArt good={good} /><b>+{today.made[good]}</b></li>)}</ul>
    <p>{today.short ? `${today.short} went to bed hungry` : come ? `${come} heard the bell and will come at dawn` : spare > 0 ? 'Nobody new tomorrow' : 'Every bed is full'}</p>
  </aside>;
}
export function Great({ town, onClose }: { town: Town; onClose: () => void }) {
  return <div className="fw-veil"><section className="fw-sheet bt-great" role="dialog" aria-modal="true" aria-label="The great bell rings">
    <PlanArt kind="great" /><h2>The great bell rings</h2>
    <p>The whole valley hears it.</p>
    <ul className="fw-sums"><li>Day <b>{town.sung}</b></li><li><b>{town.total.cards}</b> cards</li><li><Glyph name="folk" /><b>{town.folk.length}</b></li><li><Icon name="star" /><b>{town.total.best}</b></li></ul>
    <button type="button" className="fw-button is-main" onClick={onClose}>Keep playing</button>
  </section></div>;
}
