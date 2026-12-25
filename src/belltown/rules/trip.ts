// A trip out of town: three villagers, a row of rooms, and the same cards. Pure: no React, no drawing.
import { noise } from '../../hollow/rules/table';
import { FULL, GOODS, type Good } from './data';
import type { Person, Town } from './town';
import { ARMS, CHARMS, DRAW_BEATS, FILLS, FOES, FOE_HP, FOE_HURT, FOE_XP, GETS_UP, HEART_FILL, KEPT, LEARNS, LEG, METALS, PER_ARM, PER_COAT, PER_LEVEL, REELING, REEL_BEATS, ROLES, SPRING, STAR_LEVELS, STROLL, TASK, WILDS, xpFor, type Art, type Charm, type FoeKind, type Move, type PlaceId, type RoomKind } from './wilds';

const DEEDS = [0, 1, 1, 2, 3] as const;
export interface Gear { arm: number; coat: number; charm: Charm | '' }
export interface Fighter { id: number; hp: number; max: number; guard: number; /** Receipts toward the art. */ filled: number; down: boolean }
export interface Foe { kind: FoeKind; hp: number; max: number; footing: number; whole: number; beat: number; wait: number; /** Beats until it is up again. */ reeling: number }
export type Stage = 'walk' | 'fight' | 'task' | 'won' | 'fell';
export interface Trip {
  place: PlaceId; stars: number; seed: number; rolls: number;
  room: number; stage: Stage;
  /** Cards still to go on the way, or on the chest or spring. */
  left: number;
  party: Fighter[]; foes: Foe[];
  haul: Record<Good, number>;
  /** People found out here who will come home with the party. */
  found: number;
  gear: Prize[];
  cards: number;
}
export interface Prize { who: number; slot: 'arm' | 'coat' | 'charm'; tier: number; charm: Charm | '' }
/** What one card or one draw did out there, in order, for the view to play. foe and who are places in the row. */
export type Beat =
  | { kind: 'hit'; who: number; foe: number; n: number; reel?: boolean; fell?: boolean }
  | { kind: 'mend' | 'guard' | 'fill'; who: number; to: number; n: number }
  | { kind: 'art'; who: number; rank: number; foe: number }
  | { kind: 'blow'; foe: number; verb: Move['verb']; to: number; n: number; soaked: number; fell?: boolean }
  | { kind: 'up'; foe: number }
  | { kind: 'find'; who: number; good: Good; n: number }
  | { kind: 'arrive'; room: RoomKind } | { kind: 'clear'; room: RoomKind } | { kind: 'level'; who: number; level: number; art: string }
  | { kind: 'gear'; prize: Prize } | { kind: 'found' } | { kind: 'won' } | { kind: 'fell' };

export const levelOf = (trip: Pick<Trip, 'place' | 'stars'>) => WILDS[trip.place].level + trip.stars * STAR_LEVELS;
export const roomOf = (trip: Trip): RoomKind => WILDS[trip.place].rooms[trip.room];

/* ---------- People ---------- */
const grown = (person: Person) => 1 + PER_LEVEL * (person.level - 1);
/** How hard someone's work lands out here: level and what they carry. */
export const might = (person: Person) => grown(person) * (1 + PER_ARM * person.gear.arm);
export const healthOf = (person: Person) => Math.round(ROLES[person.calling].hp * grown(person) * (1 + PER_COAT * person.gear.coat) * (person.gear.charm === 'heartstone' ? 1.25 : 1));
export const blockOf = (person: Person) => grown(person) * (1 + PER_COAT * person.gear.coat);
/** How many steps of the ladder they know. */
export const knows = (person: Person) => LEARNS.filter(level => person.level >= level).length;
/** The step a filling art has reached: 0 for none yet. */
export const ready = (person: Person, filled: number) => FILLS.filter((need, i) => i < knows(person) && filled >= need).length;
export const artOf = (person: Person, rank: number): Art => ROLES[person.calling].arts[Math.max(0, rank - 1)];
/** One number for how far along someone is, to set beside a place's level. */
export const rating = (person: Person) => person.level + (person.gear.arm + person.gear.coat) * 0.5 + (person.gear.charm ? 0.5 : 0);
export const gearName = ({ slot, tier, charm }: Prize, person: Person) => (slot === 'charm' ? CHARMS[charm as Charm].name : `${METALS[Math.min(6, tier)]} ${slot === 'arm' ? ARMS[person.calling] : 'coat'}${tier > 6 ? ` +${tier - 6}` : ''}`);

/* ---------- Setting out ---------- */
const roll = (trip: Trip) => noise(trip.seed ^ 0x77a1, trip.rolls++);
export function setOut(town: Town, place: PlaceId, who: number[], stars: number, seed: number): Trip {
  const party = who.map((id): Fighter => { const max = healthOf(town.folk[id]); return { id, hp: max, max, guard: 0, filled: 0, down: false }; });
  return { place, stars, seed, rolls: 0, room: -1, stage: 'walk', left: LEG, party, foes: [], haul: { food: 0, wood: 0, stone: 0 }, found: 0, gear: [], cards: 0 };
}
function meet(trip: Trip, room: RoomKind): Foe[] {
  const { foes, boss } = WILDS[trip.place], level = levelOf(trip), hard = 1 + FOE_HP * (level - 1);
  const one = (kind: FoeKind, size = 1): Foe => { const def = FOES[kind], hp = Math.round(def.hp * size * hard); return { kind, hp, max: hp, footing: def.footing, whole: def.footing, beat: 0, wait: def.moves[0].in + 1, reeling: 0 }; };
  const any = () => foes[Math.floor(roll(trip) * foes.length)];
  if (room === 'boss') return [one(boss)];
  if (room === 'brute') return [one(foes[0], 1.7), one(any(), 0.8)];
  // The first fight of a trip is always the place's own common sort.
  const pair = [one(trip.room ? any() : foes[0]), one(any())];
  if (room === 'lost') pair.length = 2; else if (trip.room > 1 && roll(trip) < 0.5) pair.push(one(foes[1], 0.6));
  // They do not all land at once.
  pair.forEach((foe, i) => { foe.wait += i * 2; });
  return pair;
}
export const moveOf = (foe: Foe): Move => { const { moves } = FOES[foe.kind]; return moves[foe.beat % moves.length]; };
/** What the next blow will do before anyone's guard. */
export const blowOf = (trip: Trip, foe: Foe) => { const { verb, n } = moveOf(foe); return verb === 'strike' || verb === 'slam' ? Math.round(n * (1 + FOE_HURT * (levelOf(trip) - 1))) : n; };
export const standingFoes = (trip: Trip) => trip.foes.flatMap((foe, i) => (foe.hp > 0 ? [i] : []));

/* ---------- One card, one draw ---------- */
export interface Out { trip: Trip; town: Town; beats: Beat[]; /** Columns the roots take hold of. */ bind: number }
interface Now extends Out { by(id: number): Person }
const open = (trip: Trip, town: Town): Now => {
  const folk = town.folk.map(p => ({ ...p, gear: { ...p.gear } })), next = { ...town, folk, store: { ...town.store } };
  return { trip: { ...trip, party: trip.party.map(f => ({ ...f })), foes: trip.foes.map(f => ({ ...f })), haul: { ...trip.haul }, gear: [...trip.gear] }, town: next, beats: [], bind: 0, by: id => folk[id] };
};
const close = ({ trip, town, beats, bind }: Now): Out => ({ trip, town, beats, bind });

/** seat 0 is the sword: they fight. seat 1 is the heart: they mend and guard. Every art fills either way. */
export function advance(trip: Trip, town: Town, power: number, seat: number): Out {
  const now = open(trip, town), deeds = DEEDS[power];
  now.trip.cards++;
  if (now.trip.stage === 'walk') stroll(now, deeds);
  else if (now.trip.stage === 'task') task(now, deeds);
  else if (now.trip.stage === 'fight') { fight(now, deeds, seat); if (now.trip.stage === 'fight') pass(now, 1); }
  return close(now);
}
export function lull(trip: Trip, town: Town): Out {
  const now = open(trip, town);
  if (now.trip.stage === 'fight') pass(now, DRAW_BEATS);
  return close(now);
}

function stroll(now: Now, deeds: number) {
  const { trip, beats } = now, { finds } = WILDS[trip.place];
  trip.party.forEach((f, i) => {
    const n = Math.min(f.max - f.hp, Math.round(f.max * STROLL * deeds));
    if (n > 0) { f.hp += n; beats.push({ kind: 'mend', who: i, to: i, n }); }
    const good = (trip.cards + i) % 3 ? finds : GOODS[Math.floor(roll(trip) * 3)];
    trip.haul[good] += deeds; beats.push({ kind: 'find', who: i, good, n: deeds });
  });
  if (--trip.left > 0) return;
  trip.room++;
  const room = roomOf(trip);
  beats.push({ kind: 'arrive', room });
  if (room === 'chest' || room === 'spring') { trip.stage = 'task'; trip.left = TASK; return; }
  trip.stage = 'fight'; trip.foes = meet(trip, room);
  for (const f of trip.party) { const { charm } = now.by(f.id).gear; f.guard = charm === 'acorn' ? Math.round(5 * blockOf(now.by(f.id))) : 0; f.filled = charm === 'glowcap' ? Math.max(f.filled, 2) : f.filled; }
}
function task(now: Now, deeds: number) {
  const { trip, beats } = now;
  if (roomOf(trip) === 'spring') trip.party.forEach((f, i) => { const n = Math.min(f.max - f.hp, Math.round(f.max * SPRING * deeds)); if (n > 0) { f.hp += n; beats.push({ kind: 'mend', who: i, to: i, n }); } });
  trip.left -= deeds;
  if (trip.left <= 0) clear(now);
}

function fight(now: Now, deeds: number, seat: number) {
  const { trip, beats } = now;
  const up = () => trip.party.flatMap((f, i) => (f.down ? [] : [i]));
  // An art that is as full as its owner can make it goes off by itself.
  for (const i of up()) { const f = trip.party[i], person = now.by(f.id), best = knows(person); if (f.filled >= FILLS[best - 1] && worthIt(now, i, best)) use(now, i, best, front(trip)); }
  for (let turn = 0; turn < deeds; turn++) for (const i of up()) {
    if (!standingFoes(trip).length) break;
    const f = trip.party[i], person = now.by(f.id), role = ROLES[person.calling], k = might(person);
    if (person.gear.charm === 'pearl' && !turn) mend(now, i, i, 1 + Math.floor(person.level / 4));
    if (seat === 0) hurt(now, i, front(trip), role.hit * k, role.shake);
    else if (role.mend) mend(now, i, worst(trip), role.mend * k);
    else if (role.block > 1) up().forEach(j => guard(now, i, j, role.block * blockOf(person)));
    else { guard(now, i, i, Math.max(1, role.block) * blockOf(person)); }
  }
  for (const i of up()) { const f = trip.party[i], person = now.by(f.id); f.filled = Math.min(FILLS[knows(person) - 1], f.filled + (seat === 1 && !ROLES[person.calling].mend && !(ROLES[person.calling].block > 1) ? HEART_FILL : 1)); }
  if (!standingFoes(trip).length) clear(now);
}
/** Nobody wastes a balm on the well, or braces against nothing. */
function worthIt({ trip, by }: Now, i: number, rank: number) {
  const art = artOf(by(trip.party[i].id), rank);
  if (art.mend) return trip.party.some(f => f.down && !!art.wake) || trip.party.some(f => !f.down && f.hp < f.max * 0.62);
  if (art.block) return standingFoes(trip).some(n => trip.foes[n].wait <= 3 && !trip.foes[n].reeling);
  return true;
}
const front = (trip: Trip) => standingFoes(trip)[0] ?? 0;
const worst = (trip: Trip) => trip.party.reduce((best, f, i) => (!f.down && (trip.party[best].down || f.hp / f.max < trip.party[best].hp / trip.party[best].max) ? i : best), 0);
function mend(now: Now, who: number, to: number, amount: number) { const f = now.trip.party[to], n = Math.min(f.max - f.hp, Math.max(1, Math.round(amount))); if (f.down) return; f.hp += n; now.beats.push({ kind: 'mend', who, to, n }); }
function guard(now: Now, who: number, to: number, amount: number) { const f = now.trip.party[to], n = Math.max(0, Math.min(Math.round(f.max * 0.5) - f.guard, Math.max(1, Math.round(amount)))); f.guard += n; now.beats.push({ kind: 'guard', who, to, n }); }
function hurt(now: Now, who: number, at: number, amount: number, shake: number) {
  const foe = now.trip.foes[at];
  if (!foe || foe.hp <= 0) return;
  const n = Math.max(1, Math.round(amount * (foe.reeling ? REELING : 1)));
  foe.hp = Math.max(0, foe.hp - n);
  let reel = false;
  if (!foe.reeling && foe.hp > 0) { foe.footing -= shake; if (foe.footing <= 0) { reel = true; foe.reeling = REEL_BEATS; foe.footing = foe.whole; } }
  now.beats.push({ kind: 'hit', who, foe: at, n, reel, fell: foe.hp === 0 });
}
function use(now: Now, who: number, rank: number, at: number) {
  const { trip, beats } = now, f = trip.party[who], person = now.by(f.id), art = artOf(person, rank), k = might(person) * (person.gear.charm === 'ember' ? 1.34 : 1), all = !!art.all;
  f.filled = 0;
  beats.push({ kind: 'art', who, rank, foe: at });
  if (art.wake) trip.party.forEach(g => { if (g.down) { g.down = false; g.hp = 1; } });
  if (art.mend) trip.party.forEach((g, i) => { if (all || i === worst(trip)) mend(now, who, i, art.mend! * k); });
  if (art.block) trip.party.forEach((g, i) => { if (!g.down) guard(now, who, i, art.block! * blockOf(person)); });
  if (art.hurt) (all ? standingFoes(trip) : [at]).forEach(n => hurt(now, who, n, art.hurt! * k, art.shake ?? 1));
}
/** Let someone use their art now, on this foe if it wants one. It costs no card. */
export function cast(trip: Trip, town: Town, who: number, at?: number): Out | null {
  const f = trip.party[who], person = f && town.folk[f.id];
  if (!f || f.down || trip.stage !== 'fight') return null;
  const rank = ready(person, f.filled);
  if (!rank) return null;
  const now = open(trip, town);
  use(now, who, rank, at !== undefined && trip.foes[at]?.hp > 0 ? at : front(trip));
  if (!standingFoes(now.trip).length) clear(now);
  return close(now);
}

/** Time goes by. Each foe counts down on its own, and one off its feet spends the time getting up. */
function pass(now: Now, beats: number) {
  const { trip } = now;
  for (let b = 0; b < beats && trip.stage === 'fight'; b++) trip.foes.forEach((foe, at) => {
    if (foe.hp <= 0 || trip.stage !== 'fight') return;
    if (foe.reeling) { if (!--foe.reeling) { foe.beat++; foe.wait = moveOf(foe).in; now.beats.push({ kind: 'up', foe: at }); } return; }
    if (--foe.wait > 0) return;
    blow(now, foe, at);
    foe.beat++; foe.wait = moveOf(foe).in;
  });
}
function blow(now: Now, foe: Foe, at: number) {
  const { trip, beats } = now, { verb } = moveOf(foe), n = blowOf(trip, foe), up = trip.party.flatMap((f, i) => (f.down ? [] : [i]));
  if (verb === 'bind') { now.bind += n; beats.push({ kind: 'blow', foe: at, verb, to: -1, n, soaked: 0 }); return; }
  // A strike goes to the shield if one is standing, otherwise to whoever is in front.
  const to = verb === 'strike' ? [up.find(i => now.by(trip.party[i].id).calling === 'guard') ?? up[0]] : up;
  for (const i of to) {
    const f = trip.party[i];
    if (verb === 'sap') { f.filled = Math.max(0, f.filled - n); beats.push({ kind: 'blow', foe: at, verb, to: i, n, soaked: 0 }); continue; }
    const soaked = Math.min(f.guard, n), lost = Math.min(f.hp, n - soaked);
    f.guard -= soaked; f.hp -= lost; f.down = f.hp <= 0;
    if (f.down) f.filled = 0;
    beats.push({ kind: 'blow', foe: at, verb, to: i, n: lost, soaked, fell: f.down });
  }
  if (trip.party.every(f => f.down)) { trip.stage = 'fell'; beats.push({ kind: 'fell' }); }
}

/** The room is quiet: everyone gets up, learns something, and picks up what is there. */
function clear(now: Now) {
  const { trip, beats, town } = now, room = roomOf(trip), level = levelOf(trip), fought = trip.foes.length > 0;
  beats.push({ kind: 'clear', room });
  trip.party.forEach(f => { f.guard = 0; if (f.down) { f.down = false; f.hp = Math.max(1, Math.round(f.max * GETS_UP)); } });
  if (fought) learn(now, FOE_XP * (room === 'boss' ? 4 : room === 'brute' ? 2.4 : trip.foes.length) * (1 + 0.42 * (level - 1)));
  trip.foes = [];
  if (room === 'chest') { prize(now, false); trip.haul[WILDS[trip.place].finds] += 8 + level; }
  if (room === 'lost' && town.folk.length + trip.found < FULL) { trip.found++; beats.push({ kind: 'found' }); }
  if (room !== 'boss') { trip.stage = 'walk'; trip.left = LEG; return; }
  prize(now, false); prize(now, true);
  for (const good of GOODS) trip.haul[good] += 10 + level;
  trip.stage = 'won'; beats.push({ kind: 'won' });
}
function learn(now: Now, xp: number) {
  now.trip.party.forEach((f, i) => {
    const person = now.by(f.id), knew = knows(person);
    person.xp += Math.round(xp);
    while (person.xp >= xpFor(person.level)) { person.xp -= xpFor(person.level); person.level++; now.beats.push({ kind: 'level', who: i, level: person.level, art: '' }); }
    if (knows(person) > knew) { const last = now.beats[now.beats.length - 1]; if (last.kind === 'level') last.art = artOf(person, knows(person)).name; }
    refit(f, person);
  });
}
/** Stronger or better dressed: the gain counts at once. */
function refit(f: Fighter, person: Person) { const max = healthOf(person); f.hp += Math.max(0, max - f.max); f.max = max; }
export const tierAt = (level: number) => 1 + Math.floor(level / 2.6);
/** Whoever gains most from it puts it on. */
function prize(now: Now, charm: boolean) {
  const { trip } = now, folk = trip.party.map(f => now.by(f.id));
  if (charm) {
    const mine = WILDS[trip.place].charm, bare = folk.findIndex(p => !p.gear.charm);
    if (bare < 0 || folk.some(p => p.gear.charm === mine)) return;
    folk[bare].gear.charm = mine; refit(trip.party[bare], folk[bare]);
    const got: Prize = { who: folk[bare].id, slot: 'charm', tier: 0, charm: mine };
    trip.gear.push(got); now.beats.push({ kind: 'gear', prize: got }); return;
  }
  const tier = tierAt(levelOf(trip)) + +(roll(trip) < 0.25), slots = folk.flatMap((p, i) => (['arm', 'coat'] as const).map(slot => ({ i, slot, gain: tier - p.gear[slot] + roll(trip) * 0.6 }))).sort((a, b) => b.gain - a.gain), best = slots[0];
  if (best.gain < 1) { trip.haul.stone += 10; return; }
  folk[best.i].gear[best.slot] = tier; refit(trip.party[best.i], folk[best.i]);
  const got: Prize = { who: folk[best.i].id, slot: best.slot, tier, charm: '' };
  trip.gear.push(got); now.beats.push({ kind: 'gear', prize: got });
}
/** What reaches the town: everything, or half if they had to run for it. */
export const carried = (trip: Trip): Record<Good, number> => { const share = trip.stage === 'fell' || trip.stage === 'fight' ? KEPT : 1; return Object.fromEntries(GOODS.map(good => [good, Math.floor(trip.haul[good] * share)])) as Record<Good, number>; };
