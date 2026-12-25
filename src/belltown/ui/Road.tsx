// Everything about leaving town: the signpost, who goes where, how the party is doing, and what they tell when they come home.
import { useState } from 'react';
import { Icon } from '../../furrow/ui/bits';
import { GOODS } from '../rules/data';
import { keptBy } from '../rules/folk';
import { home, type Person, type Town } from '../rules/town';
import { artOf, canGo, fit, gearName, knows, lengthOf, levelOf, partySize, rating, reachable, volunteers, type Tale, type Trip } from '../rules/trip';
import { CHARMS, FOES, METALS, PAIR, PLACES, ROLES, ROOMS, WEAPONS, WILDS, type PlaceId, type RoomKind } from '../rules/wilds';
import { Glyph, GoodArt, PlaceArt, short } from './bits';
import { Face } from './Folk';

export const RoomArt = ({ room }: { room: RoomKind }) => <Glyph name={room === 'lost' ? 'folk' : room === 'boss' ? 'brute' : room} />;
/** The road forks. Tap a board to send them that way; at the end of the town's shift they choose for themselves. */
export function Fork({ trip, onWay, onHome }: { trip: Trip; onWay: (way: number) => void; onHome: () => void }) {
  return <div className="bt-road bt-fork" role="group" aria-label={`The road through ${WILDS[trip.place].name} forks`}>
    {trip.ahead.map((room, i) => <button key={room} type="button" className="bt-way" title={ROOMS[room].tells} onClick={() => onWay(i)}><RoomArt room={room} /><span><b>{ROOMS[room].name}</b><small>{ROOMS[room].tells}</small></span></button>)}
    <button type="button" className="bt-back" aria-label="Head home" title="Head home with everything they carry" onClick={onHome}><Glyph name="home" /></button>
  </div>;
}
/** The town's end of the road: a way out while everyone is home, and how the party is doing once they are not. */
export function Sign({ town, trip, onOpen, onHome }: { town: Town; trip: Trip | null; onOpen: () => void; onHome: () => void }) {
  if (!trip) {
    const ready = canGo(town, volunteers(town));
    return ready || town.trips ? <button type="button" className="bt-road is-sign" disabled={!ready} title={ready ? 'Send a party beyond the town' : 'Everyone fit to go is resting, or needed here'} onClick={onOpen}><Glyph name="sign" /><b>Set out</b></button> : null;
  }
  const { name } = WILDS[trip.place], busy = trip.stage === 'fight', rooms = Array.from({ length: lengthOf(trip.place) }, (_, i) => trip.path[i] ?? (i + 1 === lengthOf(trip.place) ? 'boss' : undefined));
  return <div className="bt-road" aria-label={`The party is in ${name}, room ${Math.max(1, trip.room + 1)} of ${rooms.length}`}>
    <span><b>{name}</b><span className="bt-rooms">{rooms.map((room, i) => <i key={i} title={room && ROOMS[room].name} className={`${i < trip.room ? 'is-past' : i === trip.room ? 'is-here' : ''}${room === 'boss' ? ' is-boss' : ''}`} />)}</span></span>
    <button type="button" className="bt-back" disabled={busy} aria-label="Head home" title={busy ? 'They are in the middle of a fight' : 'Head home with everything they carry'} onClick={onHome}><Glyph name="home" /></button>
  </div>;
}
const kit = ({ calling, gear: { arm, coat, charm } }: Person) => [arm ? `${METALS[Math.min(6, arm)]} ${WEAPONS[calling]}${arm > 6 ? ` +${arm - 6}` : ''}` : '', coat ? `${METALS[Math.min(6, coat)]} coat${coat > 6 ? ` +${coat - 6}` : ''}` : '', charm ? CHARMS[charm].name : ''].filter(Boolean);
/** One line about someone as an adventurer. */
export function able(person: Person) {
  const { name, tells } = ROLES[person.calling], arts = Array.from({ length: knows(person) }, (_, i) => artOf(person, i + 1).name), carried = kit(person);
  return <><b>{person.name}</b> is a {name.toLowerCase()}, level {person.level}. {tells}. Knows {arts.join(', ')}.{carried.length ? ` Carries: ${carried.join(', ')}.` : ''}</>;
}
export function SetOut({ town, onGo, onClose }: { town: Town; onGo: (place: PlaceId, who: number[]) => void; onClose: () => void }) {
  const open = PLACES.filter(place => reachable(town, place)), size = partySize(town);
  // The newest place they have not cleared, unless there is none.
  const [place, setPlace] = useState<PlaceId>(() => open.find(p => !town.relics.includes(p)) ?? open[open.length - 1]), [who, setWho] = useState(() => volunteers(town)), [on, setOn] = useState<number | null>(null), [page, setPage] = useState(0);
  const { boss, relic, gives, delve } = WILDS[place], level = levelOf({ place, stars: town.cleared[place] ?? 0 }), mean = who.reduce((sum, id) => sum + rating(town.folk[id]), 0) / Math.max(1, who.length);
  const [narrow] = useState(() => matchMedia('(max-width: 640px)').matches), per = narrow ? 8 : 7;
  const able1 = home(town).filter(fit).sort((a, b) => +who.includes(b.id) - +who.includes(a.id) || rating(b) - rating(a) || a.id - b.id), [order] = useState(() => able1.map(p => p.id)), pages = Math.ceil(order.length / per), shown = order.slice(page * per, page * per + per).map(id => town.folk[id]);
  const swap = (id: number) => { setOn(id); setWho(old => (old.includes(id) ? old.filter(n => n !== id) : [...(old.length >= size ? old.slice(1) : old), id])); };
  const odds = mean >= level + 1 ? 'They look ready.' : mean >= level - 2 ? 'It will be close.' : 'This is far above them.';
  return <div className="fw-veil is-menu" onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }}><section className="fw-sheet bt-book bt-setout" role="dialog" aria-modal="true" aria-label="Set out">
    <button type="button" className="fw-close" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
    <h2>Set out</h2>
    <ul className="bt-places">{PLACES.map(id => { const known = open.includes(id), stars = town.cleared[id] ?? 0; return <li key={id}><button type="button" disabled={!known} className={id === place ? 'is-on' : ''} aria-label={known ? `${WILDS[id].name}, level ${levelOf({ place: id, stars })}` : 'Not found yet'} onClick={() => setPlace(id)}><PlaceArt place={id} /><b>{known ? levelOf({ place: id, stars }) : '?'}</b>{town.relics.includes(id) && <Icon name="star" />}</button></li>; })}</ul>
    <p className="bt-about"><b>{WILDS[place].name}</b> {delve ? 'Delve' : 'Trail'}, level {level}, {lengthOf(place)} rooms. {FOES[boss].name} waits at the end. {town.relics.includes(place) ? `Harder than last time, with better gear.` : `${relic}: ${gives.toLowerCase()}.`}</p>
    <ul className="bt-people">{shown.map(person => <li key={person.id}><button type="button" className={who.includes(person.id) ? 'is-on' : ''} aria-pressed={who.includes(person.id)} onClick={() => swap(person.id)}><Face person={person} /><b>{person.name}</b><small>{ROLES[person.calling].brief ?? ROLES[person.calling].name} {person.level}</small></button></li>)}</ul>
    {pages > 1 && <nav className="bt-pages"><button type="button" className="fw-button" disabled={!page} onClick={() => setPage(page - 1)}>Back</button><span>{page + 1} of {pages}</span><button type="button" className="fw-button" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>More</button></nav>}
    <p className="bt-about" role="status">{on !== null ? able(town.folk[on]) : <>{who.length} of {size} go. {who.length < PAIR ? 'Nobody goes alone.' : !canGo(town, who) ? 'Four have to stay and mind the town.' : <>{odds}{keptBy(town, 'guild') ? '' : ' A guild hall would send one more, and further.'}</>}</>}</p>
    <button type="button" className="fw-button is-main" disabled={!canGo(town, who)} onClick={() => onGo(place, who)}>{who.length < PAIR ? 'Pick who goes' : 'Set out'}</button>
  </section></div>;
}

/** What there is to tell. It waits beside the cards, and is put away with a tap. */
export function Home({ tale, town, onClose }: { tale: Tale; town: Town; onClose: () => void }) {
  const { place, won, fell, haul, gear, learned, found, relic } = tale, top = new Map(learned.map(l => [l.who, l])), arts = learned.filter(l => l.art);
  return <aside className="fw-slate bt-slate bt-home" aria-label={`Home from ${WILDS[place].name}`}>
    <button type="button" className="bt-shut" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
    <h2>{won ? `${WILDS[place].name} is clear` : fell ? 'They ran for it' : `Home from ${WILDS[place].name}`}</h2>
    {relic && <p className="bt-relic"><Icon name="star" /><span><b>{WILDS[place].relic}</b> {WILDS[place].gives}</span></p>}
    <ul className="bt-back-home">{tale.party.map(id => <li key={id}><Face person={town.folk[id]} /><b>{top.has(id) ? `Lv ${top.get(id)!.level}` : town.folk[id].name}</b></li>)}</ul>
    <ul className="fw-sums">{GOODS.filter(good => haul[good] > 0).map(good => <li key={good}><GoodArt good={good} /><b>+{short(haul[good])}</b></li>)}</ul>
    {gear.length > 0 && <p className="is-more">{gear.slice(-2).map(prize => `${gearName(prize, town.folk[prize.who])} for ${town.folk[prize.who].name}`).join('. ')}</p>}
    {arts.length > 0 && <p className="is-more">{arts.slice(-2).map(l => `${town.folk[l.who].name} learned ${l.art}`).join('. ')}</p>}
    {found.length > 0 && <p className="is-more">{found.map(id => town.folk[id].name).join(' and ')} came home with them</p>}
    {fell && <p>Half of what they carried is lost. They rest until morning.</p>}
  </aside>;
}
