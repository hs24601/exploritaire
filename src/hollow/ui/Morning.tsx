// What the night brought: the delve's haul, supper, who came and what grew.
import { GOODS, GOOD_NAMES, KIN, type Good } from '../rules/data';
import { closeMorning, type Game } from '../rules/game';
import { Face, GoodIcon, Icon } from './bits';
import { PackList } from './Delve';
import type { Act } from './Table';

const names = (ids: (keyof typeof KIN)[]) => ids.map(id => KIN[id].name).join(', ').replace(/, ([^,]*)$/, ' and $1');

export function Morning({ game, act }: { game: Game; act: Act }) {
  const { dawn, delve } = game.morning!;
  const tips = GOODS.filter((good: Good) => dawn.tips[good]);
  return <div className="hl-veil is-morning">
    <section className="hl-sheet is-morning" role="dialog" aria-modal="true" aria-label={`Day ${dawn.day}`}>
      <h2><Icon name={dawn.rain ? 'rain' : 'sun'} />Day {dawn.day}{dawn.rain ? ', rain' : ''}</h2>
      {delve && <div className={`hl-haul${delve.fell ? ' is-fell' : ''}`}><p><Icon name="stairs" />{delve.fell ? `Fell on floor ${delve.floor}` : `Back from floor ${delve.floor}`}</p><PackList pack={delve.haul} />
        {delve.haul.freed.map(id => <p key={id}><Face id={id} />{KIN[id].name} is free, and at the gate.</p>)}</div>}
      <ul className="hl-news">
        {game.news.map(line => <li key={line}><Icon name="star" />{line}</li>)}
        {dawn.arrived.filter(id => !delve?.haul.freed.includes(id)).map(id => <li key={id}><Face id={id} />{KIN[id].name} is at the gate</li>)}
        {dawn.hungry.length > 0 && <li className="is-bad"><Icon name="basket" />{names(dawn.hungry)} went to bed hungry</li>}
        {dawn.sore.length > 0 && <li className="is-bad"><Icon name="heart" />{names(dawn.sore)} {dawn.sore.length > 1 ? 'are' : 'is'} sore</li>}
        {dawn.ripe > 0 && <li><Icon name="basket" />{dawn.ripe} plot{dawn.ripe > 1 ? 's' : ''} ripe</li>}
        {tips.length > 0 && <li><Icon name="flower" />Travellers left {tips.map(good => <span key={good} title={GOOD_NAMES[good]}><GoodIcon good={good} />{dawn.tips[good]}</span>)}</li>}
        {dawn.warmed.length > 0 && <li><Icon name="heart" />{names(dawn.warmed)} slept well</li>}
      </ul>
      <button type="button" className="hl-button is-main" autoFocus onClick={() => act(closeMorning)}>Good morning</button>
    </section>
  </div>;
}

export function Won({ game, onClose }: { game: Game; onClose: () => void }) {
  return <div className="hl-veil is-won"><section className="hl-sheet is-won" role="dialog" aria-modal="true">
    <h2>The Haven tree flowers</h2>
    <p className="hl-fact">Day {game.town.day}. {game.town.kin.length} kin call Hollow home.</p>
    <ul className="hl-news"><li><Icon name="paw" />{game.stats.receipts} {game.stats.receipts === 1 ? 'card' : 'cards'} played</li><li><Icon name="bolt" />Longest run {game.stats.bestRun}</li><li><Icon name="stairs" />{game.stats.delves} {game.stats.delves === 1 ? 'trip' : 'trips'} below</li></ul>
    <button type="button" className="hl-button is-main" autoFocus onClick={onClose}>Stay a while</button>
  </section></div>;
}
