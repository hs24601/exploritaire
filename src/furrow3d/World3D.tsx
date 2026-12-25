// The farm seen in the round. The valley draws itself on the canvas; this ties it to the page and adds the few words that float over it.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { WorldProps } from '../furrow/Page';
import { goal } from '../furrow/rules/brain';
import { project } from '../furrow/rules/farm';
import type { Beat, Note } from '../furrow/rules/work';
import { Art, Star, goodArt } from '../furrow/ui/bits';
import { createValley, loadPictures, type Valley } from './engine/valley';
import { readLevel, type Level } from './engine/quality';
import { useLook } from './useLook';

/** Words that stay over a place in the valley as the camera moves. */
function Pin({ valley, x, z, up, children }: { valley: Valley | null; x: number; z: number; up: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => (valley && ref.current ? valley.pin({ el: ref.current, at: [x, z], up }) : undefined), [valley, x, z, up]);
  return <div className="f3-pin" ref={ref}>{children}</div>;
}

interface Pop extends Note { id: number; order: number }
/** Splashes and flying soil are drawn in the valley itself; only words and prizes float up here. */
function usePops(beat: Beat | null, beats: number): Pop[] {
  const [pops, setPops] = useState<Pop[]>([]);
  useEffect(() => {
    const fresh = (beat?.notes ?? []).filter(note => note.text).map((note, i) => ({ ...note, id: beats * 100 + i, order: i }));
    if (!fresh.length) return;
    setPops(old => [...old.slice(-10), ...fresh]);
    const timer = window.setTimeout(() => setPops(old => old.filter(pop => !fresh.some(f => f.id === pop.id))), 1500);
    return () => clearTimeout(timer);
  }, [beat, beats]);
  return pops;
}

export function World3D({ farm, beat, beats }: WorldProps) {
  const host = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [valley, setValley] = useState<Valley | null>(null), [trouble, setTrouble] = useState(false);
  // Phones take the graphics chip away from a page in the background, or from one that asks too much. The valley is built again either way, lighter in the second case.
  const [round, setRound] = useState(0), level = useRef<Level>(readLevel());
  const latest = useRef(farm);
  latest.current = farm;
  const pops = usePops(beat, beats);

  useEffect(() => {
    let made: Valley | null = null, gone = false, watch: ResizeObserver | null = null;
    const drawing = canvas.current!;
    const again = () => { document.removeEventListener('visibilitychange', again); if (gone) return; if (document.hidden) document.addEventListener('visibilitychange', again); else { setValley(null); setRound(n => n + 1); } };
    const lost = (event: Event) => { event.preventDefault(); if (gone) return; if (!document.hidden) level.current = 'low'; made?.hold(true); again(); };
    drawing.addEventListener('webglcontextlost', lost);
    loadPictures(`${import.meta.env.BASE_URL}assets/runtime/`).then(pictures => {
      if (gone || !canvas.current || !host.current) return;
      const view = host.current;
      made = createValley(canvas.current, pictures, level.current, matchMedia('(prefers-reduced-motion: reduce)').matches);
      const fit = () => made!.resize(view.clientWidth, view.clientHeight, view.parentElement!.querySelector<HTMLElement>('.fw-tray')?.offsetHeight ?? 0);
      watch = new ResizeObserver(fit);
      watch.observe(view);
      fit();
      made.sync(latest.current, null);
      if (!(import.meta.env.DEV && new URLSearchParams(location.search).has('hold'))) made.start();
      if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__valley = made;
      setValley(made);
    }).catch(error => { console.error(error); if (!gone) setTrouble(true); });
    return () => { gone = true; document.removeEventListener('visibilitychange', again); drawing.removeEventListener('webglcontextlost', lost); watch?.disconnect(); made?.dispose(); };
  }, [round]);
  useLayoutEffect(() => { valley?.sync(farm, beat); }, [farm]);

  const looking = useLook(valley?.view);

  const next = project(farm), target = farm.asleep ? null : goal(farm, farm.task), fighting = farm.line && farm.task.job === 'fish' && target;
  return <section ref={host} className={`fw-view f3-view${valley?.plain ? ' is-plain' : ''}`} aria-label="The farm" data-drop="farm">
    <canvas key={round} ref={canvas} className="f3-canvas" {...looking} data-drop="farm" />
    {next && farm.site !== null && <Pin valley={valley} x={next.spot[0]} z={next.spot[1]} up={2.1}><span className="fw-bar f3-site"><i style={{ width: `${(1 - farm.site / next.work) * 100}%` }} /></span></Pin>}
    {fighting && <Pin valley={valley} x={target.look[0]} z={target.look[1]} up={0.55}><span className="fw-fight f3-fight">{Array.from({ length: Math.max(1, farm.line!.fight) }, (_, i) => <i key={i} />)}</span></Pin>}
    {pops.map(pop => <Pin key={pop.id} valley={valley} x={pop.x} z={pop.y} up={(pop.tone === 'rest' ? 1.5 : 1.45) + pop.order * 0.42}>
      <span className={`fw-pop is-${pop.tone}`} style={{ animationDelay: `${pop.order * 45}ms` }}>{pop.text}{pop.good && <Art name={goodArt(pop.good)} />}{pop.tone === 'coin' && <Art name="coin" />}{pop.tone === 'wood' && <Art name="h:wood" />}{pop.tone === 'stone' && <Art name="h:stone" />}{pop.tone !== 'rest' && pop.tone !== 'coin' && <Star power={pop.star ?? 1} />}</span>
    </Pin>)}
    {trouble && <p className="f3-trouble">The 3D view needs WebGL 2, which is off in this browser.{import.meta.env.BASE_URL === '/' && <> <a href="/furrow.html">Open the painted map</a></>}</p>}
  </section>;
}
