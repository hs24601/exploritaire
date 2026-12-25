// Belltown: a town that runs on golf. The villagers in line load the cards with work; when the bell rings they go and do what was collected, while the next shift is played for.
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { useReceiptFlight } from '../components/useReceiptFlight';
import { Icon, clock } from '../furrow/ui/bits';
import { Seat } from '../furrow/ui/Tray';
import { WILD, type Rank } from '../hollow/rules/table';
import { isMuted, setMuted, sound } from '../hollow/ui/sound';
import { useAuto } from '../hollow/ui/useAuto';
import { useDrag } from '../village/ui/drag';
import { AGES, CALLS, FEATS, FINDS, GOODS, MASTER, TRADES, powerOf, type Kind, type Trade } from './rules/data';
import { SETS, skillOf, stepsOf, wanted } from './rules/folk';
import { build, choose, depart, draw, newGame, onward, play, plays, turnBack, turnOver, welcome, wild, work, type Game, type Token } from './rules/game';
import { BELL, abroad, beds, bestLot, canBegin, holds, planOf, someone, young, type Town } from './rules/town';
import { canGo, moving, threat, volunteers, type Beat } from './rules/trip';
import { TRICKS } from './rules/tricks';
import type { PlaceId } from './rules/wilds';
import { think } from './rules/wits';
import { checkpoint, load, save } from './save';
import { Count, FeatMark, GOOD_NAMES, Glyph, GoodArt, PlanArt, TradeArt } from './ui/bits';
import { CardFace, Columns, Hand, Rail, WildFace, useDeal } from './ui/Cards';
import { flyTokens } from './ui/flyTokens';
import { Face, Folk } from './ui/Folk';
import { Fork, Home, SetOut, Sign } from './ui/Road';
import { Begun, Great, Supper } from './ui/Sheets';
import { DOES, Own, Pile, Plans, Tokens } from './ui/Side';
import { World } from './ui/World';
import '../furrow/furrow.css';
import '../furrow3d/furrow3d.css';
import './belltown.css';

const params = new URLSearchParams(location.search), preview = params.has('seed') || params.has('state');
const freshSeed = () => Math.floor(Math.random() * 2 ** 31);
const kept = preview ? null : load();
const start = (): Game => (preview ? checkpoint(params.get('state') ?? '', Number(params.get('seed')) || 7) : kept?.game ?? newGame(freshSeed()));

const powerNow = (game: Game) => powerOf(game.run, stepsOf(game.town));
function listen(before: Game, after: Game) {
  if (after.turned > before.turned) { sound.draw(); if (after.struck > before.struck) { if (before.shift.party) sound.horn(); else sound.toll(after.tone, 0.4); } }
  else if (after.run > before.run) sound.card(after.run, powerNow(after) > powerNow(before));
  if (after.gifts > before.gifts || after.wilds < before.wilds) sound.glad();
  if (after.beaten !== before.beaten) heard(after.beats);
  if (after.steps === before.steps) return;
  if (after.ring?.opened.length) sound.build();
  if (after.town.bell > before.town.bell || after.town.day !== before.town.day) sound.glad();
}
/** Blows are heard when they land (ui/noises.ts); this is for what is won. */
function heard(beats: Beat[]) {
  const kinds = new Set(beats.map(b => b.kind));
  if (kinds.has('won') || kinds.has('found') || kinds.has('gear') || kinds.has('level')) sound.glad();
}
const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]);
/** A shift is worked off in about the time it takes to play for the next. If that one rings early, everyone hurries to finish. */
const STEP = 1100, HASTE = 220;
/** The bell has to swing before anyone hears it, and supper takes a while. */
const HEARD = 900, SUPPER_LASTS = 4200;
/** On the road: how long a stretch of walking takes, a beat of a fight, and a look at how it ended before the town comes back. */
const WALK = 2300, BEAT = 560, LINGER = 1700, TRIUMPH = 3600, PONDER = 7000;
interface Word { text: string; id: string; long?: boolean; art?: ReactNode }
/** What the town has to say about the last step of work, the most telling first. */
function news({ ring, town, steps }: Game, was: Town): Word[] {
  const words: Omit<Word, 'id'>[] = [], person = (id: number) => <Face person={town.folk[id]} />;
  if (town.bell > was.bell && town.bell < 3) words.push({ text: 'The bell carries further' });
  if (ring?.grew) { const opens = wanted(town).filter(kind => !wanted(was).includes(kind)).length; words.push({ text: `Belltown is a ${AGES[ring.grew].name.toLowerCase()} now${opens ? '. New houses are among the plans' : ''}`, long: true, art: <PlanArt kind="tavern" /> }); }
  const came = town.folk.slice(was.folk.length).map(p => p.name);
  if (came.length) words.push({ text: `${list(came)} moved in` });
  if (ring?.say && town.bell === was.bell) words.push({ text: `${ring.say} is up` });
  const life = ring?.life ?? [], loves = life.filter(m => m.kind === 'love');
  for (const { who, love } of loves.slice(0, 2)) words.push({ text: `${town.folk[who].name} loves ${SETS[love].loves}`, art: person(who) });
  if (loves.length > 2) words.push({ text: `${loves.length - 2} more found what they love` });
  // The first master of a trade changes the deal, so say how.
  for (const trade of TRADES) if (life.some(m => m.kind === 'skill' && m.love === trade && m.n === MASTER) && !hasMaster(was, trade)) words.push({ text: `${FEATS[trade].name} cards are in the deal. ${FEATS[trade].tells}`, long: true, art: <FeatMark feat={FEATS[trade].feat} /> });
  return words.slice(0, 4).map((word, i) => ({ ...word, id: `s${steps}-${i}` }));
}
/** Who the bell of the opening has brought, and who has joined the line since. */
function arrivals(before: Game, after: Game): Word[] {
  const { town, shift, struck } = after, came = town.folk.slice(before.town.folk.length), rang = struck > before.struck, one = came[came.length - 1];
  if (!young(before.town) || town.day !== before.town.day && !came.length) return [];
  const words: Word[] = one ? [{ id: `j${town.folk.length}`, text: `${rang ? `${list(came.map(p => p.name))} came in by the road` : `${one.name} ${DOES[one.love as Trade]}`}. Every card holds ${Math.round(shift.loads.reduce((n, load) => n + load.share * load.n, 0))} now`, art: <Face person={one} /> }] : [];
  if (rang && town.calls) words.push({ id: `c${struck}`, text: town.calls >= CALLS[1] ? 'Two heard the bell. Take them in' : `Someone heard the bell. ${town.road.length > 1 ? 'Who joins you?' : 'Take them in'}`, art: <Glyph name="folk" /> });
  return words;
}
const hasMaster = (town: Town, trade: Trade) => town.folk.some(p => skillOf(p, trade) >= MASTER);

const FIRST: Word = { text: 'Hero is alone, and loads your cards with one thing each. Ring the bell: the work gets done, and somebody may hear it.', id: 'first', long: true };

export function Belltown({ settings }: { settings?: ReactNode }) {
  const [game, setGame] = useState(start), now = useRef(game), live = useCallback(() => now.current, []);
  // What there is to say waits its turn.
  const [words, setWords] = useState<Word[]>(() => (game.steps || preview ? [] : [FIRST])), say = words[0] ?? null;
  const taught = useRef<string>('');
  const act = useCallback((move: (game: Game) => Game) => {
    const before = now.current, after = move(before);
    if (after === before) return false;
    now.current = after; setGame(after);
    if (!preview) save(after);
    listen(before, after);
    const { gift } = after, more = after.steps > before.steps ? news(after, before.town) : arrivals(before, after);
    if (after.gifts > before.gifts && gift) setWords(old => [gift.kind === 'break' ? { text: 'You will break its next move', id: `g${after.gifts}`, art: <Glyph name="break" /> } : gift.kind === 'call' ? { text: 'That carried far. Two will hear the next bell', id: `g${after.gifts}`, art: <Glyph name="folk" /> } : gift.kind === 'wild' ? { text: 'A wild card', id: `g${after.gifts}`, art: <Glyph name="wild" /> } : { text: `${FINDS[gift.find].name}. ${FINDS[gift.find].tells}`, id: `g${after.gifts}`, long: true, art: FINDS[gift.find].plan ? <PlanArt kind={FINDS[gift.find].plan!} /> : <TradeArt trade={FINDS[gift.find].helps ?? 'build'} /> }, ...old.slice(1, 4)]);
    else if (more.length) setWords(old => (after.steps > before.steps ? [...old, ...more].slice(0, 5) : more));
    // The first time a deal turns strange, it says how.
    const { trick } = after.shift, key = trick && `${after.trip?.seed}${trick.kind}`;
    if (trick && key !== taught.current) { taught.current = key!; setWords(old => [{ text: `${TRICKS[trick.kind].name}. ${TRICKS[trick.kind].tells}`, id: `t${after.struck}`, long: true }, ...old.slice(0, 3)]); }
    return true;
  }, []);
  const host = useRef<HTMLElement>(null), cards = useRef<(HTMLButtonElement | null)[]>([]), seats = useRef<(HTMLElement | null)[]>([]), pile = useRef<HTMLElement | null>(null);
  const flight = useReceiptFlight(host), drag = useDrag();
  /** With keys, a foundation can be named before the card that goes there. */
  const [aim, setAim] = useState<number | null>(null);
  const [landing, setLanding] = useState<{ seat: number; was: Rank } | null>(null);
  const [menu, setMenu] = useState(false), [book, setBook] = useState(false), [sure, setSure] = useState(false), [quiet, setQuiet] = useState(isMuted);
  const { town } = game, [cheered, setCheered] = useState(town.sung > 0 && params.get('state') !== 'great'), [bow, setBow] = useState(false);
  const won = town.sung > 0 && !cheered;
  // The bell has its moment before the page turns.
  useEffect(() => { if (!won) return; const timer = window.setTimeout(() => setBow(true), 6800); return () => { clearTimeout(timer); setBow(false); }; }, [won]);
  // A save from before the opening: its player is asked once whether to see it.
  const [elder, setElder] = useState(!!kept?.old);
  // The opening ends with a look at how the work grew, once the roof has had its moment.
  const [greeted, setGreeted] = useState(town.begun > 0 && params.get('state') !== 'crew'), [five, setFive] = useState(false);
  useEffect(() => { if (!town.begun) { setGreeted(false); setFive(false); return; } if (greeted) return; const show = window.setTimeout(() => setFive(true), 2600), away = window.setTimeout(() => { setFive(false); setGreeted(true); }, 24000); return () => { clearTimeout(show); clearTimeout(away); }; }, [town.begun > 0, greeted]);
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__belltown = { live, act }; }, [live, act]);
  useEffect(() => { if (!flight.traveling) setLanding(null); }, [flight.traveling]);
  useEffect(() => { if (!say) return; const timer = window.setTimeout(() => setWords(old => old.slice(1)), (say.long ? 6000 : 2800) / Math.min(2, words.length)); return () => clearTimeout(timer); }, [say?.id, words.length > 1]);

  /* The town works through what has been rung by itself, whatever the cards are doing. */
  const working = game.queue.length > 0, still = menu || book || elder || (won && bow), idle = useRef(true), dark = useRef(0);
  useEffect(() => { if (town.night) dark.current = performance.now(); }, [town.night]);
  useEffect(() => {
    if (!working) { idle.current = true; return; }
    if (still) return;
    const { queue, town: { night } } = live(), wait = Math.max(night ? dark.current + SUPPER_LASTS - performance.now() : 0, idle.current ? HEARD : queue.length > 1 ? HASTE : STEP);
    const timer = window.setTimeout(() => { idle.current = false; act(work); }, wait);
    return () => clearTimeout(timer);
  }, [working, still, game.steps, act, live]);

  /* The party goes its own way too, a beat at a time, and the page follows them while something is happening out there. */
  const { trip, tale } = game, away = !!trip && moving(trip), forked = trip?.stage === 'fork', watch = !!trip && (away || !!game.shift.party), [onRoad, setOnRoad] = useState(watch), [told, setTold] = useState(0), [setting, setSetting] = useState(false), triumph = !trip && !!tale?.won;
  useEffect(() => {
    if (!away || menu || book) return;
    const { trip, beats } = live(), first = trip!.stage === 'walk' && trip!.room < 0, slow = beats.filter(b => b.kind === 'level' || b.kind === 'gear' || b.kind === 'loot' || b.kind === 'found').length;
    const timer = window.setTimeout(() => act(onward), first ? 500 : trip!.stage === 'walk' ? WALK + slow * 260 : beats.some(b => b.kind === 'hit' || b.kind === 'blow' || b.kind === 'art') ? BEAT : 1000);
    return () => clearTimeout(timer);
  }, [away, menu, book, game.beaten, act, live]);
  useEffect(() => { if (watch) { setOnRoad(true); return; } const timer = window.setTimeout(() => setOnRoad(false), triumph ? TRIUMPH : forked ? PONDER : LINGER); return () => clearTimeout(timer); }, [watch, triumph, forked]);
  // Whoever plays on without choosing a way is shown what they are playing for.
  useEffect(() => { if (forked && !watch && game.shift.cards) { const timer = window.setTimeout(() => setOnRoad(false), LINGER); return () => clearTimeout(timer); } }, [forked, watch, game.shift.cards > 0]);
  const go = useCallback((place: PlaceId, who: number[]) => { if (act(g => depart(g, place, who))) sound.horn(); setSetting(false); }, [act]);
  // The story waits until they are back, and is put away by itself in the end.
  const story = tale && !onRoad && told !== game.tales ? tale : null;
  useEffect(() => { if (!story) return; const n = game.tales, timer = window.setTimeout(() => setTold(n), 16000); return () => clearTimeout(timer); }, [story, game.tales]);

  const send = useCallback((column: number, seat?: number, from?: HTMLElement | null) => {
    const at = live(), open = plays(at).filter(p => p.column === column && (seat === undefined || p.seat === seat));
    if (!open.length) {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) cards.current[column]?.animate([{ translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '0' }], { duration: 160 });
      return;
    }
    // A card that fits several foundations goes where the longer run is.
    const pick = open.length > 1 ? think(at, 5, 200, column)!.seat : open[0].seat;
    setAim(null);
    setLanding({ seat: pick, was: at.seats[pick] });
    const mark = (from ?? cards.current[column])?.querySelector('.bt-token') ?? null, was = at.shift.got;
    flight.fly(cards.current[column], seats.current[pick], from);
    act(g => play(g, column, pick));
    flyTokens(host.current, mark, was, live().shift.got);
  }, [act, live, flight.fly]);
  const turn = useCallback((from?: HTMLElement | null) => {
    setLanding({ seat: 0, was: live().seats[0] });
    flight.fly(pile.current, seats.current[0], from);
    act(draw);
  }, [act, live, flight.fly]);
  const turnUp = useCallback((column: number) => { if (act(g => turnOver(g, column))) sound.draw(); }, [act]);
  /** A wild card goes where it was dropped, or on the foundation that has nowhere left to go. */
  const ease = useCallback((seat?: number) => { const at = live(), stuck = at.seats.findIndex((rank, i) => rank !== WILD && !plays(at).some(p => p.seat === i)); act(g => wild(g, seat ?? Math.max(0, stuck < 0 ? at.seats.findIndex(rank => rank !== WILD) : stuck))); }, [act, live]);
  /** Mark out a site: where it was dropped, or wherever the town thinks best. */
  const place = useCallback((kind: Kind, lot?: number) => { const at = live().town, to = kind === 'tower' ? BELL : lot ?? bestLot(at, kind); if (canBegin(at, kind, to) && act(g => build(g, kind, to))) sound.build(); }, [act, live]);

  const afresh = () => { act(() => newGame(freshSeed())); setCheered(false); setWords([FIRST]); };
  /** Take in someone the bell has brought. */
  const take = useCallback((who: number) => { if (act(g => welcome(g, who))) sound.glad(); }, [act]);

  const ghost = () => host.current?.ownerDocument.querySelector<HTMLElement>('.vg-ghost') ?? null;
  const sizeOf = (el: HTMLElement | null) => { const box = el?.getBoundingClientRect(); return { width: box?.width ?? 84, height: box?.height ?? 104 }; };
  const refs = useCallback((column: number, el: HTMLButtonElement | null) => { cards.current[column] = el; }, []);
  // A card can be handed to a foundation, or straight to the town.
  const onCard = useCallback((event: PointerEvent, column: number, rank: Rank, token: Token) => drag.begin(event, { kind: 'card', id: column, ghost: <span className="fw-card is-held"><CardFace rank={rank} token={token} /></span>, ...sizeOf(cards.current[column]) },
    (_, at) => { if (at.drop === 'seat') send(column, at.index, ghost()); else if (at.drop === 'town') send(column, undefined, ghost()); }, () => send(column)), [drag, send]);
  const onStock = (event: PointerEvent) => drag.begin(event, { kind: 'stock', id: 0, ghost: <span className="fw-card is-held is-back" />, ...sizeOf(pile.current) },
    (_, at) => { if (at.drop === 'seat' || at.drop === 'town') turn(ghost()); }, () => turn());
  const onWild = (event: PointerEvent) => drag.begin(event, { kind: 'wild', id: 0, ghost: <WildFace />, ...sizeOf(seats.current[0]) }, (_, at) => { if (at.drop === 'seat') ease(at.index); }, () => ease());
  const onPlan = (event: PointerEvent, kind: Kind) => drag.begin(event, { kind: 'plan', id: kind, ghost: <span className="bt-held"><PlanArt kind={kind === 'tower' && town.bell > 1 ? 'great' : kind} /></span>, width: 92, height: 92 },
    (_, at) => { if (at.drop === 'town' && at.index >= 0) place(kind, at.index); }, () => place(kind));

  const onComer = (event: PointerEvent, who: number) => drag.begin(event, { kind: 'comer', id: who, ghost: <span className="bt-held"><Face person={someone({ ...town }, who)} /></span>, width: 84, height: 84 }, (_, at) => { if (at.drop === 'town' || at.drop === 'seat') take(who); }, () => take(who));

  const auto = useAuto(() => think(live()), send, menu || book || elder || setting || (won && bow), () => flight.busyRef.current);
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.defaultPrevented) return;
      if (event.key === 'Escape') { setMenu(false); setBook(false); setSetting(false); setTold(live().tales); if (five) { setFive(false); setGreeted(true); } return; }
      if (menu || book || elder || setting) return;
      const letter = event.key.toLowerCase(), key = 'qwe'.indexOf(letter);
      const own = 'zxcv'.indexOf(letter);
      if (event.key >= '1' && event.key <= '7') { const column = Number(event.key) - 1; if (live().shift.holds?.[column]?.by === 'dark') turnUp(column); else send(column, aim ?? undefined); }
      else if (event.key.length === 1 && own >= 0 && own < live().seats.length) setAim(aim === own ? null : own);
      else if (event.code === 'Space' && !(event.target as Element).closest?.('button')) { event.preventDefault(); turn(); }
      else if (letter === 'r') ease();
      else if (letter === 'd' && !live().trip && canGo(live().town, volunteers(live().town))) setSetting(true);
      else if (event.key.length === 1 && key >= 0 && live().trip?.stage === 'fork' && live().trip!.ahead[key]) act(g => choose(g, key));
      else if (event.key.length === 1 && key >= 0 && !live().shift.party && live().town.offer[key]) place(live().town.offer[key]);
      else if (event.key.length === 1 && key >= 0 && live().town.calls) { const { town } = live(), who = abroad(town)[key - town.offer.length]; if (who !== undefined) take(who); }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [menu, book, elder, setting, five, send, turn, turnUp, place, take, ease, live, act, aim]);
  useEffect(() => setAim(null), [game.shift.no]);

  const planning = drag.dragging?.kind === 'plan' ? drag.dragging.id as Kind : null, over = planning && drag.over?.drop === 'town' ? drag.over.index : -1;
  const { shift, queue } = game, deal = useDeal(game), marks = stepsOf(town);
  // Whoever is still finishing the last shift joins the line when they are done.
  const line = shift.crew.filter(id => !queue.some(rung => rung.crew.includes(id)));
  const site = town.places.find(p => p.kind === 'tower');
  const landed = (seat: number) => (landing?.seat === seat && flight.traveling ? landing.was : null);
  // The party's foundations stand on both sides of the cards, two and two when there are four of them.
  const left = game.seats.length > 3 ? 2 : 1, own = (from: number, to: number) => game.seats.slice(from, to).map((_, i) => <Own key={from + i} game={game} seat={from + i} was={landed(from + i)} aimed={aim === from + i} refTo={el => { seats.current[from + i] = el; }} />);
  const road = onRoad && !planning, facing = shift.party && trip ? threat(trip) : null;
  return <main ref={host} className={`fw-app is-3d bt-app${shift.party ? ` is-party is-${game.seats.length}-up` : ''}${road ? ' is-road' : town.night ? ' is-dream' : ''}${planning ? ' is-planning' : ''}${over >= 0 ? ' is-over' : ''}`}>
    <World trip={trip} beats={game.beats} beaten={game.beaten} away={road} horn={!!shift.party} town={town} ring={game.ring} rings={game.steps} line={line} cards={shift.cards} got={shift.got} to={shift.party ? shift.crew[shift.to ?? 0] ?? shift.crew[0] : undefined} power={powerOf(game.run, marks)} struck={game.struck} tone={game.tone} crew={game.queue[game.queue.length - 1]?.crew ?? []} planning={planning} over={over} />
    <header className="fw-top">
      <div className="fw-day"><Icon name={town.night || town.minute >= 1140 ? 'night' : 'sun'} /><b>Day {town.day}</b><span>{town.night ? 'Night' : clock(town.minute)}</span></div>
      <ul className="fw-purse"><li><button type="button" className="bt-open" title="Who lives here" aria-label={`Who lives here. ${town.folk.length} people, ${beds(town)} beds`} onClick={() => setBook(true)}><Glyph name="folk" /><b key={town.folk.length}>{town.folk.length}</b><small>/{beds(town)}</small></button></li>
        {GOODS.map(good => <li key={good} title={`${GOOD_NAMES[good]}. The store holds ${holds(town)}`} className={town.store[good] >= holds(town) ? 'is-full' : ''}><GoodArt good={good} /><Count n={town.store[good]} /></li>)}</ul>
      <div className="fw-tools">
        <button type="button" data-auto-solve className="fw-tool is-wide" title="Tap to play one card, hold to keep playing. Ctrl does the same." onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); auto.press('button'); }}
          onPointerUp={() => auto.release('button')} onPointerCancel={() => auto.release('button')} onContextMenu={event => event.preventDefault()}><Icon name="play" />Auto</button>
        <button type="button" className="fw-tool" aria-label={quiet ? 'Sound on' : 'Sound off'} title={quiet ? 'Sound on' : 'Sound off'} onClick={() => { setMuted(!quiet); setQuiet(!quiet); }}><Icon name={quiet ? 'mute' : 'sound'} /></button>
        <button type="button" className="fw-tool" aria-label="Menu" title="Menu" aria-expanded={menu} onClick={() => { setMenu(!menu); setSure(false); }}><Icon name="menu" /></button>
      </div>
    </header>
    {say && !planning && <p key={say.id} className={`fw-say${say.long ? ' is-long' : ''}`} role="status">{say.art}{say.text}</p>}
    {town.night && !won && !road && !story && !five && <Supper town={town} />}
    {five && !road && !story && <Begun town={town} onClose={() => { setFive(false); setGreeted(true); }} />}
    {story && <Home tale={story} town={town} onClose={() => setTold(game.tales)} />}
    <footer className="fw-tray">
      <Rail run={game.run} eased={game.eased} steps={marks} party={shift.party} calls={young(town) ? town.road.length > town.calls + 1 : undefined} />
      {trip && forked ? <Fork trip={trip} onWay={way => act(g => choose(g, way))} onHome={() => act(turnBack)} /> : <Sign town={town} trip={trip} onOpen={() => setSetting(true)} onHome={() => act(turnBack)} />}
      <Hand wilds={game.wilds} onDown={onWild} onKey={() => ease()} />
      <div className="fw-left">
        <Tokens shift={shift} left={queue.length ? queue[0].steps / queue[0].whole : 0} needs={facing ? { sword: facing.hp, shield: facing.hurt } : undefined} />
        <Pile shift={shift} struck={game.struck} refTo={el => { pile.current = el; }} onDown={onStock} onKey={() => turn()} />
        {shift.party ? own(0, left) : <Seat game={game} seat={0} was={landed(0)} refTo={el => { seats.current[0] = el; }} />}
      </div>
      <Columns table={game.table} deal={deal} refs={refs} onDown={onCard} onKey={send} onTurn={turnUp} />
      <div className="fw-right">
        {shift.party ? own(left, game.seats.length) : <><Seat game={game} seat={1} was={landed(1)} bare={town.road.includes(1)} refTo={el => { seats.current[1] = el; }} />
        <Plans town={town} onDown={onPlan} onKey={place} onComer={onComer} onTake={take} /></>}
      </div>
    </footer>
    {book && <Folk town={town} onClose={() => setBook(false)} />}
    {setting && <SetOut town={town} onGo={go} onClose={() => setSetting(false)} />}
    {won && bow && <Great town={town} onClose={() => setCheered(true)} />}
    {elder && <div className="fw-veil is-menu"><section className="fw-sheet bt-elder" role="dialog" aria-modal="true" aria-label="A new beginning">
      <span className="bt-lone"><Face person={town.folk[0]} /></span><h2>Belltown has a new beginning</h2>
      <p>It starts with only Hero, and people join as the bell rings.</p>
      <button type="button" className="fw-button is-main" onClick={() => { afresh(); setElder(false); }}>Start with only Hero</button>
      <button type="button" className="fw-button" onClick={() => { save(live()); setElder(false); }}>Keep my town, day {town.day}</button>
    </section></div>}
    {menu && <div className="fw-veil is-menu" onPointerDown={event => { if (event.target === event.currentTarget) setMenu(false); }}><section className="fw-sheet" role="dialog" aria-modal="true" aria-label="Menu">
      <button type="button" className="fw-close" aria-label="Close" onClick={() => setMenu(false)}><Icon name="close" /></button>
      <h2>Belltown</h2>
      <ul className="fw-sums"><li><b>{town.total.cards}</b> cards</li><li><b>{town.total.best}</b> best streak</li>{site && <li>{planOf(town, 'tower').name} <b>{Math.floor(site.work / site.need.work * 100)}%</b></li>}</ul>
      {sure ? <><p>Start over from day 1?</p><button type="button" className="fw-button is-main" onClick={() => { afresh(); setMenu(false); }}>Start over</button></>
        : <button type="button" className="fw-button" onClick={() => setSure(true)}>New game</button>}
      {settings}
    </section></div>}
  </main>;
}
