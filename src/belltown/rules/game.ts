// The golf table and the town, tied together. The villagers next in line load the cards with tokens of their trade; a shift is so many
// stock cards long; when it is rung, that line works off every token collected while the next one is being played for.
import { WILD, dealTable, front, legalPlays, noise, step, stockRank, take as lift, type Play, type Rank, type Table } from '../../hollow/rules/table';
import { CALLS, FEATS, FINDS, FULLEST, GRAIN, HAND, RIPENS, SPAN, STEPS, TIMES, powerOf, stepsFor, type Feat, type Find, type Kind, type Trade } from './data';
import { canGo, comeHome, leaning, march, moving, partyLoads, partyPulls, reachable, setOut, sound, take, trickOf, type Beat, type Dealt, type Tale, type Trip } from './trip';
import { after, lay, lifts, light, turned, type Deal } from './tricks';
import { ARM_FEATS, CARDS, RIGHT, ROLES, type Arm, type PlaceId } from './wilds';
import { headStart, keptBy, stepsOf } from './folk';
import { assign, begin, copy, crewOf, join, labour, loadsOf, newTown, none, offerAgain, pullsOf, young, type Load, type Mark, type Ring, type Rung, type Tally, type Town } from './town';

/** The shift being played for. */
export interface Shift extends Deal { no: number; crew: number[]; loads: Load[]; /** Stock cards still to turn. */ pulls: number; whole: number; got: Tally; cards: number; best: number;
  /** The trade of the card before this one. */ after?: Mark; /** A streak of the opening has been heard down the road. */ heard?: boolean; /** The party is in line, not the town, and these are the moves its streaks can break. */ party?: boolean; breaks?: number;
  /** On the road everyone has a foundation of their own: what counts for more on each, what each has been dealt, and who had the last card. */ hands?: (Arm | null)[]; dealt?: Dealt[]; to?: number; /** Cards that can still be played before the horn. */ left?: number }
export interface Token { trade: Mark; n: number; feat?: Feat }
/** What a streak has just turned up. */
export type Gift = { kind: 'wild' } | { kind: 'break' } | { kind: 'call' } | { kind: 'find'; find: Find };
export interface Game { version: 7; seed: number; town: Town; table: Table; seats: Rank[]; run: number; turned: number; shift: Shift;
  /** Rung, and being worked off. */
  queue: Rung[];
  wilds: number; /** This streak has had a wild card laid in it. */ eased: boolean; gift: Gift | null; gifts: number;
  /** How many times the bell has rung, and how strong the last one was. */
  struck: number; tone: number;
  /** The party that is out, what the last beat did there, and the story of the last one to come home. */
  trip: Trip | null; beats: Beat[]; beaten: number; tale: Tale | null; tales: number;
  /** The number of the town's shift that is in line, or next in line while the party is. */
  no: number;
  /** What the last step of work did, and how many there have been. */
  ring: Ring | null; steps: number;
}

export const plays = (game: Pick<Game, 'table' | 'seats' | 'shift'>): Play[] => (game.shift.left === 0 ? [] : legalPlays(game.table, game.seats));
/** A fresh foundation card always has somewhere to go, so a draw never lands dead. */
function alive(game: Game): Game {
  if (plays(game).length) return game;
  const loose = game.table.bound.flatMap((held, i) => (held ? [] : [i])), column = loose[Math.floor(noise(game.seed, game.turned) * loose.length)], seats = game.seats.slice();
  seats[seats.length - 1] = step(front(game.table, column)!.rank, noise(game.seed, game.turned + 7) < 0.5 ? 1 : -1);
  return { ...game, seats };
}
export function lineUp(town: Town, no: number): Shift {
  const crew = crewOf(town, no), pulls = pullsOf(town, no);
  return { no, crew, loads: loadsOf(town, crew), pulls, whole: pulls, got: none(), cards: 0, best: 0 };
}
/** The town has changed in the middle of a shift, so whoever is in line now loads the cards. What has been collected stays. */
function lineAgain(game: Game): Game {
  const { shift, town } = game, now = lineUp(town, shift.no), more = Math.max(0, now.whole - shift.whole);
  return { ...game, shift: { ...shift, crew: now.crew, loads: now.loads, pulls: shift.pulls + more, whole: shift.whole + more } };
}
/** The party lines up for a round of its own, with whatever the roots have hold of held fast. */
function partyUp(town: Town, trip: Trip): Shift {
  const pulls = partyPulls(town), crew = trip.party.filter(f => !f.down).map(f => f.id), hands = crew.map((id): Arm | null => ROLES[town.folk[id].calling].arm);
  // Someone left on their feet alone still has a second foundation, though nobody stands behind it.
  while (hands.length < 2) hands.push(null);
  return { no: 5000 + town.trips * 100 + trip.rounds, crew, loads: partyLoads(town, trip), pulls, whole: pulls, got: none(), cards: 0, best: 0, party: true, breaks: 0, left: CARDS, hands, dealt: hands.map(() => ({ fuel: 0, cuts: 0 })), trick: trickOf(trip) };
}
/** How many foundations a shift is played on: two in town, and one for everyone who is still standing on the road. */
const seatsOf = (shift: Shift) => shift.hands?.length ?? 2;
/** What a trade's master cards do, in town or out of it. */
export const featOf = (trade: Mark) => (trade in ARM_FEATS ? ARM_FEATS[trade as Arm] : FEATS[trade as Trade]);
/** What a card carries this shift. Some hold a little more than others. */
export function tokenOf({ seed, shift }: Pick<Game, 'seed' | 'shift'>, id: number): Token {
  const deal = seed ^ (shift.no + 1) * 7919, last = shift.loads[shift.loads.length - 1];
  let at = noise(deal, id * 2);
  const { trade, n, feats = 0 } = shift.loads.find(load => (at -= load.share) < 0) ?? last;
  return { trade, n: Math.max(1, Math.round(n * (0.7 + noise(deal, id * 2 + 1) * 0.6))), feat: noise(deal ^ 0x1f7, id) < feats ? featOf(trade).feat : undefined };
}
/** What a card would bring if it were played now, before the streak multiplies it. */
export function worthOf(game: Pick<Game, 'seed' | 'shift' | 'run' | 'table'>, id: number): number {
  const { n, trade, feat } = tokenOf(game, id), { shift, run } = game, more = lifts(shift, game.table, id, shift.after === trade);
  const by = feat === 'crop' ? Math.min(FULLEST, 1 + RIPENS * shift.cards) : feat === 'keystone' ? Math.min(FULLEST, (run + 1) / SPAN) : feat === 'joint' && shift.after === trade ? 2 : 1;
  return more ? Math.max(1, Math.round(Math.max(1, Math.round(n * by)) * more)) : 0;
}
/** Whether a card would be in the right hands on this foundation. */
export const suited = ({ hands }: Pick<Shift, 'hands'>, seat: number, trade: Mark) => hands?.[seat] === trade;
export function newGame(seed: number, town: Town = newTown(seed)): Game {
  // Someone is at work already, so there is something to see from the first card.
  const all: Tally = { ...none(), ...(young(town) ? { wood: 12 } : { food: 36, wood: 60, build: 32 }) }, at: Rung = { no: -1, crew: crewOf(town, 1), all, left: { ...all }, steps: STEPS, whole: STEPS, cards: 0, best: 0 };
  return alive({ version: 7, trip: null, beats: [], beaten: 0, tale: null, tales: 0, no: 0, seed, town, table: dealTable(seed, GRAIN), seats: [stockRank(seed, 0), stockRank(seed, 1)], run: 0, turned: 2, shift: lineUp(town, 0), queue: [at], wilds: 0, eased: false, gift: null, gifts: 0, struck: 0, tone: 1, ring: null, steps: 0 });
}

export function play(game: Game, column: number, seat: number): Game {
  if (!plays(game).some(p => p.column === column && p.seat === seat)) return game;
  const lifted = lift(game.table, column), { card } = lifted, run = game.run + 1, { shift } = game, { trade, feat } = tokenOf(game, card.id), n = Math.round(worthOf(game, card.id) * (suited(shift, seat, trade) ? RIGHT : 1)) * TIMES[powerOf(run, stepsOf(game.town))];
  const { table, shift: under } = after(lifted.table, shift, game.seed ^ shift.no, column, card, run, shift.after === trade);
  // A trunk comes down on the next column, or the one before if there is none.
  const fallen = feat === 'trunk' ? (front(table, column + 1) ?? front(table, column - 1))?.id : undefined;
  const next: Game = { ...game, table, seats: game.seats.map((rank, i) => (i === seat ? card.rank : rank)), run,
    shift: { ...under, got: { ...shift.got, [trade]: shift.got[trade] + n }, cards: shift.cards + 1, best: Math.max(shift.best, run), after: trade, felled: fallen === undefined ? under.felled : [...(under.felled ?? []), fallen],
      ...(shift.dealt && { to: seat, left: shift.left! - 1, dealt: shift.dealt.map((one, i) => (i === seat ? { fuel: one.fuel + (trade === 'flame' ? n : 0), cuts: one.cuts + (trade === 'sword' ? n : 0) } : one)) }) } };
  return reward(next);
}
/** Turn over a card that lies face down. */
export function turnOver(game: Game, column: number): Game { const lit = light(game.table, game.shift, column); return lit ? { ...game, ...lit } : game; }
/** How many the next bell of the opening will bring. */
export const called = ({ shift }: Pick<Game, 'shift'>) => CALLS[+!!shift.heard];
/** What is still to be found, the most useful first. */
export const unfound = (town: Town) => (Object.keys(FINDS) as Find[]).filter(id => !town.found.includes(id) && (id !== 'smithy' || town.trips > 0));
function reward(game: Game): Game {
  const { run, town } = game, open = unfound(town), [, wildAt, findAt] = stepsOf(town);
  // While the town is still waiting for its first few, a good streak is heard further down the road.
  if (young(town)) return run === wildAt && called(game) === 1 && town.road.length > town.calls + 1 ? { ...game, shift: { ...game.shift, heard: true }, gift: { kind: 'call' }, gifts: game.gifts + 1 } : game;
  if (game.shift.party) {
    // Out there a streak's second step breaks a foe's next move, and its third brings the wild card.
    if (run === wildAt) return { ...game, shift: { ...game.shift, breaks: (game.shift.breaks ?? 0) + 1 }, gift: { kind: 'break' }, gifts: game.gifts + 1 };
    return run === findAt && !game.eased && game.wilds < HAND ? { ...game, wilds: game.wilds + 1, gift: { kind: 'wild' }, gifts: game.gifts + 1 } : game;
  }
  if (run === findAt && open.length) {
    // One of the next three, so no two towns grow quite alike.
    const find = open[Math.floor(noise(game.seed, game.turned * 31 + run) * Math.min(3, open.length))], next = copy(town);
    next.found.push(find);
    if (FINDS[find].plan) offerAgain(next, FINDS[find].plan!);
    return { ...game, town: next, gift: { kind: 'find', find }, gifts: game.gifts + 1 };
  }
  if (run === wildAt && !game.eased && game.wilds < HAND) return { ...game, wilds: game.wilds + 1, gift: { kind: 'wild' }, gifts: game.gifts + 1 };
  return game;
}
/** Lay a wild card on a foundation: the next card can be any at all, and the streak goes on. */
export function wild(game: Game, seat: number): Game {
  if (!game.wilds || game.shift.left === 0 || game.seats[seat] === undefined || game.seats[seat] === WILD) return game;
  return { ...game, wilds: game.wilds - 1, eased: true, seats: game.seats.map((rank, i) => (i === seat ? WILD : rank)) };
}
const turnUp = (game: Game): Game => { const n = seatsOf(game.shift); return alive({ ...game, seats: Array.from({ length: n }, (_, i) => stockRank(game.seed, game.turned + i)), run: headStart(game.town), eased: false, turned: game.turned + n }); };
/** Whoever steps up finds the deal as the season or the road has left it. */
const lineIn = (game: Game, shift: Shift): Game => turnUp({ ...game, ...lay(game.table, shift, game.seed ^ (shift.no + 3) * 911) });
/** Turn up the stock. When it has run out, the bell rings instead. */
export function draw(game: Game): Game {
  const { shift } = game;
  return shift.pulls && shift.left !== 0 ? turnUp({ ...game, ...turned(game.table, { ...shift, pulls: shift.pulls - 1 }, game.seed ^ game.turned * 517) }) : ringOut(game);
}
/** The next shift steps up: the party's, if it is out there facing something and the town has just had its turn. */
function stepUp(game: Game, party: boolean): Game {
  const { trip, town } = game;
  return lineIn(game, party && trip?.stage === 'face' ? partyUp(town, trip) : lineUp(town, game.no));
}
/** The shift is over: its line goes to work on what was collected, and the next one steps up and loads the cards. */
export function ringOut(game: Game): Game {
  const { no, crew, got, cards, best, party, breaks = 0, dealt = [] } = game.shift, now = { ...game, struck: game.struck + 1, tone: powerOf(best, stepsOf(game.town)) };
  // What was laid where nobody stood goes to whoever is left.
  if (party) return stepUp({ ...now, trip: game.trip && sound(game.trip, game.town, got, breaks, Object.fromEntries(crew.map((id, i) => [id, crew.length > 1 ? dealt[i] : dealt.reduce((a, b) => ({ fuel: a.fuel + b.fuel, cuts: a.cuts + b.cuts }))]))) }, false);
  if (!now.town.begun) now.town = opening(now);
  const steps = stepsFor(cards), rung: Rung = { no, crew, all: got, left: { ...got }, steps, whole: steps, cards, best };
  // Whatever is still going on out there comes to a head before the party can line up again.
  return stepUp(arrive({ ...now, no: no + 1, queue: [...game.queue, rung] }), true);
}

/* ---------- The opening ---------- */
/** The bell of the opening: whoever it called before and nobody came to meet walks in, and the next of them hear it. */
function opening({ town: old, shift }: Game): Town {
  const town = copy(old);
  while (town.calls) join(town, town.road[0]);
  town.calls = Math.min(town.road.length, called({ shift }));
  town.paces.push({ hands: shift.crew.length, got: Object.values(shift.got).reduce((a, b) => a + b, 0) });
  return town;
}
/** Take in one of those the bell has brought. They join the line at once, and every card holds more for it. */
export function welcome(game: Game, who: number): Game {
  if (!game.town.calls || !game.town.road.includes(who)) return game;
  const town = copy(game.town);
  join(town, who);
  return lineAgain({ ...game, town });
}

/* ---------- The road ---------- */
/** A party sets out while the town plays on. Its first shift comes after this one. */
export function depart(game: Game, place: PlaceId, who: number[]): Game {
  if (game.trip || !reachable(game.town, place) || !canGo(game.town, who)) return game;
  const town = copy(game.town);
  for (const id of who) town.folk[id].away = true;
  assign(town);
  return { ...game, town, trip: setOut(town, place, who, game.seed ^ (town.trips + 1) * 6151), beats: [], tale: null };
}
const homeAgain = (game: Game): Game => { const { town, tale } = comeHome(game.trip!, game.town); assign(town); return { ...game, town, trip: null, tale, tales: game.tales + 1 }; };
/** The next beat out there. */
export function onward(game: Game): Game {
  if (!game.trip || !moving(game.trip)) return game;
  const { trip, town, beats } = march(game.trip, game.town), blest = beats.some(b => b.kind === 'bless'), next = { ...game, trip, town, beats, beaten: game.beaten + 1, wilds: blest ? Math.min(HAND, game.wilds + 1) : game.wilds };
  return trip.stage === 'won' || trip.stage === 'fell' ? homeAgain(next) : next;
}
/** Which way at a fork. If nobody says so by the end of the town's shift, they decide for themselves. */
export function choose(game: Game, way: number): Game { const trip = game.trip && take(game.trip, way); return trip === game.trip ? game : { ...game, trip }; }
const arrive = (game: Game): Game => { let next = game; while (next.trip && (moving(next.trip) || next.trip.stage === 'fork')) next = next.trip.stage === 'fork' ? choose(next, leaning(next.trip)) : onward(next); return next; };
/** Enough for one day: they come home with all they carry. */
export function turnBack(game: Game): Game {
  if (!game.trip || game.trip.stage === 'fight') return game;
  const next = homeAgain(game);
  return game.shift.party ? stepUp(next, false) : next;
}
/** The next step of whatever has been rung. */
export function work(game: Game): Game {
  const [first, ...rest] = game.queue;
  if (!first) return game;
  const { town, rung, ring } = labour(game.town, first);
  // The guild hall sends word at dawn: a wild card or two to begin the day with.
  const wilds = game.town.night ? Math.max(game.wilds, Math.min(HAND, game.wilds + Math.ceil(keptBy(town, 'guild') / 2))) : game.wilds;
  return { ...game, town, ring, wilds, queue: rung.steps ? [rung, ...rest] : rest, steps: game.steps + 1 };
}
/** Everything that has been rung, done at once. */
export const settle = (game: Game): Game => { let next = game; while (next.queue.length) next = work(next); return next; };
export function build(game: Game, kind: Kind, lot: number): Game {
  const town = begin(game.town, kind, lot);
  // In the opening, the few there are turn to it at once.
  return town === game.town ? game : young(town) ? lineAgain({ ...game, town }) : { ...game, town };
}
