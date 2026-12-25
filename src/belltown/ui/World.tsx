// The town on its canvas, and the few words that float over it.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Star } from '../../furrow/ui/bits';
import { Pin, useScene } from '../../furrow3d/Scene';
import { useLook } from '../../furrow3d/useLook';
import { setDropResolver } from '../../village/ui/drag';
import { CENTRE, LOTS, NEIGHBOURS, PLANS, type Kind } from '../rules/data';
import { BELL, placeAt, planOf, sites, spotOf, type Ring, type Town } from '../rules/town';
import { createStage, loadPictures } from '../world/stage';
import { Glyph } from './bits';

/** What a lot is worth to a plan: the streak it takes for the bell to reach it, and the neighbours it helps. */
function worth(town: Town, kind: Kind, lot: number): { needs: number; more: string } {
  const needs = lot === BELL ? 1 : Math.max(1, LOTS[lot].ring - town.bell + 1), next = lot === BELL ? [] : NEIGHBOURS[lot].map(n => placeAt(town, n)).filter(p => !!p);
  const count = (test: (kind: Kind) => boolean) => next.filter(p => test(p.kind)).length;
  const beside = (n: number, what: string) => (n ? `${n} ${what}${n > 1 ? 's' : ''} double` : '');
  // Dropped on one that stands already, a plan raises it a level.
  if (placeAt(town, lot)) return { needs, more: PLANS[kind].beds ? `Raise it: ${PLANS[kind].beds} more beds` : `Raise it: ${PLANS[kind].jobs} more at work` };
  return { needs, more: kind === 'kitchen' ? beside(count(k => k === 'garden'), 'garden') : kind === 'garden' && count(k => k === 'kitchen') ? 'Kitchen doubles it' : kind === 'chime' ? `${count(k => k !== 'chime')} next door hear it` : kind !== 'cottage' && PLANS[kind].jobs && count(k => k === 'chime') ? 'A chime rings here' : '' };
}

export function World({ town, ring, rings, planning, over }: { town: Town; ring: Ring | null; rings: number; planning: Kind | null; over: number }) {
  const host = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), latest = useRef(town);
  latest.current = town;
  const { scene: stage, trouble, round } = useScene(host, canvas, async (drawing, level, calm) => {
    const made = createStage(drawing, await loadPictures(`${import.meta.env.BASE_URL}assets/runtime/`), level, calm);
    made.sync(latest.current, null);
    return made;
  }, '__town');
  const seen = useRef(rings);
  // Placing a plan changes the town without a ring; the bell should not sound twice.
  useLayoutEffect(() => { const rung = seen.current !== rings; seen.current = rings; stage?.sync(town, rung ? ring : 'quiet'); }, [town]);
  useLayoutEffect(() => { stage?.plan(planning, over); }, [stage, planning, over, town]);
  useEffect(() => { const el = canvas.current; return el ? setDropResolver(el, (x, y) => { const box = el.getBoundingClientRect(); return { drop: 'town', index: stage?.lotAt(x - box.left, y - box.top) ?? -1 }; }) : undefined; }, [stage]);
  const looking = useLook(stage?.view);

  const [pops, setPops] = useState<{ id: number; n: number; power: number }[]>([]), popped = useRef(0);
  useEffect(() => {
    if (!ring?.acts.length) return;
    const id = ++popped.current;
    setPops(old => [...old.slice(-3), { id, n: ring.acts.length, power: ring.power }]);
    const timer = window.setTimeout(() => setPops(old => old.filter(pop => pop.id !== id)), 1300);
    return () => clearTimeout(timer);
  }, [rings]);

  const lot = planning && over >= 0 ? over : -1, tip = lot >= 0 ? worth(town, planning!, lot) : null, height = [3, 6.4, 10.4][town.bell - 1];
  return <section ref={host} className={`fw-view f3-view${stage?.plain ? ' is-plain' : ''}`} aria-label="The town">
    <canvas key={round} ref={canvas} className="f3-canvas" {...looking} />
    {!planning && sites(town).map(place => { const [x, z] = spotOf(place.lot), at = place.lot === BELL ? height + 0.8 : place.level > 1 ? 4 : 2.9; return <Pin key={place.lot} scene={stage} x={x} z={z} up={at}><span className="fw-bar f3-site bt-site"><i style={{ width: `${place.work / place.need.work * 100}%` }} /></span></Pin>; })}
    {!planning && pops.map(pop => <Pin key={pop.id} scene={stage} x={CENTRE[0]} z={CENTRE[1]} up={height}><span className={`fw-pop bt-pop is-${pop.power}`}>{pop.n}<Glyph name="folk" /></span></Pin>)}
    {planning && <p className="bt-told"><b>{planOf(town, planning).name}</b>{planOf(town, planning).tells}</p>}
    {tip && <Pin scene={stage} x={spotOf(lot)[0]} z={spotOf(lot)[1]} up={lot === BELL ? 7 : placeAt(town, lot) ? 4.2 : 3.4}><span className="bt-tip"><Glyph name="bell" />{tip.needs > 1 ? <Star power={tip.needs} /> : 'Every card'}{tip.more && <em>{tip.more}</em>}</span></Pin>}
    {trouble && <p className="f3-trouble">The 3D view needs WebGL 2, which is off in this browser.</p>}
  </section>;
}
