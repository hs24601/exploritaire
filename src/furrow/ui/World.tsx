// The farm, seen from above and a little in front. It follows the farmer and acts out each card.
import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { COOP_AT, CROP, FOLK, FOLK_IDS, HOME, PLOTS, PROJECTS, ROCKS, TALL, TREES, WIDE, type Tile } from '../rules/data';
import { has, isRipe, project, type Farm, type Plot } from '../rules/farm';
import type { Beat, Note, Verb } from '../rules/work';
import { goal } from '../rules/brain';
import { Art, Star, VERB_ART, art, goodArt } from './bits';
import { useStage, type Walker } from './useStage';
import type { WorldProps } from '../Page';

/** A place on the map: x and y in tiles, feet on the ground. */
const at = (x: number, y: number, lift = 0): CSSProperties => ({ left: `calc(var(--t) * ${x + 0.5})`, top: `calc(var(--t) * ${y + 0.86})`, zIndex: Math.round(y * 10) + 10 + lift });
const Thing = ({ x, y, lift, className, children }: { x: number; y: number; lift?: number; className: string; children: ReactNode }) => <div className={`fw-thing ${className}`} style={at(x, y, lift)}>{children}</div>;

const EDGE: [number, number, number][] = [[0.2, 1.7, 1], [1.6, 0.9, 0.9], [3.1, 1.5, 1.05], [4.7, 0.8, 0.95], [6.1, 1.5, 0.9], [15.9, 0.9, 0.85], [17.3, 0.5, 1], [18.7, 1.2, 0.9], [23.4, 0.8, 0.95], [33.3, 5.2, 1], [33.4, 12.6, 1.1], [0, 4.1, 0.9], [8.4, 12.9, 0.8], [21.4, 12.8, 0.9]];
const Scenery = memo(() => <>
  <Art name="h:ridge" className="fw-ridge" />
  {EDGE.map(([x, y, size], i) => <Thing key={i} x={x} y={y} className="is-edge"><Art name="h:pine" style={{ height: `calc(var(--t) * ${3 * size})` }} /></Thing>)}
  <Thing x={11.1} y={3.2} className="is-home"><Art name="h:cave" alt="Home" /></Thing>
  <Thing x={21} y={3.1} className="is-stall"><Art name="h:b-stall" alt="Mochi's stall" /></Thing>
  <Thing x={24} y={11.2} className="is-reeds"><Art name="reeds" /></Thing><Thing x={31.6} y={10.8} className="is-reeds"><Art name="reeds" /></Thing>
  <Thing x={29.6} y={10.3} className="is-lily"><Art name="lily" /></Thing><Thing x={26} y={10.6} className="is-lily"><Art name="lily" /></Thing>
</>);

const stage = (plot: Plot) => {
  if (!plot.crop) return null;
  if (isRipe(plot)) return plot.crop === 'berry' ? 'h:bush-ripe' : `h:${plot.crop}`;
  const grown = plot.age / CROP[plot.crop].nights;
  if (!plot.age) return 'h:sprout';
  if (plot.crop === 'berry') return grown < 0.5 ? 'h:sprout' : 'h:bush';
  return grown < 0.34 ? 'h:sprout' : plot.crop === 'starbloom' ? 'h:starbloom-bud' : `h:${plot.crop}-leaves`;
};
const Field = memo(({ plots }: { plots: Plot[] }) => <>{plots.map((plot, i) => {
  const [x, y] = PLOTS[i], look = stage(plot);
  return <div key={i}>
    <div className={`fw-soil${plot.tilled ? '' : ' is-wild'}`} style={{ left: `calc(var(--t) * ${x})`, top: `calc(var(--t) * ${y})` }}><Art name={plot.tilled ? plot.wet ? 'h:plot-wet' : 'h:plot-dry' : 'weeds'} /></div>
    {look && <Thing x={x} y={y - 0.18} className={`fw-crop is-${plot.crop}${isRipe(plot) ? ' is-ripe' : ''}`}><Art key={look} name={look} /></Thing>}
  </div>;
})}</>);

const Trees = memo(({ trees, rocks }: { trees: Farm['trees']; rocks: Farm['rocks'] }) => <>
  {TREES.map(([x, y], i) => <Thing key={i} x={x} y={y} className="is-tree">{trees[i].hp > 0 ? <Art key={trees[i].hp} name="h:pine" className={trees[i].hp < 4 ? `is-hit is-${trees[i].hp}` : ''} /> : <><Art name="h:stump" className="is-stump" /><Art name="h:pine" className="is-felled" /></>}</Thing>)}
  {ROCKS.map(([x, y], i) => <Thing key={i} x={x} y={y} className="is-rock">{rocks[i].hp > 0 ? <Art key={rocks[i].hp} name="h:boulder" className={rocks[i].hp < 3 ? 'is-hit' : ''} /> : <Art name="h:rubble" className="is-rubble" />}</Thing>)}
</>);

const LAMPS: Tile[] = [[24, 5], [19, 5], [13, 5], [5, 3], [28, 5]];
function Buildings({ farm }: { farm: Farm }) {
  const next = project(farm);
  return <>
    {PROJECTS.filter(p => has(farm, p.id)).map(({ id, spot: [x, y] }) => <div key={id}>
      {id === 'lanterns' ? LAMPS.map(([lx, ly]) => <Thing key={lx} x={lx} y={ly} className="is-lantern"><Art name="h:b-lantern" /></Thing>)
        : <Thing x={x} y={y} className={`is-${id}`}><Art name={id === 'arch' ? 'h:gate' : id === 'coop' ? 'coop' : `h:b-${id}`} /></Thing>}
      {id === 'coop' && [0, 1, 2].map(i => <Thing key={i} x={COOP_AT[0] - 1.3 + i * 1.5} y={COOP_AT[1] - 0.3 + (i % 2) * 0.9} className={`is-hen is-${i}`}><Art name="hen" /><Art name="hen-peck" /></Thing>)}
    </div>)}
    {next && farm.site !== null && <Thing x={next.spot[0]} y={next.spot[1]} className="is-site"><Art name="site" /><span className="fw-bar"><i style={{ width: `${(1 - farm.site / next.work) * 100}%` }} /></span></Thing>}
    {Array.from({ length: farm.eggs }, (_, i) => <Thing key={i} x={COOP_AT[0] - 0.7 + (i % 3) * 0.42} y={COOP_AT[1] + 0.2 + Math.floor(i / 3) * 0.3} className="is-egg"><Art name="egg" /></Thing>)}
  </>;
}
/** Neighbours keep to their own corners, and gather at the arch for the fair. */
const AT_FAIR: Tile[] = [[14.2, 11.7], [9.6, 11.6], [13.9, 12.6]];
const Folk = memo(({ fair }: { fair: boolean }) => <>{FOLK_IDS.map((id, i) => <Thing key={`${id}${fair}`} x={fair ? AT_FAIR[i][0] : FOLK[id].spot[0]} y={fair ? AT_FAIR[i][1] : FOLK[id].spot[1]} className={`is-folk is-${id}`}><Art name={id === 'mochi' ? 'mochi-sit' : `h:${id}-stand`} alt={FOLK[id].name} /></Thing>)}</>);

const CROUCH: (Verb | 'draw')[] = ['sow', 'pick', 'find', 'eggs'];
const Actor = ({ who, refTo, beat, beats }: { who: 'hero' | 'banks'; refTo: (el: HTMLDivElement | null) => void; beat: Beat | null; beats: number }) => {
  const busy = beat && beat.verb !== 'walk' && beat.verb !== 'sleep' && beat.verb !== 'draw' && (beat.who === 1) === (who === 'banks');
  return <div className={`fw-actor is-${who}${busy ? ' is-busy' : ''}${busy && CROUCH.includes(beat.verb) ? ' is-low' : ''}`} ref={refTo}>
    <i className="fw-shade" /><div key={busy ? beats : 'still'} className="fw-sprite" style={{ backgroundImage: `url(${art(`${who}-walk`)})` }} />
    {busy && !['sell', 'chat', 'show', 'eggs', 'find'].includes(beat.verb) && <Art key={`tool${beats}`} name={VERB_ART[beat.verb as Verb]} className={`fw-tool-art is-${beat.verb}`} />}
  </div>;
};

interface Pop extends Note { id: number; order: number }
function usePops(beat: Beat | null, beats: number): Pop[] {
  const [pops, setPops] = useState<Pop[]>([]);
  useEffect(() => {
    if (!beat?.notes.length) return;
    const fresh = beat.notes.map((note, i) => ({ ...note, id: beats * 100 + i, order: i }));
    setPops(old => [...old.slice(-14), ...fresh]);
    const timer = window.setTimeout(() => setPops(old => old.filter(pop => !fresh.some(f => f.id === pop.id))), 1500);
    return () => clearTimeout(timer);
  }, [beat, beats]);
  return pops;
}

/** Colour the light by the hour: peach at dawn, clear by mid morning, amber before dusk, then blue. */
function light(farm: Farm): CSSProperties {
  if (farm.asleep) return { backgroundColor: '#28306a', opacity: 0.68 };
  const h = farm.minute / 60;
  if (h < 8) return { backgroundColor: '#ffc99a', opacity: 0.42 * (8 - h) / 2 };
  if (h < 16) return { backgroundColor: farm.rain ? '#8ea2b8' : '#ffffff', opacity: farm.rain ? 0.5 : 0 };
  if (h < 19) return { backgroundColor: '#f0955c', opacity: 0.12 + 0.14 * (h - 16) };
  return { backgroundColor: h < 20.5 ? '#8d5f94' : '#3d4182', opacity: Math.min(0.66, 0.5 + 0.06 * (h - 19)) };
}

export function World({ farm, beat, beats }: WorldProps) {
  const host = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement | null>(null), mate = useRef<HTMLDivElement | null>(null);
  const stageRef = useStage(host, world, hero, mate);
  const pops = usePops(beat, beats);
  const target = farm.asleep ? null : goal(farm, farm.task);
  const met = useRef(!!farm.mate);

  useLayoutEffect(() => {
    const move = (walker: Walker, tile: Tile, trail: Tile[] | null, look: Tile | null) => {
      walker.look = look;
      if (trail) walker.queue.push(...trail);
      else walker.queue.push(tile);
    };
    const scene = stageRef.current;
    if (!beat) { scene.place(farm.at, farm.mate); return; }
    const worked = beat.verb !== 'walk' && beat.verb !== 'draw';
    move(scene.hero, farm.at, beat.verb === 'walk' ? beat.trail.slice(1) : null, worked && beat.who === 0 ? beat.look : null);
    if (farm.mate && !met.current) Object.assign(scene.mate, { x: farm.mate[0], y: farm.mate[1], queue: [] });
    met.current = !!farm.mate;
    if (farm.mate) move(scene.mate, farm.mate, beat.verb === 'walk' ? beat.trail.slice(1, -1).slice(-1) : null, worked && beat.who === 1 ? beat.look : null);
    scene.wake();
  }, [beats]);
  useLayoutEffect(() => { stageRef.current.night = farm.asleep > 0; stageRef.current.wake(); }, [farm.asleep > 0]);

  const float = farm.line && target && farm.task.job === 'fish' ? target.look : null, rod = target?.at ?? farm.at;
  return <section ref={host} className={`fw-view${farm.asleep ? ' is-night' : ''}${farm.minute >= 1140 ? ' is-dark' : ''}`} aria-label="The farm" data-drop="farm">
    <div ref={world} className="fw-world" style={{ width: `calc(var(--t) * ${WIDE})`, height: `calc(var(--t) * ${TALL})`, backgroundImage: `url(${art('ground')})` }}>
      <Scenery />
      <Field plots={farm.plots} />
      <Trees trees={farm.trees} rocks={farm.rocks} />
      <Buildings farm={farm} />
      <Folk fair={!!farm.fair && (farm.fair.left > 0 || farm.fairDay === farm.day) && !farm.asleep} />
      {farm.finds.map(([x, y]) => <Thing key={`${x},${y}`} x={x} y={y} className="is-find"><Art name="flower" /></Thing>)}
      {float && <><svg className="fw-line" viewBox={`0 0 ${WIDE} ${TALL}`} aria-hidden="true"><path d={`M${rod[0] + 1.18} ${rod[1] - 0.15}Q${(rod[0] + float[0]) / 2 + 0.9} ${rod[1] - 0.6} ${float[0] + 0.5} ${float[1] + 0.5}`} /></svg>
        <Thing x={float[0]} y={float[1]} lift={1} className={`is-bobber${farm.line!.slack ? ' is-slack' : ''}`}><Art key={farm.line!.fight} name="bobber" /><span className="fw-fight">{Array.from({ length: Math.max(1, farm.line!.fight) }, (_, i) => <i key={i} />)}</span></Thing></>}
      {farm.asleep > 0 ? <Thing x={HOME[0]} y={HOME[1] - 0.55} lift={20} className="is-nap"><Art name="hero-nap" alt="Asleep" /></Thing> : null}
      <Actor who="hero" refTo={el => { hero.current = el; }} beat={beat} beats={beats} />
      {farm.mate && <Actor who="banks" refTo={el => { mate.current = el; }} beat={beat} beats={beats} />}
      <div className="fw-light" style={light(farm)} />
      <div className="fw-glows">{[...(farm.asleep || farm.minute >= 1140 ? [[HOME[0], 3.2, 3.4], ...(has(farm, 'lanterns') ? LAMPS.map(([x, y]) => [x + 0.3, y - 0.6, 2.4]) : []), ...(has(farm, 'campfire') ? [[7, 2.6, 3]] : []), ...(has(farm, 'arch') ? [[12, 10.6, 4]] : [])] : [])].map(([x, y, r]) =>
        <i key={`${x},${y}`} className={y === 3.2 ? 'is-home' : ''} style={{ left: `calc(var(--t) * ${x + 0.5})`, top: `calc(var(--t) * ${y + 0.5})`, width: `calc(var(--t) * ${r * 2})`, height: `calc(var(--t) * ${r * 2})` }} />)}</div>
      {pops.map(pop => <span key={pop.id} className={`fw-pop is-${pop.tone}`} style={{ left: `calc(var(--t) * ${pop.x + 0.5})`, top: `calc(var(--t) * ${pop.y - (pop.tone === 'water' || pop.tone === 'soil' ? -0.5 : 0.5 + pop.order * 0.4)})`, animationDelay: `${pop.order * 45}ms` }}>
        {pop.tone === 'water' || pop.tone === 'soil' ? <><i /><i /><i /><i /></> : <>{pop.text}{pop.good && <Art name={goodArt(pop.good)} />}{pop.tone === 'coin' && <Art name="coin" />}{pop.tone === 'wood' && <Art name="h:wood" />}{pop.tone === 'stone' && <Art name="h:stone" />}{pop.tone !== 'rest' && pop.tone !== 'coin' && <Star power={pop.star ?? 1} />}</>}
      </span>)}
    </div>
    {farm.rain && !farm.asleep && <div className="fw-rain" />}
  </section>;
}
