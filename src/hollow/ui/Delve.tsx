// The Underroot between the cards: party, provisions, the route down, springs, spoils and falling.
import type { CSSProperties, PointerEvent } from 'react';
import { useDrag } from '../../village/ui/drag';
import { BOONS, CROPS, GOODS, GOOD_NAMES, KIN, ROOM_NAMES, ROOM_SIGNS, SPRING_HEAL, type CropId, type Good } from '../rules/data';
import { nextRooms, packCount, type Delve, type Pack, type Spoil } from '../rules/delve';
import { bathe, eat, enter, goHome, takeSpoil, type Game } from '../rules/game';
import { Art, GoodIcon, Icon, ROOM_ICON, type Pop } from './bits';
import type { Act } from './Table';

export function PackList({ pack }: { pack: Pack }) {
  const goods = GOODS.filter(good => pack.goods[good]);
  return <ul className="hl-ledger">
    {goods.map(good => <li key={good} title={GOOD_NAMES[good]}><GoodIcon good={good} /><b>{pack.goods[good]}</b></li>)}
    {pack.seeds > 0 && <li title="Starbloom seeds"><GoodIcon good="seed" /><b>{pack.seeds}</b></li>}
    {pack.heartwood && <li title="The Heartwood"><Icon name="star" /></li>}
    {!goods.length && !pack.seeds && !pack.heartwood && <li className="hl-none">Empty</li>}
  </ul>;
}

export function DelveSides({ game, act, pops }: { game: Game; act: Act; pops: Pop[] }) {
  const drag = useDrag();
  const delve = game.delve!;
  const { seats } = game.bout!;
  const neediest = (crop: CropId) => seats.reduce((best, s, i) => (crop === 'starbloom' ? s.ap < seats[best].ap : s.stamina < seats[best].stamina) ? i : best, 0);
  const feed = (at: number, seat: number) => act(g => eat(g, at, seat));
  const pick = (event: PointerEvent, crop: CropId, at: number) => drag.begin(event, { kind: 'food', id: at, ghost: <GoodIcon good={crop} />, width: 60, height: 60 },
    (_, to) => { if (to.drop === 'seat') feed(at, to.index); }, () => feed(at, neediest(crop)));
  const hurt = pops.some(pop => pop.tone === 'hurt');
  return <>
    <aside className={`hl-side is-left${hurt ? ' is-hurt' : ''}`}>
      <h2>Party</h2>
      <span className="hl-bar is-party" title={`${delve.hp} of ${delve.maxHp} HP`}><i style={{ width: `${100 * delve.hp / delve.maxHp}%` }} /><b>{delve.hp} / {delve.maxHp}</b></span>
      {delve.stage === 'fight' && <span className={`hl-guard${delve.guard ? ' is-up' : ''}`} title="Guard soaks up harm"><Icon name="shield" /><b key={delve.guard}>{delve.guard}</b> guard</span>}
      {delve.boons.length > 0 && <ul className="hl-boons">{delve.boons.map(id => <li key={id} title={BOONS[id].text}><Icon name="star" />{BOONS[id].name}</li>)}</ul>}
    </aside>
    <aside className="hl-side is-right">
      <h2>Pack</h2>
      <PackList pack={delve.pack} />
      {delve.provisions.length > 0 && <div className="hl-trail">{delve.provisions.map((crop, at) =>
        <button key={at} type="button" className="hl-food" title={`${CROPS[crop].name}: ${CROPS[crop].trail}`} aria-label={`Eat a ${CROPS[crop].name.toLowerCase()}. ${CROPS[crop].trail}`} onPointerDown={event => pick(event, crop, at)}
          onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); feed(at, neediest(crop)); } }}><GoodIcon good={crop} /></button>)}</div>}
    </aside>
  </>;
}

function Route({ delve, act }: { delve: Delve; act: Act }) {
  const open = nextRooms(delve);
  const floors = delve.floors.slice(delve.start - 1);
  const x = (i: number) => (100 * (i + 0.5)) / floors.length, y = (lane: number) => 18 + lane * 32;
  return <div className="hl-route" style={{ '--floors': floors.length } as CSSProperties}>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {floors.flatMap((rooms, i) => rooms.flatMap(r => r.to.filter(() => floors[i + 1]).map(to => {
        const walked = delve.floor === delve.start + i && delve.lane === r.lane;
        return <path key={`${i}-${r.lane}-${to}`} className={walked ? 'is-open' : ''} d={`M${x(i)} ${y(r.lane)}C${x(i) + 50 / floors.length} ${y(r.lane)} ${x(i + 1) - 50 / floors.length} ${y(to)} ${x(i + 1)} ${y(to)}`} />;
      })))}
    </svg>
    {floors.flatMap((rooms, i) => rooms.map(r => {
      const floor = delve.start + i;
      const next = floor === delve.floor + 1 && open.includes(r), here = floor === delve.floor && r.lane === delve.lane;
      return <button key={`${i}-${r.lane}`} type="button" className={`hl-room is-${r.kind}${next ? ' is-next' : ''}${here ? ' is-here' : ''}${floor <= delve.floor && !here ? ' is-past' : ''}`} disabled={!next}
        style={{ left: `${x(i)}%`, top: `${y(r.lane)}%` }} aria-label={`Floor ${floor}: ${ROOM_NAMES[r.kind]}`} onClick={() => act(g => enter(g, r.lane))}>
        <Icon name={ROOM_ICON[r.kind]} /><span>{ROOM_SIGNS[r.kind]}</span>
      </button>;
    }))}
  </div>;
}

function SpoilCard({ spoil, onTake }: { spoil: Spoil; onTake: () => void }) {
  const boon = spoil.kind === 'boon' ? BOONS[spoil.boon] : null;
  const good = spoil.kind === 'goods' ? spoil : null;
  return <button type="button" className={`hl-spoil is-${spoil.kind}`} onClick={onTake}>
    <span className="hl-spoil-art">{good ? <GoodIcon good={good.good} /> : <Icon name={spoil.kind === 'boon' && spoil.boon === 'lungs' ? 'heart' : 'star'} />}</span>
    <b>{good ? `${good.n} ${good.good === 'seed' ? 'starbloom seeds' : GOOD_NAMES[good.good as Good].toLowerCase()}` : boon!.name}</b>
    <span>{good ? 'For the town' : boon!.text}</span>
  </button>;
}

export function DelveMiddle({ game, act }: { game: Game; act: Act }) {
  const delve = game.delve!;
  if (delve.stage === 'route') return <div className="hl-middle"><Route delve={delve} act={act} /></div>;
  if (delve.stage === 'spoils') return <div className="hl-middle is-cards">{delve.spoils.map((spoil, i) => <SpoilCard key={i} spoil={spoil} onTake={() => act(g => takeSpoil(g, i))} />)}</div>;
  if (delve.stage === 'spring') return <div className="hl-middle is-cards">
    <button type="button" className="hl-spoil" onClick={() => act(g => bathe(g, 'heal'))}><span className="hl-spoil-art"><Icon name="heart" /></span><b>Soak</b><span>Heal {SPRING_HEAL}</span></button>
    <button type="button" className="hl-spoil" onClick={() => act(g => bathe(g, 'rest'))}><span className="hl-spoil-art"><Icon name="spring" /></span><b>Nap</b><span>+1 stamina each</span></button>
  </div>;
  const lost = packCount(delve.pack);
  return <div className="hl-middle is-cards"><div className="hl-fallen">
    <Art name="ember" />
    <div><h2>The party falls</h2><p>{lost ? 'Half the pack is gone.' : 'They come home empty-handed.'} {delve.party.map(id => KIN[id].name).join(', ').replace(/, ([^,]*)$/, ' and $1')} will be sore tomorrow.</p></div>
    <button type="button" className="hl-button is-main" onClick={() => act(goHome)}>Crawl home</button>
  </div></div>;
}
