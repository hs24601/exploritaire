// A trip out of town: a small party, a row of rooms, and the same cards. The party's shift loads them with swords, shields, hearts and flames;
// when the horn blows, the round is fought with whatever was collected. Pure: no React, no drawing.
import { noise } from '../../hollow/rules/table';
import { FEAT_MOST, FULL, GOODS, LOVED, type Good } from './data';
import { dressedFor, keeps, keptBy, practise, type Moment } from './folk';
import { home, someone, type Load, type Person, type Tally, type Town } from './town';
import type { Trick } from './tricks';
import { ARMS, CHARMS, FILLS, FOES, FOE_HP, FOE_HURT, FOE_XP, GETS_UP, HOLD, KEPT, KNOWN, LEARNS, METALS, PAIR, PARTY, PARTY_PULLS, PER_ARM, PER_COAT, PER_LEVEL, PLACES, PROWESS, REELING, REEL_BEATS, RIPOSTE, ROLES, ROUND, SACK, SPRING, STAR_LEVELS, STAY, STEEP, STERN, STROLL, WEAPONS, WILDS, xpFor, type Arm, type Art, type Charm, type FoeKind, type Move, type PlaceId, type RoomKind } from './wilds';

export interface Gear { arm: number; coat: number; charm: Charm | '' }
/** fuel: the flames their own art has to burn. cuts: the swords they were dealt this round. */
export interface Fighter { id: number; hp: number; max: number; down: boolean; fuel: number; cuts: number }
export interface Foe { kind: FoeKind; hp: number; max: number; beat: number; wait: number; /** Beats until it is up again. */ reeling: number; /** Broken once already: it cannot be broken again until it has landed a move. */ steady: boolean }
/** walk: on the way to the next room. fork: two ways on, and the player's say. face: something stands in the way, and waits for the party's shift. fight: the round is being fought. */
export type Stage = 'walk' | 'fork' | 'face' | 'fight' | 'won' | 'fell';
/** What everyone draws on. */
export type Pot = Record<'sword' | 'shield' | 'heart', number>;
export interface Trip {
  place: PlaceId; stars: number; seed: number; rolls: number;
  /** The rooms they have been through or chosen, which of them they are in, and what is on offer at a fork. */
  path: RoomKind[]; room: number; ahead: RoomKind[]; stage: Stage; rounds: number;
  party: Fighter[]; foes: Foe[];
  /** What is left of the round's cards, the beats left to spend it in, and the moves that can still be broken. */
  pot: Pot; beat: number; breaks: number; turn: number;
  /** Columns the roots will hold when the party next lines up. */
  binds: number;
  haul: Record<Good, number>;
  /** People found out here who will come home with the party. */
  found: number;
  gear: Prize[]; learned: { who: number; level: number; art: string }[];
}
export interface Prize { who: number; slot: 'arm' | 'coat' | 'charm'; tier: number; charm: Charm | '' }
/** What one beat did out there, in order, for the view to play. foe and who are places in the row. */
export type Beat =
  | { kind: 'hit'; who: number; foe: number; n: number; fell?: boolean }
  | { kind: 'break' | 'up'; foe: number }
  | { kind: 'mend' | 'guard'; who: number; to: number; n: number }
  | { kind: 'art'; who: number; rank: number; name: string }
  | { kind: 'blow'; foe: number; verb: Move['verb']; to: number; n: number; soaked: number; fell?: boolean }
  | { kind: 'arrive' | 'clear'; room: RoomKind } | { kind: 'fork' } | { kind: 'bless' } | { kind: 'level'; who: number; level: number; art: string }
  | { kind: 'gear'; prize: Prize } | { kind: 'loot'; good: Good; n: number } | { kind: 'found' } | { kind: 'won' } | { kind: 'fell' };

export const levelOf = (trip: Pick<Trip, 'place' | 'stars'>) => WILDS[trip.place].level + trip.stars * STAR_LEVELS;
export const roomOf = (trip: Trip): RoomKind | undefined => trip.path[trip.room];
/** How many rooms there are on the way, whichever way it is. */
export const lengthOf = (place: PlaceId) => WILDS[place].ways.length;
export const emptyPot = (): Pot => ({ sword: 0, shield: 0, heart: 0 });

/* ---------- People ---------- */
const grown = (person: Person) => 1 + PER_LEVEL * (person.level - 1);
/** How hard someone's work lands out here: level, what they carry, a love of the road and the armor for it, and the drill yard. */
export const might = (town: Town, person: Person) => grown(person) * (1 + PER_ARM * person.gear.arm) * (1 + (person.sure && person.love === 'roam' ? LOVED / 2 : 0) + 0.06 * dressedFor(person, 'roam') + 0.08 * keptBy(town, 'drill'));
export const healthOf = (person: Person) => Math.round(ROLES[person.calling].hp * grown(person) * (1 + PER_COAT * person.gear.coat) * (person.gear.charm === 'heartstone' ? 1.25 : 1));
/** How many steps of the ladder they know. */
export const knows = (person: Person) => LEARNS.filter(level => person.level >= level).length;
export const artOf = (person: Person, rank: number): Art => ROLES[person.calling].arts[Math.max(0, rank - 1)];
/** One number for how far along someone is, to set beside a place's level. */
export const rating = (person: Person) => person.level + (person.gear.arm + person.gear.coat) * 0.5 + (person.gear.charm ? 0.5 : 0);
export const gearName = ({ slot, tier, charm }: Prize, person: Person) => (slot === 'charm' ? CHARMS[charm as Charm].name : `${METALS[Math.min(6, tier)]} ${slot === 'arm' ? WEAPONS[person.calling] : 'coat'}${tier > 6 ? ` +${tier - 6}` : ''}`);

/* ---------- Setting out ---------- */
export const partySize = (town: Town) => PARTY + +(keptBy(town, 'guild') > 0);
/** Places the town knows the way to: each one shows the way to the next, and without a guild hall nobody goes past the second. */
export const reachable = (town: Town, place: PlaceId) => { const i = PLACES.indexOf(place); return (i < KNOWN || keptBy(town, 'guild') > 0) && (!i || (town.cleared[PLACES[i - 1]] ?? 0) > 0); };
export const fit = (person: Person) => !person.away && !person.worn;
export const canGo = (town: Town, who: number[]) => who.length >= PAIR && who.length <= partySize(town) && new Set(who).size === who.length && who.every(id => town.folk[id] && fit(town.folk[id])) && home(town).length - who.length >= STAY;
/** Who would step forward: whoever longs for the road, then the most seasoned, and one of each calling if they can. */
export function volunteers(town: Town): number[] {
  const eager = (p: Person) => rating(p) + (p.love === 'roam' ? (p.sure ? 3 : 1) : 0) - (keeps(town, p) ? 6 : 0) - 0.1 * FIRST.indexOf(p.calling), free = home(town).filter(fit).sort((a, b) => eager(b) - eager(a) || a.id - b.id), size = Math.min(partySize(town), free.length, home(town).length - STAY), picked: Person[] = [];
  while (picked.length < size) picked.push(free.find(p => !picked.includes(p) && !picked.some(q => q.calling === p.calling)) ?? free.find(p => !picked.includes(p))!);
  return picked.map(p => p.id).sort((a, b) => ORDER.indexOf(town.folk[a].calling) - ORDER.indexOf(town.folk[b].calling));
}
/** All else being equal: someone who hits, then someone to stand in front. */
const FIRST = ['blade', 'guard', 'lamp', 'herb'];
/** Front to back. */
const ORDER = ['guard', 'blade', 'lamp', 'herb'];
const roll = (trip: Trip) => noise(trip.seed ^ 0x77a1, trip.rolls++);
export function setOut(town: Town, place: PlaceId, who: number[], seed: number): Trip {
  const party = who.map((id): Fighter => { const max = healthOf(town.folk[id]); return { id, hp: max, max, down: false, fuel: 0, cuts: 0 }; });
  return { place, stars: town.cleared[place] ?? 0, seed, rolls: 0, path: [...WILDS[place].ways[0]], room: -1, ahead: [], stage: 'walk', rounds: 0, party, foes: [], pot: emptyPot(), beat: 0, breaks: 0, turn: 0, binds: 0, haul: { food: 0, wood: 0, stone: 0 }, found: 0, gear: [], learned: [] };
}
/** What the party puts on the cards: each their own mix, all of it as strong as they are. */
export function partyLoads(town: Town, trip: Trip): Load[] {
  const folk = trip.party.filter(f => !f.down).map(f => town.folk[f.id]), sum = (arm: Arm, by: (p: Person) => number) => folk.reduce((n, p) => n + (ROLES[p.calling].load[arm] ?? 0) * by(p), 0), all = ARMS.reduce((n, arm) => n + sum(arm, () => 1), 0);
  const feats = Math.min(FEAT_MOST, PROWESS * folk.filter(p => knows(p) > 1).length);
  return ARMS.flatMap(arm => { const load = sum(arm, () => 1); return load > 0 ? [{ trade: arm, share: load / all, n: HOLD * sum(arm, p => might(town, p)) / load * trip.party.length / PARTY, feats }] : []; });
}
export const partyPulls = (town: Town) => PARTY_PULLS + +town.found.includes('rope');

/* ---------- What stands in the way ---------- */
function meet(trip: Trip, room: RoomKind): Foe[] {
  const { foes, boss } = WILDS[trip.place], hard = (1 + FOE_HP * (levelOf(trip) - 1)) ** STEEP;
  const one = (kind: FoeKind, size = 1): Foe => { const def = FOES[kind], hp = Math.round(def.hp * size * hard); return { kind, hp, max: hp, beat: 0, wait: def.moves[0].in + 1, reeling: 0, steady: false }; };
  const any = () => foes[Math.floor(roll(trip) * foes.length)];
  if (room === 'boss') return [one(boss)];
  if (room === 'brute') return [one(foes[0], 1.8), one(any(), 0.8)];
  // The first fight of a trip is always the place's own common sort, with a young one behind it.
  const row = [one(trip.room ? any() : foes[0]), one(any(), trip.room ? 1 : 0.65)];
  if (trip.path.slice(0, trip.room).some(kind => kind === 'fight' || kind === 'brute')) row.push(one(foes[1], 0.6));
  // They do not all land at once.
  row.forEach((foe, i) => { foe.wait += i * 2; });
  return row;
}
export const moveOf = (foe: Foe): Move => { const { moves } = FOES[foe.kind]; return moves[foe.beat % moves.length]; };
const weight = (trip: Trip, { verb, n }: Move) => (verb === 'strike' || verb === 'slam' ? Math.round(n * (1 + FOE_HURT * (levelOf(trip) - 1)) ** STERN) : n);
/** What the next blow will do before anyone's guard. */
export const blowOf = (trip: Trip, foe: Foe) => weight(trip, moveOf(foe));
export const standing = (trip: Trip) => trip.foes.flatMap((foe, i) => (foe.hp > 0 ? [i] : []));
/** What is done to the party's deal while it lines up. Whatever stands there does it, and does it harder once it is hurt. */
export function trickOf(trip: Trip): Trick | undefined {
  const all = trip.foes.flatMap(foe => { const { trick, boss } = FOES[foe.kind]; return foe.hp > 0 && trick ? [{ kind: trick.kind, n: trick.n + +(!!boss && foe.hp < foe.max / 2) + (trick.kind === 'root' ? trip.binds : 0) }] : []; }), most = all.sort((a, b) => b.n - a.n)[0];
  return most?.n ? { ...most, n: Math.min(3, most.n) } : undefined;
}
/** What the party is up against: the health to get through, and the blows that would land in a whole round if nobody did a thing about them. */
export function threat(trip: Trip): { hp: number; hurt: number } {
  const up = trip.party.filter(f => !f.down).length;
  let hurt = 0;
  for (const foe of trip.foes) if (foe.hp > 0) { const { moves } = FOES[foe.kind]; for (let at = foe.reeling + foe.wait, beat = foe.beat; at <= ROUND; beat++, at += moves[beat % moves.length].in) { const move = moves[beat % moves.length]; hurt += move.verb === 'slam' ? weight(trip, move) * up : move.verb === 'strike' ? weight(trip, move) : 0; } }
  return { hp: trip.foes.reduce((n, foe) => n + foe.hp, 0), hurt };
}

/* ---------- The road, a beat at a time ---------- */
export interface Out { trip: Trip; town: Town; beats: Beat[] }
interface Now extends Out { by(id: number): Person }
const open = (trip: Trip, town: Town): Now => {
  const folk = town.folk.map(p => ({ ...p, gear: { ...p.gear } }));
  return { trip: { ...trip, party: trip.party.map(f => ({ ...f })), path: [...trip.path], foes: trip.foes.map(f => ({ ...f })), haul: { ...trip.haul }, gear: [...trip.gear], learned: [...trip.learned], pot: { ...trip.pot } }, town: { ...town, folk }, beats: [], by: id => folk[id] };
};
/** What one of them was dealt. */
export type Dealt = Pick<Fighter, 'fuel' | 'cuts'>;
/** The horn blows: everything the party's shift collected goes into one round. Swords and flames belong to whoever they were played on, and flames that were left over still burn. */
export function sound(trip: Trip, town: Town, got: Tally, breaks: number, dealt: Record<number, Dealt> = {}): Trip {
  const charms = trip.party.map(f => town.folk[f.id].gear.charm);
  return {
    ...trip, stage: 'fight', beat: ROUND, breaks: trip.breaks + breaks, rounds: trip.rounds + 1, binds: 0,
    pot: { sword: got.sword, shield: got.shield + 6 * +charms.includes('acorn'), heart: got.heart + 6 * +charms.includes('pearl') },
    party: trip.party.map((f, i) => ({ ...f, cuts: dealt[f.id]?.cuts ?? 0, fuel: f.fuel + (dealt[f.id]?.fuel ?? 0) + (charms[i] === 'glowcap' ? 4 : 0) })),
  };
}
export const moving = (trip: Trip) => trip.stage === 'walk' || trip.stage === 'fight';
/** One beat: a stretch of road, or a moment of the fight. */
export function march(trip: Trip, town: Town): Out {
  const now = open(trip, town);
  if (now.trip.stage === 'walk') walk(now); else if (now.trip.stage === 'fight') fight(now);
  return { trip: now.trip, town: now.town, beats: now.beats };
}
function walk(now: Now) {
  const { trip, town, beats } = now, room = trip.path[++trip.room], level = levelOf(trip);
  if (trip.room) rest(now, STROLL + 0.08 * keptBy(town, 'clinic'));
  beats.push({ kind: 'arrive', room });
  if (room === 'fight' || room === 'brute' || room === 'boss') { trip.stage = 'face'; trip.foes = meet(trip, room); return; }
  if (room === 'spring') rest(now, SPRING);
  if (room === 'chest') { prize(now, false); loot(now, WILDS[trip.place].finds, 12 + level * 2); }
  if (room === 'shrine') { trip.breaks = 1; beats.push({ kind: 'bless' }); }
  if (room === 'lost' && town.folk.length + trip.found < FULL) { trip.found++; beats.push({ kind: 'found' }); }
  onto(now);
}
/** On to the next room, or up to a fork with two of them on offer. */
function onto({ trip, town, beats }: Now) {
  const ways = WILDS[trip.place].ways[trip.room + 1].filter(room => room !== 'lost' || town.folk.length + trip.found < FULL);
  while (ways.length > 2) ways.splice(Math.floor(roll(trip) * ways.length), 1);
  if (ways.length < 2) { trip.path.push(ways[0]); trip.stage = 'walk'; return; }
  trip.ahead = ways; trip.stage = 'fork'; beats.push({ kind: 'fork' });
}
/** One way or the other. */
export const take = (trip: Trip, way: number): Trip => (trip.stage === 'fork' && trip.ahead[way] ? { ...trip, path: [...trip.path, trip.ahead[way]], ahead: [], stage: 'walk' } : trip);
/** Where they would go if nobody told them: to the water when they are hurt, and otherwise wherever there is something to gain. */
export function leaning(trip: Trip): number {
  const whole = trip.party.reduce((n, f) => n + f.hp / f.max, 0) / trip.party.length, wish: RoomKind[] = whole < 0.6 ? ['spring', 'lost', 'shrine', 'chest', 'fight', 'brute'] : ['lost', 'chest', 'shrine', whole > 0.85 ? 'brute' : 'fight', 'fight', 'brute', 'spring'];
  return trip.ahead.indexOf(wish.find(room => trip.ahead.includes(room))!);
}
const rest = (now: Now, share: number) => now.trip.party.forEach((f, i) => mend(now, i, i, f.max * share));
function loot({ trip, beats }: Now, good: Good, few: number) { const n = few * SACK; if (n > 0) { trip.haul[good] += n; beats.push({ kind: 'loot', good, n }); } }

function fight(now: Now) {
  const { trip } = now, { pot } = trip, up = () => trip.party.flatMap((f, i) => (f.down ? [] : [i])), left = trip.beat--;
  // A move that is about to land is broken first.
  const soon = standing(trip).filter(i => trip.foes[i].wait <= 1 && !trip.foes[i].reeling && !trip.foes[i].steady && moveOf(trip.foes[i]).verb !== 'sap').sort((a, b) => blowOf(trip, trip.foes[b]) - blowOf(trip, trip.foes[a]))[0];
  if (trip.breaks && soon !== undefined) { trip.breaks--; crack(now, soon); }
  // Swords, spread over the beats that are left. Whoever holds the most of them strikes.
  const cut = Math.ceil(pot.sword / Math.max(1, left - 2));
  if (cut > 0 && standing(trip).length) { const i = up().reduce((best, k) => (trip.party[k].cuts > trip.party[best].cuts ? k : best), up()[left % up().length]); pot.sword -= cut; trip.party[i].cuts = Math.max(0, trip.party[i].cuts - cut); hurt(now, i, standing(trip)[0], cut); }
  // Flames: whoever is next has their art ready as soon as they have enough to burn.
  if (left % 2 === 0 && standing(trip).length) for (let k = 0; k < trip.party.length; k++) {
    const i = (trip.turn + k) % trip.party.length, f = trip.party[i], person = now.by(f.id), rank = reach(person, f.fuel);
    if (f.down || !rank || !worth(trip, artOf(person, rank))) continue;
    f.fuel -= FILLS[rank - 1]; trip.turn = i + 1; use(now, i, rank); break;
  }
  // Hearts go to whoever needs them, as they need them.
  if (pot.heart > 0) { const i = worst(trip), f = trip.party[i], n = Math.min(pot.heart, f.max - f.hp, Math.ceil(f.max * 0.3)); if (!f.down && f.hp < f.max * 0.75 && n > 0) { pot.heart -= n; mend(now, up().find(j => now.by(trip.party[j].id).calling === 'herb') ?? i, i, n); } }
  if (standing(trip).length) foes(now);
  if (trip.stage !== 'fight') return;
  if (!standing(trip).length) { clear(now); return; }
  // Out of cards with something still standing: the party holds its ground until it lines up again.
  if (!trip.beat) { trip.stage = 'face'; pot.sword = pot.shield = pot.heart = 0; trip.breaks = 0; }
}
/** The highest step of someone's art this many flames would light. */
export function reach(person: Person, fuel: number): number { let rank = knows(person); while (rank && FILLS[rank - 1] > fuel) rank--; return rank; }
/** Nobody wastes a balm on the well. */
function worth(trip: Trip, art: Art) {
  if (art.wake && trip.party.some(f => f.down)) return true;
  if (art.mend) return trip.party.some(f => !f.down && f.hp < f.max * 0.65);
  return !art.block || trip.pot.shield < threat(trip).hurt;
}
const worst = (trip: Trip) => trip.party.reduce((best, f, i) => (!f.down && (trip.party[best].down || f.hp / f.max < trip.party[best].hp / trip.party[best].max) ? i : best), 0);
function mend(now: Now, who: number, to: number, amount: number) { const f = now.trip.party[to], n = f.down ? 0 : Math.min(f.max - f.hp, Math.max(1, Math.round(amount))); if (n > 0) { f.hp += n; now.beats.push({ kind: 'mend', who, to, n }); } }
function crack(now: Now, at: number) { const foe = now.trip.foes[at]; foe.reeling = REEL_BEATS; foe.steady = true; now.beats.push({ kind: 'break', foe: at }); }
function hurt(now: Now, who: number, at: number, amount: number) {
  const foe = now.trip.foes[at];
  if (!foe || foe.hp <= 0) return;
  const n = Math.max(1, Math.round(amount * (foe.reeling ? REELING : 1))), over = n - foe.hp;
  foe.hp = Math.max(0, foe.hp - n);
  now.beats.push({ kind: 'hit', who, foe: at, n, fell: foe.hp === 0 });
  // A blow that fells one carries on into the next.
  if (over > 0 && standing(now.trip).length) hurt(now, who, standing(now.trip)[0], over / (foe.reeling ? REELING : 1));
}
function use(now: Now, who: number, rank: number) {
  const { trip, beats, town } = now, person = now.by(trip.party[who].id), art = artOf(person, rank), k = might(town, person) * (person.gear.charm === 'ember' ? 1.34 : 1), all = !!art.all;
  beats.push({ kind: 'art', who, rank, name: art.name });
  if (art.wake) trip.party.forEach(g => { if (g.down) { g.down = false; g.hp = 1; } });
  if (art.mend) trip.party.forEach((_, i) => { if (all || i === worst(trip)) mend(now, who, i, art.mend! * k); });
  if (art.block) { const n = Math.round(art.block * k); trip.pot.shield += n; beats.push({ kind: 'guard', who, to: -1, n }); }
  if (art.brk && standing(trip).length) { const at = standing(trip).filter(i => !trip.foes[i].reeling && !trip.foes[i].steady).sort((a, b) => trip.foes[a].wait - trip.foes[b].wait)[0]; if (at !== undefined) crack(now, at); }
  if (art.hurt) (all ? standing(trip) : standing(trip).slice(0, 1)).forEach(n => hurt(now, who, n, art.hurt! * k));
}
/** Each foe counts down on its own, and one off its feet spends the time getting up. */
function foes(now: Now) {
  const { trip } = now;
  trip.foes.forEach((foe, at) => {
    if (foe.hp <= 0 || trip.stage !== 'fight') return;
    if (foe.reeling) { if (!--foe.reeling) { foe.beat++; foe.wait = moveOf(foe).in; now.beats.push({ kind: 'up', foe: at }); } return; }
    if (--foe.wait > 0) return;
    blow(now, foe, at);
    foe.beat++; foe.wait = moveOf(foe).in; foe.steady = false;
  });
}
function blow(now: Now, foe: Foe, at: number) {
  const { trip, beats } = now, { verb } = moveOf(foe), n = blowOf(trip, foe), up = trip.party.flatMap((f, i) => (f.down ? [] : [i]));
  if (verb === 'bind') { trip.binds = Math.min(3, trip.binds + n); beats.push({ kind: 'blow', foe: at, verb, to: -1, n, soaked: 0 }); return; }
  if (verb === 'sap') { const f = trip.party.reduce((most, one) => (one.fuel > most.fuel ? one : most)), lost = Math.min(f.fuel, n); f.fuel -= lost; beats.push({ kind: 'blow', foe: at, verb, to: -1, n: lost, soaked: 0 }); return; }
  let hit = 0;
  // A strike goes to the shield if one is standing, otherwise to whoever is in front.
  for (const i of verb === 'strike' ? [up.find(i => now.by(trip.party[i].id).calling === 'guard') ?? up[0]] : up) {
    const f = trip.party[i], soaked = Math.min(trip.pot.shield, n), lost = Math.min(f.hp, n - soaked);
    trip.pot.shield -= soaked; f.hp -= lost; f.down = f.hp <= 0; hit += lost;
    beats.push({ kind: 'blow', foe: at, verb, to: i, n: lost, soaked, fell: f.down });
  }
  if (trip.party.every(f => f.down)) { trip.stage = 'fell'; beats.push({ kind: 'fell' }); return; }
  // Met in full, it goes back where it came from.
  if (!hit) hurt(now, up.find(i => now.by(trip.party[i].id).calling === 'guard') ?? up[0], at, n * RIPOSTE);
}

/** The room is quiet: everyone gets up, learns something, and picks up what is there. What was left of the cards is not wasted: it goes into the sacks. */
function clear(now: Now) {
  const { trip, beats } = now, room = roomOf(trip)!, level = levelOf(trip), { finds } = WILDS[trip.place], { pot } = trip;
  beats.push({ kind: 'clear', room });
  trip.party.forEach(f => { if (f.down) { f.down = false; f.hp = Math.max(1, Math.round(f.max * GETS_UP)); } });
  trip.party.forEach((f, i) => { const n = Math.min(pot.heart, f.max - f.hp); if (n > 0) { pot.heart -= n; mend(now, i, i, n); } });
  learn(now, FOE_XP * (room === 'boss' ? 4 : room === 'brute' ? 2.6 : trip.foes.length) * (1 + 0.42 * (level - 1)));
  loot(now, finds, 6 + level + Math.min(20 + level * 2, Math.floor((pot.sword + pot.shield) / 4)));
  trip.foes = []; trip.beat = trip.breaks = trip.binds = 0; pot.sword = pot.shield = pot.heart = 0;
  if (room === 'brute') prize(now, false);
  if (room !== 'boss') { onto(now); return; }
  prize(now, false); prize(now, true);
  for (const good of GOODS) loot(now, good, 14 + level * 2);
  trip.stage = 'won'; beats.push({ kind: 'won' });
}
function learn(now: Now, xp: number) {
  now.trip.party.forEach((f, i) => {
    const person = now.by(f.id), knew = knows(person), was = person.level;
    person.xp += Math.round(xp);
    while (person.xp >= xpFor(person.level)) { person.xp -= xpFor(person.level); person.level++; }
    if (person.level > was) { const art = knows(person) > knew ? artOf(person, knows(person)).name : ''; now.trip.learned.push({ who: f.id, level: person.level, art }); now.beats.push({ kind: 'level', who: i, level: person.level, art }); }
    refit(f, person);
  });
}
/** Stronger or better dressed: the gain counts at once. */
function refit(f: Fighter, person: Person) { const max = healthOf(person); f.hp += Math.max(0, max - f.max); f.max = max; }
export const tierAt = (level: number) => 1 + Math.floor(level / 3.2);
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
  const tier = tierAt(levelOf(trip)) + +(roll(trip) < 0.25), best = folk.flatMap((p, i) => (['arm', 'coat'] as const).map(slot => ({ i, slot, gain: tier - p.gear[slot] + roll(trip) * 0.6 }))).sort((a, b) => b.gain - a.gain)[0];
  if (best.gain < 1) { loot(now, 'stone', 10); return; }
  folk[best.i].gear[best.slot] = tier; refit(trip.party[best.i], folk[best.i]);
  const got: Prize = { who: folk[best.i].id, slot: best.slot, tier, charm: '' };
  trip.gear.push(got); now.beats.push({ kind: 'gear', prize: got });
}

/* ---------- Coming home ---------- */
/** What there is to tell when the party walks in at the gate. */
export interface Tale { place: PlaceId; stars: number; won: boolean; fell: boolean; party: number[]; haul: Record<Good, number>; found: number[]; gear: Prize[]; learned: Trip['learned']; relic: boolean; loves: number[] }
/** Everything reaches the town, or half if they had to run for it. */
export function comeHome(trip: Trip, old: Town): { town: Town; tale: Tale } {
  const { place, party, gear, learned } = trip, won = trip.stage === 'won', fell = trip.stage === 'fell', life: Moment[] = [], ids = party.map(f => f.id), first = won && !old.relics.includes(place);
  const town: Town = { ...old, store: { ...old.store }, trips: old.trips + 1, relics: first ? [...old.relics, place] : old.relics, cleared: won ? { ...old.cleared, [place]: (old.cleared[place] ?? 0) + 1 } : old.cleared, folk: old.folk.map(p => (ids.includes(p.id) ? { ...p, away: false, worn: fell } : p)) };
  for (const id of ids) practise(town, town.folk[id], 'roam', life);
  // What they carry home is never turned away, full store or not.
  const haul = Object.fromEntries(GOODS.map(good => { const n = Math.floor(trip.haul[good] * (fell ? KEPT : 1)); town.store[good] += n; return [good, n]; })) as Record<Good, number>;
  const found = Array.from({ length: trip.found }, () => { const one = someone(town, town.folk.length); town.folk.push(one); return one.id; });
  return { town, tale: { place, stars: trip.stars, won, fell, party: ids, haul, found, gear, learned, relic: first, loves: life.filter(m => m.kind === 'love').map(m => m.who) } };
}
