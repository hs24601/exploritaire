// Furrow: a farm that runs on golf. Each card is one thing done; the farmer decides what.
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type PointerEvent, type ReactNode } from 'react';
import { useReceiptFlight } from '../components/useReceiptFlight';
import { useDrag } from '../village/ui/drag';
import type { Rank } from '../hollow/rules/table';
import { useAuto } from '../hollow/ui/useAuto';
import { isMuted, setMuted, sound } from '../hollow/ui/sound';
import { powerOf } from './rules/data';
import { draw, newGame, play, plays, type Game } from './rules/game';
import { plan } from './rules/solver';
import { ahead } from './rules/work';
import { checkpoint, load, save } from './save';
import { Art, Icon, clock, inBag } from './ui/bits';
import { DaySlate, Fair } from './ui/Night';
import { Agenda, Columns, Face, Now, Seat, Stock, Streak } from './ui/Tray';
import type { Beat } from './rules/work';
import type { Farm } from './rules/farm';
import './furrow.css';

const params = new URLSearchParams(location.search);
const preview = params.has('seed') || params.has('state');
const freshSeed = () => Math.floor(Math.random() * 2 ** 31);
const start = (): Game => (preview ? checkpoint(params.get('state') ?? '', Number(params.get('seed')) || 7) : load() ?? newGame(freshSeed()));

function listen(before: Game, after: Game) {
  if (!after.beat) return;
  if (after.beat.verb === 'draw') sound.draw();
  else sound.card(after.run, powerOf(after.run) > powerOf(before.run));
  if (after.farm.built.length > before.farm.built.length) sound.build();
  if (after.farm.ribbon !== before.farm.ribbon || after.farm.day !== before.farm.day) sound.glad();
}

export interface WorldProps { farm: Farm; beat: Beat | null; beats: number }
/** The page around the farm: the golf table, the clock and the menu. World draws the farm itself. */
export function Furrow({ World, look = '', settings, fanfare = 0 }: { World: ComponentType<WorldProps>; look?: string; settings?: ReactNode; /** How long the fair's ending plays before its card comes up. */ fanfare?: number }) {
  const [game, setGame] = useState(start);
  const now = useRef(game);
  const live = useCallback(() => now.current, []);
  const act = useCallback((move: (game: Game) => Game) => {
    const before = now.current, after = move(before);
    if (after === before) return false;
    now.current = after;
    setGame(after);
    if (!preview) save(after);
    if (after.beats > before.beats) listen(before, after);
    return true;
  }, []);
  const host = useRef<HTMLElement>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]), seats = useRef<(HTMLElement | null)[]>([]), pile = useRef<HTMLElement | null>(null);
  const flight = useReceiptFlight(host);
  const drag = useDrag();
  const [landing, setLanding] = useState<{ seat: number; was: Rank } | null>(null);
  const [say, setSay] = useState<{ text: string; id: number } | null>(null);
  const [menu, setMenu] = useState(false), [sure, setSure] = useState(false), [quiet, setQuiet] = useState(isMuted);
  const [cheered, setCheered] = useState(game.farm.ribbon);
  const { farm } = game;
  const won = farm.ribbon > 0 && !cheered, [bow, setBow] = useState(!fanfare);
  useEffect(() => {
    if (!won || !fanfare) return;
    const timer = window.setTimeout(() => setBow(true), fanfare);
    return () => { clearTimeout(timer); setBow(false); };
  }, [won, fanfare]);
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__furrow = { live, act }; }, [live, act]);
  useEffect(() => { if (!flight.traveling) setLanding(null); }, [flight.traveling]);
  useEffect(() => {
    if (!game.beat?.say) return;
    setSay({ text: game.beat.say, id: game.beats });
    const timer = window.setTimeout(() => setSay(null), 3200);
    return () => clearTimeout(timer);
  }, [game.beats]);

  const send = useCallback((column: number, seat?: number, from?: HTMLElement | null) => {
    const at = live(), open = plays(at).filter(p => p.column === column && (seat === undefined || p.seat === seat));
    if (!open.length) {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) cards.current[column]?.animate([{ translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '0' }], { duration: 160 });
      return;
    }
    // A card that fits both foundations goes where the longer run is.
    const pick = open.length > 1 ? plan(at, 5, 200, column)!.seat : open[0].seat;
    if (at.farm.ribbon) setCheered(at.farm.ribbon);
    setLanding({ seat: pick, was: at.seats[pick] });
    flight.fly(cards.current[column], seats.current[pick], from);
    act(g => play(g, column, pick));
  }, [act, live, flight.fly]);
  const turn = useCallback((from?: HTMLElement | null) => {
    setLanding({ seat: 0, was: live().seats[0] });
    flight.fly(pile.current, seats.current[0], from);
    act(draw);
  }, [act, live, flight.fly]);

  const ghost = () => host.current?.ownerDocument.querySelector<HTMLElement>('.vg-ghost') ?? null;
  const sizeOf = (el: HTMLElement | null) => { const box = el?.getBoundingClientRect(); return { width: box?.width ?? 84, height: box?.height ?? 104 }; };
  const refs = useCallback((column: number, el: HTMLButtonElement | null) => { cards.current[column] = el; }, []);
  // A card can be handed to a foundation, or straight to the farm.
  const onCard = useCallback((event: PointerEvent, column: number, rank: Rank) => drag.begin(event, { kind: 'card', id: column, ghost: <span className="fw-card is-held"><Face rank={rank} /></span>, ...sizeOf(cards.current[column]) },
    (_, at) => { if (at.drop === 'seat') send(column, at.index, ghost()); else if (at.drop === 'farm') send(column, undefined, ghost()); }, () => send(column)), [drag, send]);
  const onStock = (event: PointerEvent) => drag.begin(event, { kind: 'stock', id: 0, ghost: <span className="fw-card is-held is-back" />, ...sizeOf(pile.current) },
    (_, at) => { if (at.drop === 'seat' || at.drop === 'farm') turn(ghost()); }, () => turn());

  const auto = useAuto(() => plan(live()), send, menu, () => flight.busyRef.current);
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.defaultPrevented) return;
      if (event.key === 'Escape') { setMenu(false); return; }
      if (menu) return;
      if (event.key >= '1' && event.key <= '7') send(Number(event.key) - 1);
      else if (event.code === 'Space' && !(event.target as Element).closest?.('button')) { event.preventDefault(); turn(); }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [menu, send, turn]);

  const soon = useMemo(() => ahead(farm).slice(1), [farm.task.job, farm.task.ref, farm.asleep > 0, farm.day, farm.built.length]);
  return <main ref={host} className={`fw-app${farm.asleep ? ' is-dream' : ''}${look}`}>
    <World farm={farm} beat={game.beat} beats={game.beats} />
    <header className="fw-top">
      <div className="fw-day"><Icon name={farm.rain ? 'rain' : farm.minute >= 1140 ? 'night' : 'sun'} /><b>Day {farm.day}</b><span>{clock(farm.minute)}</span></div>
      <ul className="fw-purse"><li title="Coins"><Art name="coin" /><b key={farm.coins}>{farm.coins}</b></li><li title="Wood"><Art name="h:wood" /><b key={farm.wood}>{farm.wood}</b></li><li title="Stone"><Art name="h:stone" /><b key={farm.stone}>{farm.stone}</b></li><li title="In the basket, waiting to be sold"><Art name="basket" /><b key={inBag(farm)}>{inBag(farm)}</b></li></ul>
      <div className="fw-tools">
        <button type="button" data-auto-solve className="fw-tool is-wide" title="Tap to play one card, hold to keep playing. Ctrl does the same." onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); auto.press('button'); }}
          onPointerUp={() => auto.release('button')} onPointerCancel={() => auto.release('button')} onContextMenu={event => event.preventDefault()}><Icon name="play" />Auto</button>
        <button type="button" className="fw-tool" aria-label={quiet ? 'Sound on' : 'Sound off'} title={quiet ? 'Sound on' : 'Sound off'} onClick={() => { setMuted(!quiet); setQuiet(!quiet); }}><Icon name={quiet ? 'mute' : 'sound'} /></button>
        <button type="button" className="fw-tool" aria-label="Menu" title="Menu" aria-expanded={menu} onClick={() => { setMenu(!menu); setSure(false); }}><Icon name="menu" /></button>
      </div>
    </header>
    {say && <p key={say.id} className="fw-say" role="status">{say.text}</p>}
    {farm.asleep > 0 && <DaySlate farm={farm} />}
    <footer className="fw-tray">
      <Streak run={game.run} />
      <div className="fw-left">
        <Now farm={farm} run={game.run} />
        <Stock farm={farm} refTo={el => { pile.current = el; }} onDown={onStock} onKey={() => turn()} />
        <Seat game={game} seat={0} was={landing?.seat === 0 && flight.traveling ? landing.was : null} refTo={el => { seats.current[0] = el; }} />
      </div>
      <Columns table={game.table} refs={refs} onDown={onCard} onKey={send} />
      <div className="fw-right">
        {game.seats.length > 1 ? <Seat game={game} seat={1} was={landing?.seat === 1 && flight.traveling ? landing.was : null} refTo={el => { seats.current[1] = el; }} /> : <span className="fw-seat is-open" aria-hidden="true" />}
        <Agenda farm={farm} list={soon} />
      </div>
    </footer>
    {won && bow && <Fair farm={farm} onClose={() => setCheered(farm.ribbon)} />}
    {menu && <div className="fw-veil is-menu" onPointerDown={event => { if (event.target === event.currentTarget) setMenu(false); }}><section className="fw-sheet" role="dialog" aria-modal="true" aria-label="Menu">
      <button type="button" className="fw-close" aria-label="Close" onClick={() => setMenu(false)}><Icon name="close" /></button>
      <h2>Furrow</h2>
      <ul className="fw-sums"><li><b>{farm.total.cards}</b> cards</li><li><b>{farm.total.best}</b> best streak</li><li><Art name="coin" /><b>{farm.total.coins}</b></li></ul>
      {sure ? <><p>Start over from day 1?</p><button type="button" className="fw-button is-main" onClick={() => { act(() => newGame(freshSeed())); setCheered(0); setMenu(false); }}>Start over</button></>
        : <button type="button" className="fw-button" onClick={() => setSure(true)}>New game</button>}
      {settings}
    </section></div>}
  </main>;
}
