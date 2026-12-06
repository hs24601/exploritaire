import { useCallback, useEffect, useRef, useState } from 'react';
import { useDrag } from '../../village/ui/drag';
import { type MapViewChoice } from '../../village/ui/VillageMap';
import { CIR_CONSTELLATION_ART, CIR_FIRST_TARGET, CIR_SAPLING_TILE, beginCirJourney, landOpeningCir, playStellarCir, playPile, type IdleState, type Target } from '../rules/idle';
import { IdleMap } from './IdleMap';
import { IdleHand } from './IdleHand';
import { IdleBoard } from './IdleBoard';
import { OpeningStars } from './OpeningStars';
import { CirConstellation, CIR_STARS } from './CirConstellation';
import { useIdleAutoSolve } from './useIdleAutoSolve';
import { flyReceipt, targetSelector } from './receiptFlight';
import { useCirCamera } from './useCirCamera';

const ignore = () => {};
export function CirJourney({ state, setState, view, checkpoint, restored }: {
  state: IdleState; setState: React.Dispatch<React.SetStateAction<IdleState>>; view: MapViewChoice;
  checkpoint: React.ComponentProps<typeof OpeningStars>['onCheckpoint']; restored: boolean;
}) {
  const opening = state.awakening!;
  const { dragging, begin } = useDrag();
  const hand = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const [imprinted, setImprinted] = useState(restored);
  const [down, setDown] = useState(!!opening.cirPlayed);
  const [cinema, setCinema] = useState(false);
  const [cue, setCue] = useState({ x: 0, y: 0, dx: 50, dy: 0 });

  const finish = useCallback(() => setImprinted(true), []);
  useEffect(() => { if (!opening.cirPlayed) setDown(dragging?.kind === 'stellar-cir'); }, [dragging, opening.cirPlayed]);
  const impact = useCallback(() => setState(landOpeningCir), [setState]);
  const done = useCallback(() => { setCinema(false); setDown(true); }, []);
  useCirCamera({ host: world, sky, ground: field, down, casting: cinema, puzzling: !!state.table,
    onImpact: impact, onDone: done });
  const cast = (id: number) => {
    setState(current => playStellarCir(current, id));
    setDown(false); setCinema(true);
  };
  const play = useCallback((pile: number, target: Target) => {
    flyReceipt(`[data-receipt-source="pile-${pile}"]`, targetSelector(target));
    setState(current => playPile(current, pile, target));
  }, [setState]);
  const auto = useIdleAutoSolve(state, !state.table, useCallback(move => play(move.pile, move.target), [play]));
  const target = opening.journeyStage === 1 ? CIR_SAPLING_TILE : CIR_FIRST_TARGET;
  const ready = opening.tile !== null && !state.table && !cinema && (opening.journeyStage ?? 0) < 2;
  useEffect(() => {
    if (!ready) return;
    const frame = field.current;
    if (!frame) return;
    const update = () => {
      const token = frame.querySelector('.vg-map-guide')?.getBoundingClientRect();
      const destination = frame.querySelector(`[data-drop="tile"][data-index="${target}"], .vg-guide-target[data-index="${target}"], ${target === CIR_SAPLING_TILE ? '.vg-sapling' : '[data-no-target]'}`)?.getBoundingClientRect();
      const bounds = frame.getBoundingClientRect();
      if (token) setCue({ x: token.x + token.width / 2 - bounds.x, y: token.y + token.height / 2 - bounds.y,
        dx: destination ? destination.x + destination.width / 2 - token.x - token.width / 2 : 65 * (opening.journeyStage === 1 ? 2 : 1),
        dy: destination ? destination.y + destination.height / 2 - token.y - token.height / 2 : 0 });
    };
    const observer = new ResizeObserver(update); observer.observe(frame);
    const timer = setInterval(update, 250); update();
    return () => { observer.disconnect(); clearInterval(timer); };
  }, [ready, target, view, opening.journeyStage]);
  // Locate the shared map's actual projected token, so the cue follows both map views.
  useEffect(() => {
    if (!ready) return;
    const node = field.current;
    const token = node?.querySelector<HTMLElement>('.vg-map-guide');
    if (!node || !token) return;
    const press = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('.vg-map-guide')) return;
      begin(event as unknown as React.PointerEvent, { kind: 'cir-token', id: 'cir', width: 64, height: 64,
        origin: token, ghost: <img src={CIR_CONSTELLATION_ART} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> },
        (_payload, drop) => { if ((drop.drop === 'tile' && drop.index === target) || (drop.drop === 'sapling' && target === CIR_SAPLING_TILE)) setState(current => beginCirJourney(current, target)); });
    };
    token.addEventListener('pointerdown', press);
    return () => token.removeEventListener('pointerdown', press);
  }, [ready, target, begin, setState, view]);
  return <main className={`il-opening-screen il-journey${down ? ' is-ground' : ''}${state.table ? ' is-puzzling' : ''}`} data-complete={opening.cleared} data-journey-stage={opening.journeyStage ?? 0}>
    <div className="il-journey-world" ref={world}>
      <div className="il-journey-sky" ref={sky}>
        <OpeningStars seed={state.seed} paused={opening.cleared || !!opening.cirPlayed} receipts={state.receipts} saved={opening.stellar} onCheckpoint={checkpoint} />
        {state.receipts > 0 && !opening.cirPlayed && <CirConstellation receipts={state.receipts} restored={restored} hand={hand} onImprinted={finish} />}
        {cinema && <svg className="il-cir-sky-lit" viewBox="0 0 512 512" aria-hidden="true">
          <polygon points={CIR_STARS.map(([x, y]) => `${x},${y}`).join(' ')} fill="none" stroke="#ffc989" strokeWidth="1" />
          {CIR_STARS.map(([x, y], index) => <g key={index}><circle cx={x} cy={y} r="2.5" fill="#fff4ce" /><path d={`M${x-6} ${y}h12M${x} ${y-6}v12`} stroke="#ffe3b3" strokeWidth=".7" /></g>)}
        </svg>}
      </div>
      <div className="il-journey-ground" ref={field} data-drop="stellar-cir">
        <IdleMap state={cinema ? { ...state, awakening: { ...opening, tile: 28 } } : state} view={view} minutes={1440} armed={false} onSummon={ignore} onMove={tile => { if (ready) setState(current => beginCirJourney(current, tile)); }} />
        {ready && <div className={`il-cir-move-cue is-step-${opening.journeyStage ?? 0}`} style={{ left: cue.x, top: cue.y, "--cue-distance": `${cue.dx}px`, "--cue-y": `${cue.dy}px` } as React.CSSProperties} aria-hidden="true"><svg viewBox="0 0 40 46"><path d="M14 22V10a4 4 0 0 1 8 0v11l2-2c2-1 4 0 5 2 4-1 6 2 6 5v5c0 8-5 13-12 13h-3c-4 0-7-2-9-5l-6-9a4 4 0 0 1 6-5l3 3" /></svg></div>}
      </div>
    </div>
    {state.table && <section className="il-journey-table il-felt is-awakening" aria-label="Darkness tableau"><div className="il-board-layer"><IdleBoard state={state} ripple onPlay={play} onShelve={ignore} /></div><button className="vg-iconbtn il-journey-auto" data-auto-solve aria-label="Auto-solve" onPointerDown={() => auto.press('pointer')} onPointerUp={() => auto.release('pointer')} onPointerCancel={() => auto.release('pointer')}>↝</button></section>}
    {!opening.cirPlayed && opening.cleared && <div ref={hand} className="il-reward-frame" data-imprinted={imprinted} inert={!imprinted}><IdleHand state={state} onHand={ignore} armed={false} onArm={ignore} onSummon={ignore} onPlayStellarCir={cast} /></div>}
  </main>;
}
