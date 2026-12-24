// The shared table: a stage of places, seven columns, and a foundation for each kin sitting down.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { useReceiptFlight } from '../../components/useReceiptFlight';
import { useDrag } from '../../village/ui/drag';
import { KNACKS, REACH, ROOM_NAMES, SITES, type KinId } from '../rules/data';
import { nextRooms, room } from '../rules/delve';
import { canDraw, canKnack, canPlay, draw, endShift, flourishEvery, goHome, knackOf, leaveCache, payer, play, plays, stock, swept, useKnack as playKnack, type Game } from '../rules/game';
import { plan } from '../rules/solver';
import { COLUMNS, jobsFor, type Rank } from '../rules/table';
import { Icon, Pops, type Pop } from './bits';
import { DelveMiddle, DelveSides } from './Delve';
import { Seats } from './Seats';
import { Ledger } from './Ledger';
import { Stage, type Spot } from './Stage';
import { CardFace, Tableau } from './Tableau';
import { useAuto } from './useAuto';

export type Act = (move: (game: Game) => Game) => boolean;
const isTyping = (event: KeyboardEvent) => event.ctrlKey || event.metaKey || event.altKey || event.repeat;

export function TableView({ game, act, live, pops, tools }: { game: Game; act: Act; live: () => Game; pops: Pop[]; tools: React.ReactNode }) {
  const bout = game.bout!;
  const { delve, shift } = game;
  const host = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const bases = useRef<(HTMLElement | null)[]>([]);
  const piles = useRef<(HTMLElement | null)[]>([]);
  const flight = useReceiptFlight(host);
  const drag = useDrag();
  const [landing, setLanding] = useState<{ seat: number; was: Rank } | null>(null);
  const [armed, setArmed] = useState<number | null>(null);
  const [spots, setSpots] = useState<Partial<Record<KinId, Spot>>>({});
  const active = canPlay(game);
  const crew = useMemo(() => bout.seats.flatMap(s => (s.kin ? [s.kin] : [])), [bout.seats.map(s => s.kin).join()]);

  useEffect(() => { if (!flight.traveling) setLanding(null); }, [flight.traveling]);
  // A new room: everyone steps back from where they were working.
  const roomKey = delve ? `${delve.floor}-${delve.stage}` : 'shift';
  useEffect(() => { setSpots({}); setArmed(null); }, [roomKey]);
  useEffect(() => { if (armed !== null && !canKnack(game, armed)) setArmed(null); }, [game, armed]);

  const hop = useCallback((seat: number, column: number) => {
    const kin = live().bout?.seats[seat]?.kin;
    if (kin) setSpots(all => ({ ...all, [kin]: { column, hops: (all[kin]?.hops ?? 0) + 1 } }));
  }, [live]);
  const refuse = (column: number) => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) cards.current[column]?.animate([{ translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '0' }], { duration: 160 });
  };

  const send = useCallback((column: number, seat?: number, from?: HTMLElement | null) => {
    const now = live();
    const open = plays(now).filter(p => p.column === column && (seat === undefined || p.seat === seat));
    if (!open.length) { refuse(column); return; }
    // With two foundations open, the kin with less AP takes it.
    const pick = open.sort((a, b) => now.bout!.seats[a.seat].ap - now.bout!.seats[b.seat].ap)[0].seat;
    setLanding({ seat: pick, was: now.bout!.seats[pick].rank });
    flight.fly(cards.current[column], bases.current[pick], from);
    hop(pick, column);
    act(g => play(g, column, pick));
  }, [act, live, flight.fly, hop]);
  const turn = useCallback((seat: number, by?: number, from?: HTMLElement | null) => {
    const now = live();
    if (!canDraw(now, seat, by)) return;
    setLanding({ seat, was: now.bout!.seats[seat].rank });
    flight.fly(piles.current[by ?? payer(now.bout!, seat)], bases.current[seat], from);
    act(g => draw(g, seat, by));
  }, [act, live, flight.fly]);
  const cast = useCallback((seat: number, column?: number) => {
    const now = live();
    if (!canKnack(now, seat)) return;
    const knack = KNACKS[knackOf(now.bout!.seats[seat])!];
    if (knack.target === 'place' && column === undefined) { setArmed(old => (old === seat ? null : seat)); return; }
    if (column !== undefined) hop(seat, column);
    setArmed(null);
    act(g => playKnack(g, seat, column));
  }, [act, live, hop]);

  const ghost = () => host.current?.ownerDocument.querySelector<HTMLElement>('.vg-ghost') ?? null;
  const sizeOf = (el: HTMLElement | null) => { const box = el?.getBoundingClientRect(); return { width: box?.width ?? 90, height: box?.height ?? 112 }; };
  const onCard = (event: PointerEvent, column: number, rank: Rank) => {
    if (armed !== null) { event.preventDefault(); cast(armed, column); return; }
    if (!canPlay(live())) return;
    drag.begin(event, { kind: 'card', id: column, ghost: <span className="hl-card is-held"><CardFace rank={rank} /></span>, ...sizeOf(cards.current[column]) },
      (_, at) => { if (at.drop === 'seat') send(column, at.index, ghost()); }, () => send(column));
  };
  const onStock = (event: PointerEvent, seat: number) => drag.begin(event, { kind: 'stock', id: seat, ghost: <span className="hl-card is-held is-back" />, ...sizeOf(piles.current[seat]) },
    (_, at) => { if (at.drop === 'seat') turn(at.index, seat, ghost()); }, () => turn(seat, seat));
  const onKnack = (event: PointerEvent, seat: number) => {
    const knack = KNACKS[knackOf(bout.seats[seat])!];
    if (knack.target === 'table') { event.preventDefault(); cast(seat); return; }
    drag.begin(event, { kind: 'knack', id: seat, ghost: <span className="hl-knack is-ready is-held">{knack.name}</span>, width: 150, height: 44 }, (_, at) => { if (at.drop === 'place') cast(seat, at.index); }, () => cast(seat));
  };

  const auto = useAuto(() => plan(live())?.play ?? null, send, !active || armed !== null, () => flight.busyRef.current);
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (isTyping(event) || event.defaultPrevented) return;
      const key = event.key.toLowerCase();
      const seats = live().bout?.seats.length ?? 0;
      if (key === 'escape') { setArmed(null); return; }
      if (key >= '1' && key <= String(COLUMNS)) { if (armed !== null) cast(armed, Number(key) - 1); else send(Number(key) - 1); return; }
      const seat = 'qwer'.indexOf(key), pile = 'asdf'.indexOf(key);
      if (seat >= 0 && seat < seats) cast(seat);
      else if (pile >= 0 && pile < seats) turn(pile);
      else if (event.code === 'Space' && !(event.target as Element).closest?.('button')) {
        event.preventDefault();
        const list = live().bout?.seats ?? [];
        turn(list.reduce((best, s, i) => (s.kin && (best < 0 || s.stamina > list[best].stamina) ? i : best), -1));
      }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [armed, cast, live, send, turn]);

  const every = flourishEvery(game);
  const left = active ? every - (bout.run % every) : every;
  const over = active && (swept(game) || (!stock(bout) && !plays(game).length && delve?.stage !== 'fight'));
  const title = shift ? SITES[shift.site].name : delve!.floor && delve!.stage !== 'route' ? ROOM_NAMES[room(delve!)?.kind ?? 'fight'] : 'The Underroot';
  return <div ref={host} className={`hl-table is-${shift?.site ?? 'underroot'}${armed !== null ? ' is-arming' : ''}`} data-stage={delve?.stage ?? 'shift'}>
    <header className="hl-top">
      <h1>{title}{delve && delve.floor > 0 && <small>Floor {delve.floor} of {REACH[game.town.light]}</small>}</h1>
      {active && <div className={`hl-run${bout.run ? ' is-live' : ''}`} aria-label={`Run of ${bout.run}`} title={`Every ${every}th card of a run does more work`}>
        <b key={bout.run}>{bout.run}</b><span>run</span>
        <span className="hl-run-dots" aria-hidden="true">{Array.from({ length: every }, (_, i) => <i key={i} className={i < every - left || (bout.run > 0 && left === every) ? 'is-on' : ''} />)}</span>
        <em>×{jobsFor((Math.floor(bout.run / every) + 1) * every, every)}</em>
      </div>}
      <div className="hl-tools">
        {active && <button type="button" data-auto-solve className="hl-tool is-wide" title="Tap to play one card, hold to keep playing. Ctrl does the same." onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); auto.press('button'); }}
          onPointerUp={() => auto.release('button')} onPointerCancel={() => auto.release('button')} onContextMenu={event => event.preventDefault()}><Icon name="play" />Auto</button>}
        {tools}
      </div>
    </header>
    <Stage game={game} crew={crew} spots={spots} pops={pops} armed={armed !== null} onPlace={column => { if (armed !== null) cast(armed, column); }} />
    {delve ? <DelveSides game={game} act={act} pops={pops} /> : <Ledger game={game} />}
    {active ? <Tableau table={bout.table} armed={armed !== null} refs={(column, el) => { cards.current[column] = el; }} onDown={onCard} onKey={column => (armed !== null ? cast(armed, column) : send(column))} />
      : delve && <DelveMiddle game={game} act={act} />}
    <Seats game={game} pops={pops} armed={armed} landing={flight.traveling ? landing : null} onStock={onStock} onStockKey={seat => turn(seat)} onKnack={onKnack} onKnackKey={seat => cast(seat)}
      refs={{ base: (seat, el) => { bases.current[seat] = el; }, stock: (seat, el) => { piles.current[seat] = el; } }} />
    <div className="hl-leave">
      {shift && <button type="button" className={`hl-button${over ? ' is-main' : ''}`} onClick={() => act(endShift)}>End shift</button>}
      {delve?.stage === 'cache' && <button type="button" className={`hl-button${over ? ' is-main' : ''}`} onClick={() => act(leaveCache)}>Move on</button>}
      {delve?.stage === 'fight' && <button type="button" className="hl-button is-quiet" title="Get out now and drop half the pack" onClick={() => act(goHome)}>Run for it</button>}
      {delve?.stage === 'route' && delve.floor > 0 && <button type="button" className={`hl-button${nextRooms(delve).length ? '' : ' is-main'}`} onClick={() => act(goHome)}>Climb home</button>}
    </div>
    <div className="hl-shout" aria-live="polite"><Pops pops={pops.filter(pop => pop.column === undefined && pop.seat === undefined && pop.foe === undefined)} /></div>
  </div>;
}
