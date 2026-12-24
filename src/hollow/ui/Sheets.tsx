// The one card that opens over the map: a work site, the way down, a guest, the tree or a building.
import { useState } from 'react';
import { BUILDINGS, CREW, CROPS, CROP_IDS, GOOD_NAMES, KIN, KNACKS, LEVEL_XP, PARTY, REACH, SITES, levelOf, maxHp, maxStamina, type CropId, type KinId, type SiteId } from '../rules/data';
import { appeal, clear, freeBeds, giftHearts, heartsNeeded, isReady, isRipe, nextLight, type Town } from '../rules/town';
import { canSkipDown, delveBlocker, feedTree, gift, provisionLimit, rested, startDelve, startShift, unbuild, welcome, type Game } from '../rules/game';
import { Art, Face, GoodIcon, Icon, Pips, buildingArt } from './bits';
import type { Act } from './Table';

export type SheetId = SiteId | 'cave' | 'tree' | `guest-${KinId}` | `kin-${KinId}` | `lot-${number}`;
interface Props { id: SheetId; game: Game; act: Act; live: () => Game; crew: KinId[]; setCrew: (crew: KinId[]) => void; close: () => void }

function CrewPicker({ town, from, crew, setCrew, max, home }: { town: Town; from: KinId[]; crew: KinId[]; setCrew: (crew: KinId[]) => void; max: number; home: string }) {
  return <div className="hl-crew" role="group" aria-label={`Up to ${max} kin`}>{from.map(id => {
    const kin = town.kin.find(k => k.id === id)!, on = crew.includes(id);
    return <button key={id} type="button" className={`hl-token${on ? ' is-on' : ''}`} aria-pressed={on} title={KIN[id].home === home ? KIN[id].trait : KIN[id].name}
      onClick={() => setCrew(on ? crew.filter(k => k !== id) : crew.length < max ? [...crew, id] : [...crew.slice(1), id])}>
      <Face id={id} className={kin.hungry || kin.sore ? 'is-low' : ''} /><Pips n={kin.stamina} of={Math.min(6, maxStamina(id, kin.xp))} kind="stamina" />{KIN[id].home === home && <span className="hl-home"><Icon name="star" /></span>}</button>;
  })}</div>;
}

function siteNews(town: Town, id: SiteId): string {
  if (id === 'grove') { const n = town.trees.filter(t => t.hp > 0).length; return n ? `${n} tree${n > 1 ? 's' : ''} standing` : 'Growing back'; }
  if (id === 'quarry') { const n = town.seams.filter(s => s.left > 0).length; return n ? `${n} seam${n > 1 ? 's' : ''} open` : 'Settling'; }
  const ripe = town.plots.filter(isRipe).length, dry = town.plots.filter(p => p.crop && !p.wet && !isRipe(p)).length, bare = town.plots.filter(p => !p.crop).length;
  return [ripe && `${ripe} ripe`, dry && `${dry} dry`, bare && `${bare} bare`].filter(Boolean).join(', ') || 'All growing';
}

function WorkSheet({ site, game, act, crew, setCrew, close }: Props & { site: SiteId }) {
  const { town } = game, max = CREW[town.light], free = rested(town).map(k => k.id);
  const picked = crew.filter(id => free.includes(id)).slice(0, max);
  return <><h2>{SITES[site].name}</h2><p className="hl-fact">{siteNews(town, site)}</p>
    {free.length ? <CrewPicker town={town} from={free} crew={picked} setCrew={setCrew} max={max} home={site} /> : <p className="hl-fact">Everyone has worked today.</p>}
    <button type="button" className="hl-button is-main" disabled={!picked.length} onClick={() => { if (act(g => startShift(g, site, picked))) close(); }}>Start shift</button></>;
}

function CaveSheet({ game, act, crew, setCrew, close }: Props) {
  const { town } = game, max = PARTY[town.light], limit = provisionLimit(town);
  const [food, setFood] = useState<CropId[]>([]);
  const [deep, setDeep] = useState(canSkipDown(town));
  const left = (id: CropId) => town.goods[id] - food.filter(f => f === id).length;
  const hp = crew.reduce((n, id) => n + maxHp(id, town.kin.find(k => k.id === id)!.xp), 0);
  return <><h2>The Underroot</h2><p className="hl-fact">{town.light === 3 ? 'Down to the Old Root on floor 7, home by morning' : `Down to floor ${REACH[town.light]}, home by morning`}</p>
    <CrewPicker town={town} from={town.kin.map(k => k.id)} crew={crew} setCrew={setCrew} max={max} home="underroot" />
    <p className="hl-fact"><Icon name="heart" />{hp} HP</p>
    <div className="hl-packing"><span className="hl-slots">{Array.from({ length: limit }, (_, i) => food[i]
      ? <button key={i} type="button" className="hl-food" title={`${CROPS[food[i]].trail}. Put back`} aria-label={`Put back ${CROPS[food[i]].name}`} onClick={() => setFood(food.filter((_, n) => n !== i))}><GoodIcon good={food[i]} /></button>
      : <i key={i} className="hl-food is-empty" />)}</span>
      <span className="hl-larder">{CROP_IDS.filter(id => town.goods[id] > 0).map(id => <button key={id} type="button" className="hl-food" disabled={food.length >= limit || left(id) < 1} title={`${CROPS[id].name}: ${CROPS[id].trail}`} aria-label={`Pack ${CROPS[id].name}. ${CROPS[id].trail}`} onClick={() => setFood([...food, id])}><GoodIcon good={id} /><b>{left(id)}</b></button>)}</span></div>
    {canSkipDown(town) && <button type="button" className={`hl-switch${deep ? ' is-on' : ''}`} aria-pressed={deep} onClick={() => setDeep(!deep)}><Icon name="stairs" />{deep ? 'From the waystone, floor 4' : 'From the top'}</button>}
    <button type="button" className="hl-button is-main" disabled={!!delveBlocker(game, crew, food)} onClick={() => { if (act(g => startDelve(g, crew, food, deep))) close(); }}><Icon name="moon" />Go down</button></>;
}

function GuestSheet({ who, game, act, close }: Props & { who: KinId }) {
  const { town } = game, guest = town.guests.find(g => g.id === who), kin = KIN[who];
  if (!guest) return <h2>{kin.name} has moved in</h2>;
  const ready = isReady(guest), room = freeBeds(town) > 0;
  const crops = CROP_IDS.filter(id => town.goods[id] > 0);
  return <><div className="hl-who"><Face id={who} /><div><h2>{kin.name}</h2><Pips n={guest.hearts} of={heartsNeeded(who)} kind="heart" /></div></div>
    <p className="hl-fact">Likes somewhere {kin.likes.toLowerCase()}. Loves <GoodIcon good={kin.loves} /></p>
    <p className="hl-fact"><b>{KNACKS[kin.knack].name}</b> {KNACKS[kin.knack].text}</p>
    {ready ? <button type="button" className="hl-button is-main" disabled={!room} onClick={() => { if (act(g => welcome(g, who))) close(); }}><Icon name="bed" />{room ? 'Welcome home' : 'Needs a bed'}</button>
      : guest.gifted ? <p className="hl-fact"><Icon name="heart" />Thank you! See you tomorrow.</p>
        : <div className="hl-larder">{crops.length ? crops.map(id => <button key={id} type="button" className="hl-food" title={`Give ${GOOD_NAMES[id].toLowerCase()}: +${giftHearts(who, id)}`} aria-label={`Give a ${CROPS[id].name.toLowerCase()}`} onClick={() => act(g => gift(g, who, id))}><GoodIcon good={id} /><b>{town.goods[id]}</b></button>) : <p className="hl-fact">Nothing to give yet.</p>}</div>}</>;
}

function KinSheet({ who, game }: { who: KinId; game: Game }) {
  const kin = game.town.kin.find(k => k.id === who)!, def = KIN[who], level = levelOf(kin.xp), next = LEVEL_XP[level];
  return <><div className="hl-who"><Face id={who} /><div><h2>{def.name}</h2><p className="hl-fact">Level {level}{next ? `, ${next - kin.xp} cards to the next` : ''}</p></div></div>
    <p className="hl-fact"><Icon name="bolt" />{kin.stamina} stamina <Icon name="heart" />{maxHp(who, kin.xp)} HP</p>
    <p className="hl-fact"><b>{KNACKS[def.knack].name}</b> {KNACKS[def.knack].text}</p><p className="hl-fact">{def.trait}</p></>;
}

function TreeSheet({ game, act, close }: Props) {
  const { town } = game, cost = nextLight(town);
  const opens = town.light === 1 ? ['Quarry', 'Pumpkins', '3 lots', 'Floor 5', 'Party of 3'] : ['3 lots', 'Crew of 3', 'Floor 7'];
  if (town.won) return <><h2>The Haven tree</h2><p className="hl-fact">In flower. Nothing down there can put it out now.</p></>;
  return <><h2>The Haven tree</h2><p className="hl-fact">Light {town.light} of 3</p>
    {cost ? <><span className="hl-bar is-ember"><i style={{ width: `${Math.min(100, 100 * town.goods.ember / cost)}%` }} /><b><GoodIcon good="ember" />{town.goods.ember} / {cost}</b></span>
      <ul className="hl-opens">{opens.map(text => <li key={text}>{text}</li>)}</ul></> : <p className="hl-fact">{town.heartwood ? 'The Heartwood is home.' : 'Its Heartwood is still with the Old Root.'}</p>}
    <button type="button" className="hl-button is-main" disabled={cost ? town.goods.ember < cost : !town.heartwood} onClick={() => { if (act(feedTree)) close(); }}><Icon name="sun" />{cost ? 'Feed the tree' : 'Return the Heartwood'}</button></>;
}

function LotSheet({ lot, game, act, close }: Props & { lot: number }) {
  const { town } = game, id = town.lots[lot];
  if (!id) return null;
  const def = BUILDINGS[id], stuck = clear(town, lot) === town;
  return <><div className="hl-who"><Art name={buildingArt(id)} className="hl-lot-art" /><div><h2>{def.name}</h2><p className="hl-fact">{def.text}</p></div></div>
    {def.appeal > 0 && <p className="hl-fact"><Icon name="flower" />{def.appeal} of {appeal(town)} appeal{def.tag ? `, ${def.tag.toLowerCase()}` : ''}</p>}
    <button type="button" className="hl-button is-quiet" disabled={stuck} title={stuck ? 'Someone sleeps here' : 'Half the materials come back'} onClick={() => { if (act(g => unbuild(g, lot))) close(); }}>Take down</button></>;
}

export function Sheet(props: Props) {
  const { id, close } = props;
  const [kind, rest] = id.split('-');
  return <div className="hl-veil" onPointerDown={event => { if (event.target === event.currentTarget) close(); }}>
    <section className={`hl-sheet is-${kind}`} role="dialog" aria-modal="true">
      <button type="button" className="hl-close" aria-label="Close" onClick={close}><Icon name="close" /></button>
      {kind === 'cave' ? <CaveSheet {...props} /> : kind === 'tree' ? <TreeSheet {...props} /> : kind === 'guest' ? <GuestSheet {...props} who={rest as KinId} />
        : kind === 'kin' ? <KinSheet who={rest as KinId} game={props.game} /> : kind === 'lot' ? <LotSheet {...props} lot={Number(rest)} /> : <WorkSheet {...props} site={kind as SiteId} />}
    </section>
  </div>;
}
