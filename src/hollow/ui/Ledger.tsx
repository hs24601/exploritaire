// Beside a town shift: what the crew has gathered, and who is watching.
import { GOODS, KIN } from '../rules/data';
import { heartsNeeded } from '../rules/town';
import type { Game } from '../rules/game';
import { Face, GoodIcon, Pips } from './bits';

export function Ledger({ game }: { game: Game }) {
  const { gains } = game.shift!;
  const got = GOODS.filter(good => gains[good]);
  const guest = game.town.guests[0];
  return <>
    <aside className="hl-side is-left">
      <h2>This shift</h2>
      {got.length ? <ul className="hl-ledger">{got.map(good => <li key={good}><GoodIcon good={good} /><b key={gains[good]}>{gains[good]}</b></li>)}</ul> : <p className="hl-none">Nothing yet</p>}
    </aside>
    {guest && <aside className="hl-side is-right">
      <h2>Watching</h2>
      <div className="hl-watcher"><Face id={guest.id} /><span><b>{KIN[guest.id].name}</b><Pips n={guest.hearts} of={heartsNeeded(guest.id)} kind="heart" /></span></div>
    </aside>}
  </>;
}
