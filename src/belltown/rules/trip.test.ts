import { describe, expect, it } from 'vitest';
import { plan as pick } from '../../furrow/rules/solver';
import { restore } from '../save';
import { TIMES } from './data';
import { depart, draw, newGame, onward, play, plays, ringOut, suited, tokenOf, turnBack, wild, worthOf, type Game } from './game';
import { front } from '../../hollow/rules/table';
import { assign, founded, home, none, someone, type Town } from './town';
import { artOf, blowOf, canGo, comeHome, emptyPot, fit, healthOf, knows, levelOf, march, might, moving, partySize, reachable, setOut, sound, standing, threat, tierAt, volunteers, type Beat, type Foe, type Trip } from './trip';
import { ARMS, CALLINGS, FILLS, FOES, HOLD, LEARNS, PARTY, PLACES, REEL_BEATS, REELING, RIGHT, RIPOSTE, ROLES, ROUND, STAR_LEVELS, STAY, WILDS, xpFor } from './wilds';

/** A game a few days on: eight live here, so a full party can go. */
const begun = (seed: number): Game => { const game = newGame(seed, founded(seed)), town = { ...game.town, folk: [...game.town.folk] }; while (town.folk.length < 8) town.folk.push(someone(town, town.folk.length)); return { ...game, town }; };
const seasoned = (town: Town, level: number, tier = 0): Town => ({ ...town, folk: town.folk.map((p, i) => ({ ...p, calling: CALLINGS[i % 4], level, worn: false, gear: { arm: tier, coat: tier, charm: '' } })) });
const out = (seed = 7, level = 1, place: Trip['place'] = 'whisper', tier = 0) => { const town = seasoned(begun(seed).town, level, tier); return { town, trip: setOut(town, place, [1, 0, 2], 41) }; };
/** On to the first thing in the way. */
const facing = (at = out()) => march(at.trip, at.town);
/** A round of the fight, and every beat in it. */
function round(trip: Trip, town: Town, got: Partial<Record<'sword' | 'shield' | 'heart' | 'flame', number>>, breaks = 0) {
  const beats: Beat[] = []; trip = sound(trip, town, { ...none(), ...got }, breaks, Object.fromEntries(trip.party.map(f => [f.id, { fuel: got.flame ?? 0, cuts: 0 }])));
  while (trip.stage === 'fight') { const next = march(trip, town); ({ trip, town } = next); beats.push(...next.beats); }
  return { trip, town, beats };
}
const foe = (kind: Foe['kind'], hp: number, more: Partial<Foe> = {}): Foe => ({ kind, hp, max: hp, beat: 0, wait: FOES[kind].moves[0].in, reeling: 0, steady: false, ...more });
const underway = (seed = 7): Game => { const game = begun(seed), who = volunteers(game.town); let next = depart(game, 'whisper', who); while (next.trip && moving(next.trip)) next = onward(next); return next; };

describe('setting out', () => {
  it('sends one of each calling if it can, and never empties the town', () => {
    const { town } = begun(7), who = volunteers(town), callings = who.map(id => town.folk[id].calling);
    expect(canGo(town, who)).toBe(true); expect(who.length).toBeLessThanOrEqual(partySize(town)); expect(home(town).length - who.length).toBeGreaterThanOrEqual(STAY);
    expect(new Set(callings).size).toBe(Math.min(callings.length, new Set(town.folk.map(p => p.calling)).size));
    expect(who).toHaveLength(PARTY); expect(canGo(town, [])).toBe(false); expect(canGo(town, [who[0]])).toBe(false); expect(canGo(town, [who[0], who[0]])).toBe(false); expect(canGo(town, town.folk.map(p => p.id))).toBe(false);
  });
  it('leaves the tired at home, and the ones who are out', () => {
    const { town } = begun(7), [a] = volunteers(town), tired = { ...town, folk: town.folk.map(p => (p.id === a ? { ...p, worn: true } : p)) };
    expect(fit(tired.folk[a])).toBe(false); expect(volunteers(tired)).not.toContain(a); expect(canGo(tired, volunteers(town))).toBe(false);
  });
  it('finds each place by way of the one before, and needs a guild hall for the far ones', () => {
    const { town } = begun(7);
    expect(PLACES.filter(p => reachable(town, p))).toEqual(['whisper']); expect(PLACES.filter(p => reachable({ ...town, cleared: { whisper: 1, hill: 1 } }, p))).toEqual(['whisper', 'hill']);
    expect(levelOf({ place: 'hill', stars: 2 })).toBe(WILDS.hill.level + 2 * STAR_LEVELS);
  });
  it('takes them off the work in town, and only one party goes at a time', () => {
    const game = begun(7), who = volunteers(game.town), next = depart(game, 'whisper', who);
    expect(next.town.folk.filter(p => p.away).map(p => p.id).sort()).toEqual([...who].sort());
    expect(depart(next, 'whisper', volunteers(next.town))).toBe(next); expect(depart(game, 'root', who)).toBe(game);
  });
});

describe('the party on the table', () => {
  it('has a shift of its own after the town has had one, loaded with what the party carries', () => {
    const met = underway(); expect(met.trip!.stage).toBe('face'); expect(met.shift.party).toBeFalsy();
    const theirs = ringOut(met); expect(theirs.shift.party).toBe(true);
    const marks = new Set(theirs.table.columns.flat().map(card => tokenOf(theirs, card.id).trade)); expect([...marks].every(mark => (ARMS as readonly string[]).includes(mark))).toBe(true);
    expect(ringOut(theirs).shift.party).toBeFalsy(); expect(ringOut(theirs).queue.length).toBe(theirs.queue.length);
  });
  it('plays by the same cards: a longer streak still pays double and more', () => {
    let game = ringOut(underway()), paid = 0;
    for (let i = 0; i < 12; i++) { const next = plays(game).length ? pick(game, 3, 90) : null; if (!next) break; const id = front(game.table, next.column)!.id, worth = worthOf(game, id), mark = tokenOf(game, id).trade, was = game.shift.got[mark], held = game.shift; game = play(game, next.column, next.seat); paid = (game.shift.got[mark] - was) / Math.round(worth * (suited(held, next.seat, mark) ? RIGHT : 1)); expect(TIMES).toContain(paid); }
  });
  it('breaks a move at the second step of a streak instead of finding a wild card', () => {
    let game = ringOut(underway()); const wilds = game.wilds;
    for (let i = 0; i < 200 && !game.shift.breaks; i++) { const next = plays(game).length ? pick(game, 4, 200) : null; game = next ? play(game, next.column, next.seat) : wild({ ...game, wilds: 1 }, 0); }
    expect(game.shift.breaks).toBe(1); expect(game.gift).toEqual({ kind: 'break' }); expect(game.wilds).toBeLessThanOrEqual(wilds);
  });
  it('holds columns shut when roots have the party, until it has had its shift', () => {
    const met = underway(), held = ringOut({ ...met, trip: { ...met.trip!, binds: 2, foes: [foe('thorn', 50)] } });
    expect(held.table.bound.filter(Boolean)).toHaveLength(2); expect(plays(held).every(p => !held.table.bound[p.column])).toBe(true);
    expect(ringOut(held).table.bound.some(Boolean)).toBe(false);
  });
});

describe('a fight', () => {
  it('gives swords to what is in front, and carries what is left over into the next', () => {
    const { trip, town } = facing(), met = { ...trip, foes: [foe('slime', 5, { wait: 99 }), foe('cap', 500, { wait: 99 })] }, end = round(met, town, { sword: 60 });
    expect(end.trip.foes[0].hp).toBe(0); expect(end.trip.foes[1].hp).toBeLessThan(500); expect(end.trip.stage).toBe('face');
  });
  it('takes blows on the shields first, and on the one with the shield', () => {
    const { trip, town } = facing(), met = { ...trip, foes: [foe('slime', 900, { wait: 1 })] }, open = round(met, town, {}), shut = round(met, town, { shield: 999 }), lost = (end: typeof open) => end.trip.party.reduce((n, f) => n + f.max - f.hp, 0);
    expect(threat(met).hurt).toBeGreaterThan(0); expect(lost(open)).toBeGreaterThan(0); expect(lost(shut)).toBe(0);
    const front = open.beats.find(b => b.kind === 'blow') as Extract<Beat, { kind: 'blow' }>; expect(town.folk[open.trip.party[front.to].id].calling).toBe('guard'); expect(front.n).toBe(blowOf(met, met.foes[0]));
  });
  it('sends a blow that was met in full back to whoever dealt it, and no other', () => {
    const { trip, town } = facing(), met = { ...trip, foes: [foe('slime', 9000, { wait: 1 })] }, blow = blowOf(met, met.foes[0]), hits = (shield: number) => march(sound(met, town, { ...none(), shield }, 0), town).beats.filter(b => b.kind === 'hit');
    expect(hits(blow)).toMatchObject([{ foe: 0, n: Math.round(blow * RIPOSTE) }]); expect(town.folk[trip.party[(hits(blow)[0] as { who: number }).who].id].calling).toBe('guard'); expect(hits(blow - 1)).toEqual([]);
  });
  it('breaks the move that is about to land, and what is off its feet takes more; then it has to land one before it can be broken again', () => {
    const { trip, town } = facing(), met = { ...trip, foes: [foe('slime', 9000, { wait: 2 })] }, plain = round(met, town, { sword: 300 }), broken = round(met, town, { sword: 300 }, 5), blows = (end: typeof plain) => end.beats.filter(b => b.kind === 'blow').length;
    expect(broken.beats.some(b => b.kind === 'break')).toBe(true); expect(blows(broken)).toBeLessThan(blows(plain)); expect(blows(broken)).toBeGreaterThan(0);
    expect(broken.trip.foes[0].hp).toBeLessThan(plain.trip.foes[0].hp); expect(REELING).toBeGreaterThan(1); expect(REEL_BEATS).toBeLessThan(ROUND);
    const between = broken.beats.map(b => b.kind).filter(k => k === 'break' || k === 'blow'); expect(between.join(' ')).not.toContain('break break');
  });
  it('burns flames for the arts they know, stronger ones at higher levels, and keeps what is left', () => {
    const { trip, town } = facing(out(7, LEARNS[2])), met = { ...trip, foes: [foe('golem', 90000, { wait: 99 })] }, end = round(met, town, { flame: FILLS[2] });
    expect(end.beats.some(b => b.kind === 'art' && b.rank === 3)).toBe(true); expect(LEARNS.map(level => knows({ ...town.folk[0], level }))).toEqual([1, 2, 3]);
    const young = facing(), low = round({ ...young.trip, foes: [foe('golem', 90000, { wait: 99 })] }, young.town, { flame: FILLS[2] }); expect(low.beats.every(b => b.kind !== 'art' || b.rank === 1)).toBe(true);
    const cold = round(met, town, { flame: FILLS[0] - 1 }); expect(cold.trip.party.every(f => f.fuel === FILLS[0] - 1)).toBe(true); expect(sound(cold.trip, town, none(), 0).party[0].fuel).toBe(FILLS[0] - 1);
  });
  it('mends whoever is worst off', () => {
    const { trip, town } = facing(), met = { ...trip, party: trip.party.map((f, i) => (i ? f : { ...f, hp: 2 })), foes: [foe('slime', 900, { wait: 99 })] }, end = round(met, town, { heart: 12 });
    expect(end.trip.party[0].hp).toBe(14);
  });
  it('is lost when everyone is down: half the sacks are gone, and they rest until morning', () => {
    const { trip, town } = facing(), met: Trip = { ...trip, haul: { food: 20, wood: 11, stone: 0 }, party: trip.party.map(f => ({ ...f, hp: 1 })), foes: [foe('oldroot', 9000, { wait: 1 }), ...[1, 2, 3].map(() => foe('slime', 900, { wait: 1 }))] }, end = round(met, town, {});
    expect(end.trip.stage).toBe('fell'); const back = comeHome(end.trip, end.town);
    expect(back.tale).toMatchObject({ won: false, fell: true, haul: { food: 10 } }); expect(trip.party.every(f => back.town.folk[f.id].worn && !back.town.folk[f.id].away)).toBe(true); expect(back.town.cleared).toEqual(town.cleared);
  });
  it('is over when a round of cards runs out, with the wounds kept for the next', () => {
    const { trip, town } = facing(), met = { ...trip, foes: [foe('golem', 9000, { wait: 99 })] }, once = round(met, town, { sword: 50 }), twice = round(once.trip, once.town, { sword: 50 });
    expect(once.trip.stage).toBe('face'); expect(once.trip.pot).toMatchObject({ sword: 0, shield: 0, heart: 0 }); expect(twice.trip.foes[0].hp).toBeLessThan(once.trip.foes[0].hp); expect(twice.trip.rounds).toBe(2);
  });
});

describe('growing', () => {
  it('teaches everyone who fought, with a new art at the levels that have one', () => {
    const { trip, town } = facing(out(7, LEARNS[1] - 1)), set = { ...town, folk: town.folk.map(p => ({ ...p, xp: xpFor(p.level) - 1 })) }, end = round({ ...trip, foes: [foe('slime', 1)] }, set, { sword: 40 });
    expect(['walk', 'fork']).toContain(end.trip.stage); for (const f of end.trip.party) { const p = end.town.folk[f.id]; expect(p.level).toBe(LEARNS[1]); expect(f.max).toBe(healthOf(p)); expect(f.max).toBeGreaterThan(healthOf(set.folk[f.id])); }
    expect(end.trip.learned.map(l => l.art)).toEqual(end.trip.party.map(f => artOf(end.town.folk[f.id], 2).name));
  });
  it('makes them stronger with levels and with what they carry', () => {
    const { town } = begun(7), [p] = town.folk, up = { ...p, level: 8 }, armed = { ...up, gear: { arm: 4, coat: 4, charm: 'heartstone' as const } };
    expect(might(town, up)).toBeGreaterThan(might(town, p)); expect(might(town, armed)).toBeGreaterThan(might(town, up)); expect(healthOf(armed)).toBeGreaterThan(healthOf(up)); expect(tierAt(20)).toBeGreaterThan(tierAt(1)); expect(HOLD).toBeGreaterThan(0); expect(PARTY).toBe(3); expect(Object.keys(ROLES)).toHaveLength(4);
  });
  it('brings home the boss\'s relic the first time, a charm and better gear, and finds the place harder after', () => {
    const at = out(7, 6, 'whisper', 2), last = { ...at.trip, path: ['fight', 'chest', 'fight', 'boss'] as Trip['path'], room: 2 }, met = march(last, at.town); expect(met.trip.foes[0].kind).toBe(WILDS.whisper.boss);
    const end = round(met.trip, met.town, { sword: 9999, shield: 999 }); expect(end.trip.stage).toBe('won'); expect(end.beats[end.beats.length - 1].kind).toBe('won'); expect(standing(end.trip)).toEqual([]);
    const back = comeHome(end.trip, end.town); expect(back.tale).toMatchObject({ won: true, relic: true }); expect(back.town.relics).toEqual(['whisper']); expect(back.town.cleared.whisper).toBe(1); expect(back.town.folk.some(p => p.gear.charm === WILDS.whisper.charm)).toBe(true);
    expect(setOut(back.town, 'whisper', [0], 1).stars).toBe(1); expect(comeHome({ ...end.trip, stars: 1 }, back.town).tale.relic).toBe(false);
  });
  it('brings back the lost, for as long as the town has room', () => {
    const at = out(7, 6, 'hill'), found = march({ ...at.trip, path: ['fight', 'lost'], room: 0 }, at.town); expect(found.trip.found).toBe(1);
    const back = comeHome(found.trip, found.town); expect(back.town.folk).toHaveLength(at.town.folk.length + 1); expect(back.tale.found).toEqual([at.town.folk.length]);
  });
});

describe('the same road twice', () => {
  it('goes the same way with the same cards', () => {
    const go = () => { const at = facing(out(3, 4, 'hill', 1)); return round(at.trip, at.town, { sword: 120, shield: 40, heart: 10, flame: 20 }, 1); }; expect(go()).toEqual(go());
  });
  it('can be left between fights, and the town carries on', () => {
    const met = underway(), back = turnBack(met); expect(back.trip).toBeNull(); expect(back.town.folk.every(p => !p.away)).toBe(true); expect(back.tale).toMatchObject({ won: false, fell: false });
    const theirs = ringOut(met), home = turnBack(theirs); expect(home.shift.party).toBeFalsy(); expect(plays(home).length + home.shift.pulls).toBeGreaterThan(0); expect(emptyPot()).toEqual({ sword: 0, shield: 0, heart: 0 });
  });
  it('is still there when the game is opened again', () => {
    const met = ringOut(underway()), back = restore(JSON.stringify(met))!; expect(back.trip).toEqual(met.trip); expect(back.shift).toEqual(met.shift);
    expect(restore(JSON.stringify({ ...met, trip: { ...met.trip!, place: 'nowhere' } }))).toBeNull(); expect(draw(back).turned).toBe(draw(met).turned);
  });
  it('opens games saved before there was a road', () => {
    const { trip: _, beats: __, beaten: ___, tale: ____, tales: _____, no: ______, ...old } = begun(7), got = { food: 1, wood: 2, stone: 0, build: 3 }, back = restore(JSON.stringify({ ...old, version: 4, shift: { ...old.shift, got } }))!;
    expect(back).toMatchObject({ version: 7, trip: null, no: old.shift.no, shift: { got: { food: 7, wood: 12, stone: 0, build: 12, sword: 0 } } }); expect(depart(back, 'whisper', volunteers(back.town)).trip).not.toBeNull(); assign(back.town);
  });
});
