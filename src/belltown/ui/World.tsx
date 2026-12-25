// The town on its canvas, and the few words that float over it.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { Pin, useScene } from '../../furrow3d/Scene';
import { useLook } from '../../furrow3d/useLook';
import { setDropResolver } from '../../village/ui/drag';
import { NEIGHBOURS, PLANS, TRADES, type Kind } from '../rules/data';
import { BELL, hears, placeAt, planOf, sites, spotOf, type Ring, type Tally, type Town } from '../rules/town';
import { blowOf, moveOf, type Beat, type Trip } from '../rules/trip';
import { ARMS, FOES } from '../rules/wilds';
import { createStage, loadPictures, type Stage } from '../world/stage';
import { Glyph } from './bits';
import { noise } from './noises';

/** What a lot is worth to a plan: whether the bell is heard there, and the neighbours it helps. */
function worth(town: Town, kind: Kind, lot: number): { heard: boolean; more: string } {
  const heard = kind === 'chime' || hears(town, lot), next = lot === BELL ? [] : NEIGHBOURS[lot].map(n => placeAt(town, n)).filter(p => !!p);
  const count = (test: (kind: Kind) => boolean) => next.filter(p => test(p.kind)).length;
  const beside = (n: number, what: string) => (n ? `${n} ${what}${n > 1 ? 's' : ''} double` : '');
  // Dropped on one that stands already, a plan raises it a level.
  if (placeAt(town, lot)) return { heard, more: PLANS[kind].beds ? `Raise it: ${PLANS[kind].beds} more beds` : `Raise it: ${PLANS[kind].jobs} more at work` };
  return { heard, more: kind === 'kitchen' ? beside(count(k => k === 'garden'), 'garden') : kind === 'garden' && count(k => k === 'kitchen') ? 'Kitchen doubles it' : kind === 'chime' ? `${count(k => k !== 'chime')} next door hear it` : '' };
}

const TELLS = { strike: 'strikes one of them', slam: 'strikes everyone', sap: 'puts out flames', bind: 'holds cards of the next deal' };
/** Over a foe: what it has left, and what it means to do next. */
function Over({ stage, trip, foe }: { stage: Stage | null; trip: Trip; foe: number }) {
  const el = useRef<HTMLDivElement>(null), one = trip.foes[foe], move = moveOf(one), n = blowOf(trip, one);
  useLayoutEffect(() => (stage && el.current ? stage.pinFoe(el.current, foe) : undefined), [stage, foe, trip.room, trip.seed]);
  return <div ref={el} className={`f3-pin bt-over${FOES[one.kind].boss ? ' is-boss' : ''}`}><div><span className="bt-hp" role="img" aria-label={`${FOES[one.kind].name}: ${one.hp} of ${one.max}`}><i style={{ width: `${one.hp / one.max * 100}%` }} /><b>{one.hp}</b></span>
    <span className={`bt-next is-${one.reeling ? 'none' : move.verb}`} title={one.reeling ? 'Broken: it loses this move' : `Next it ${TELLS[move.verb]}: ${n}${move.verb === 'strike' || move.verb === 'slam' ? '. Met in full by shields, it goes back' : ''}`}><Glyph name={one.reeling ? 'break' : move.verb} />{!one.reeling && n}</span></div></div>;
}
/** Over one of the party: how they are holding up. */
function Holding({ stage, trip, town, who }: { stage: Stage | null; trip: Trip; town: Town; who: number }) {
  const el = useRef<HTMLDivElement>(null), one = trip.party[who], { name } = town.folk[one.id];
  useLayoutEffect(() => (stage && el.current ? stage.pinFoe(el.current, who, true) : undefined), [stage, who, trip.seed]);
  return <div ref={el} className={`f3-pin bt-holding${one.hp < one.max * 0.35 ? ' is-low' : ''}`}><span className="bt-hp" role="img" aria-label={`${name}: ${one.hp} of ${one.max}`}><i style={{ width: `${one.hp / one.max * 100}%` }} /></span></div>;
}

export function World({ trip, beats, beaten, away, horn, town, ring, rings, line, cards, got, to, power, struck, tone, crew, planning, over }: { trip: Trip | null; beats: Beat[]; beaten: number; /** The road is on show, not the town. */ away: boolean; /** It is the party that is in line. */ horn: boolean; town: Town; ring: Ring | null; rings: number; /** Who is waiting for the bell. */ line: number[]; cards: number; /** What the cards have brought so far. */ got: Tally; /** Who had the last card of the party's shift. */ to?: number; /** How strong the streak is. */ power: number; struck: number; tone: number; /** Who has just been rung for. */ crew: number[]; planning: Kind | null; over: number }) {
  const host = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), floats = useRef<HTMLDivElement>(null), latest = useRef(town);
  latest.current = town;
  const { scene: stage, trouble, round } = useScene(host, canvas, async (drawing, level, calm) => {
    const made = createStage(drawing, await loadPictures(`${import.meta.env.BASE_URL}assets/runtime/`), level, calm);
    made.heed(noise); made.sync(latest.current, null);
    return made;
  }, '__town');
  const seen = useRef(rings);
  // Placing a plan changes the town without a ring; the bell should not sound twice.
  useLayoutEffect(() => { const worked = seen.current !== rings; seen.current = rings; stage?.sync(town, worked ? ring : 'quiet'); }, [town]);
  // The road: every beat out there is played as it comes, and it is set out as it stands when it is first seen.
  const beat = useRef(-1), shown = useRef(trip);
  if (trip) shown.current = trip;
  useLayoutEffect(() => { stage?.speak(floats.current); }, [stage]);
  useLayoutEffect(() => {
    if (!stage || !shown.current) return;
    const fresh = beat.current < 0; if (beat.current === beaten && !fresh) return;
    beat.current = beaten; stage.travel(shown.current, town, fresh && !beats.length ? null : beats);
  }, [stage, beaten, trip]);
  useLayoutEffect(() => { stage?.follow(away && !!shown.current); }, [stage, away]);
  // Every card draws the bell a little further back, and the end of the shift lets it go.
  const rung = useRef(struck), had = useRef(got), party = useRef(horn);
  useLayoutEffect(() => {
    const trade = TRADES.find(t => got[t] > had.current[t]), arm = ARMS.find(a => got[a] > had.current[a]); had.current = got; if (trade) stage?.nod(trade); if (arm) stage?.lift(arm, to);
    if (rung.current !== struck) { rung.current = struck; if (party.current) stage?.horn(); else stage?.strike(tone, crew); }
    party.current = horn; stage?.wind(horn ? [] : line, horn ? 0 : cards, power);
  }, [stage, line.join(), cards, power, struck, horn]);
  useLayoutEffect(() => { stage?.plan(planning, over); }, [stage, planning, over, town]);
  useEffect(() => { const el = canvas.current; return el ? setDropResolver(el, (x, y) => { const box = el.getBoundingClientRect(); return { drop: 'town', index: stage?.lotAt(x - box.left, y - box.top) ?? -1 }; }) : undefined; }, [stage]);
  const looking = useLook(stage?.look);

  const lot = planning && over >= 0 ? over : -1, tip = lot >= 0 ? worth(town, planning!, lot) : null, height = [3, 6.4, 10.4][town.bell - 1];
  return <section ref={host} className={`fw-view f3-view${stage?.plain ? ' is-plain' : ''}`} aria-label="The town">
    <canvas key={round} ref={canvas} className="f3-canvas" {...looking} />
    <div ref={floats} className="bt-floats" aria-hidden="true" />
    {away && trip?.foes.map((foe, i) => foe.hp > 0 && <Over key={`${trip.room}-${i}`} stage={stage} trip={trip} foe={i} />)}
    {away && trip?.party.map((f, i) => <Holding key={f.id} stage={stage} trip={trip} town={town} who={i} />)}
    {!planning && !away && sites(town).map(place => { const [x, z] = spotOf(place.lot), at = place.lot === BELL ? height + 0.8 : place.level > 1 ? 4 : 2.9; return <Pin key={place.lot} scene={stage} x={x} z={z} up={at}><span className="fw-bar f3-site bt-site"><i style={{ width: `${place.work / place.need.work * 100}%` }} /></span></Pin>; })}
    {planning && <p className="bt-told"><b>{planOf(town, planning).name}</b>{planOf(town, planning).tells}</p>}
    {tip && <Pin scene={stage} x={spotOf(lot)[0]} z={spotOf(lot)[1]} up={lot === BELL ? 7 : placeAt(town, lot) ? 4.2 : 3.4}><span className="bt-tip"><Glyph name="bell" />{tip.heard ? 'In earshot' : 'Out of earshot: half loads'}{tip.more && <em>{tip.more}</em>}</span></Pin>}
    {trouble && <p className="f3-trouble">The 3D view needs WebGL 2, which is off in this browser.</p>}
  </section>;
}
