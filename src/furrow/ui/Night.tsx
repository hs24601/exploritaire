// The day's takings, on a slate beside the sleeping farm. Dream cards play on underneath it.
import { GOODS, RIBBONS } from '../rules/data';
import type { Farm } from '../rules/farm';
import { Art, Icon, Star, goodArt } from './bits';

export function DaySlate({ farm }: { farm: Farm }) {
  const { today } = farm;
  const goods = GOODS.filter(good => today.goods[good]);
  return <aside className="fw-slate" aria-label={`Day ${farm.day}`}>
    <h2>Day {farm.day}</h2>
    <ul className="fw-sums"><li><Art name="coin" /><b>{today.coins}</b></li><li><Icon name="star" /><b>{today.best}</b> best streak</li></ul>
    {goods.length > 0 && <ul className="fw-haul">{goods.map(good => <li key={good}><Art name={goodArt(good)} />
      {today.goods[good]!.map((n, i) => (n ? <span key={i}>{n}<Star power={i + 1} /></span> : null))}</li>)}</ul>}
    <p><Art name="moon" />{farm.asleep} {farm.asleep === 1 ? 'hour' : 'hours'} to sunrise</p>
  </aside>;
}

export function Fair({ farm, onClose }: { farm: Farm; onClose: () => void }) {
  return <div className="fw-veil"><section className="fw-sheet" role="dialog" aria-label="Spring fair">
    <Art name="ribbon" className={`fw-ribbon is-${farm.ribbon}`} />
    <h2>{RIBBONS[farm.ribbon]} ribbon</h2>
    <p>The spring fair, day {farm.fairDay}</p>
    <ul className="fw-sums"><li><b>{farm.total.cards}</b> cards</li><li><b>{farm.total.best}</b> best streak</li><li><Art name="coin" /><b>{farm.total.coins}</b></li></ul>
    <button type="button" className="fw-button" onClick={onClose}>Keep farming</button>
  </section></div>;
}
