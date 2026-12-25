// The town's own book: what it has grown into, the houses it keeps, and everyone who lives there.
import { useState } from 'react';
import { Icon, art } from '../../furrow/ui/bits';
import { AGES, HOUSES, PLANS, SKILLS, type House } from '../rules/data';
import { SETS, STEPS_OF_CLOTH, ageOf, housesOf, jobOf, keeperOf, keptBy, morale, nextAge, skillOf, wanted } from '../rules/folk';
import { placeAt, wildGood, type Person, type Town } from '../rules/town';
import { Glyph, HatArt, PlanArt } from './bits';
import { able } from './Road';

/** The same dyes the painted villagers wear, near enough. */
const FUR = ['none', 'sepia(.5) brightness(1.35) saturate(.7)', 'sepia(.6) saturate(1.6) hue-rotate(-18deg) brightness(.85)', 'saturate(.3) hue-rotate(180deg) brightness(1.05)', 'sepia(.7) saturate(2.2) brightness(1.15)', 'sepia(.7) saturate(2.6) hue-rotate(-22deg)', 'saturate(.2) brightness(.62)'];
export const Face = ({ person }: { person: Person }) => <span className="bt-face"><img src={art(person.cat ? 'h:banks-face' : 'h:hero-face')} alt="" draggable={false} style={{ filter: FUR[person.coat % FUR.length] }} />{person.sure && person.wears > 0 && <HatArt love={person.love} />}</span>;
const Pips = ({ n, of }: { n: number; of: number }) => <span className="bt-pips">{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'is-on' : ''} />)}</span>;

const BY_HAND = { food: 'gathering food by hand', wood: 'cutting up a fallen tree', stone: 'breaking boulders' };
const jobName = (town: Town, person: Person) => { const place = placeAt(town, person.at), good = person.builds ? undefined : wildGood(person.at); return good ? BY_HAND[good] : !place ? 'free to help' : person.builds ? `building the ${PLANS[place.kind].name.toLowerCase()}` : `at the ${PLANS[place.kind].name.toLowerCase()}`; };
function about(town: Town, person: Person) {
  const { name, love, sure, wears, pal } = person, skill = skillOf(person, sure ? love : jobOf(town, person)), friend = pal >= 0 ? ` Friends with ${town.folk[pal].name}.` : '';
  return sure ? <><b>{name}</b> loves {SETS[love].loves}. Skill {skill} of {SKILLS.length}. {STEPS_OF_CLOTH[wears]} {SETS[love].name.toLowerCase()}&rsquo;s clothes.{friend}</> : <><b>{name}</b> is still finding out what they love. Today: {jobName(town, person)}.{friend}</>;
}
function told(town: Town, kind: House) {
  const { name, tells } = PLANS[kind], keeper = keeperOf(town, kind), kept = keptBy(town, kind);
  return <><b>{name}</b> {tells}. {kept ? keeper ? `Kept by ${keeper.name}${kept > 1 ? ', who loves it' : ''}.` : 'It needs a keeper.' : wanted(town).includes(kind) ? 'Not built yet.' : `Comes with a ${AGES.find(age => age.opens.includes(kind))!.name.toLowerCase()}.`}</>;
}

export function Folk({ town, onClose }: { town: Town; onClose: () => void }) {
  const [narrow] = useState(() => matchMedia('(max-width: 640px)').matches), per = narrow ? 8 : 14, pages = Math.ceil(town.folk.length / per);
  const [page, setPage] = useState(0), [on, setOn] = useState<number | House | null>(null);
  const next = nextAge(town), shown = town.folk.slice(page * per, page * per + per);
  return <div className="fw-veil is-menu" onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }}><section className="fw-sheet bt-book" role="dialog" aria-modal="true" aria-label="The town">
    <button type="button" className="fw-close" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
    <header><h2>{AGES[ageOf(town)].name}</h2><p><span title="Fed, doing what they love, and not alone"><Glyph name="heart" />{Math.round(morale(town) * 100)}% content</span>{next && <span>{next.name}: {town.folk.length}/{next.folk} people{next.houses > 0 && `, ${housesOf(town)}/${next.houses} institutions`}</span>}</p></header>
    <ul className="bt-houses">{(Object.keys(HOUSES) as House[]).map(kind => <li key={kind}><button type="button" className={`${keptBy(town, kind) ? '' : 'is-dim'}${on === kind ? ' is-on' : ''}`} aria-label={PLANS[kind].name} onClick={() => setOn(kind)}><PlanArt kind={kind} /><Pips n={keptBy(town, kind)} of={3} /></button></li>)}</ul>
    <ul className="bt-people">{shown.map(person => <li key={person.id}><button type="button" className={on === person.id ? 'is-on' : ''} onClick={() => setOn(person.id)}><Face person={person} /><b>{person.name}</b>{person.sure ? <Pips n={skillOf(person, person.love)} of={SKILLS.length} /> : <small>?</small>}</button></li>)}</ul>
    <p className="bt-about" role="status">{typeof on === 'number' ? <>{about(town, town.folk[on])} {town.trips > 0 && able(town.folk[on])}</> : on ? told(town, on) : 'Tap a villager or an institution.'}</p>
    {pages > 1 && <nav className="bt-pages"><button type="button" className="fw-button" disabled={!page} onClick={() => setPage(page - 1)}>Back</button><span>{page + 1} of {pages}</span><button type="button" className="fw-button" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>More</button></nav>}
  </section></div>;
}
