import { describe, expect, it } from 'vitest';
import { plan as pick } from '../../furrow/rules/solver';
import { checkpoint, restore } from '../save';
import { COMERS, DAWN, DEEDS, FULL, LOTS, MOST, NEIGHBOURS, PLANS, SITES, STORE, SUPPER, TOWER_AT, powerOf, type Kind } from './data';
import { build, draw, newGame, play, plays, type Game } from './game';
import { BELL, answering, assign, beds, begin, bestLot, canBegin, comers, costOf, freeLots, hearing, loadOf, loudness, lotsFor, newTown, placeAt, rest, ring, sites, type Place, type Town } from './town';

const built = (lot: number, kind: Kind): Place => { const { wood, stone, work } = PLANS[kind], need = { wood, stone, work }; return { lot, kind, level: 1, ...need, need, done: true }; };
/** A town with these places standing and everyone sent to work in it. */
const townWith = (places: Place[], more: Partial<Town> = {}): Town => { const town = { ...newTown(3), places, ...more }; assign(town); return town; };
const lotIn = (circle: number, n = 0) => LOTS.flatMap((lot, i) => (lot.ring === circle ? [i] : []))[n];
/** Plays a whole game, placing every plan on the town's own choice of lot. */
function run(game: Game, until: (game: Game) => boolean, most: number, plan = true) {
  let cards = 0;
  while (!until(game) && cards < most) {
    if (plan) for (const kind of [...game.town.offer]) { const lot = bestLot(game.town, kind); if (canBegin(game.town, kind, lot)) game = build(game, kind, lot); }
    const next = plays(game).length ? pick(game, 2, 60) : null;
    game = next ? play(game, next.column, next.seat) : draw(game); cards += next ? 1 : 0;
  }
  return { game, cards };
}

describe('the bell', () => {
  it('reaches one circle further with each step of the streak', () => {
    const town = townWith([]), far = (power: number) => Math.max(...[...hearing(town, loudness(town, power)).heard].filter(i => i !== BELL).map(i => LOTS[i].ring));
    expect([1, 2, 3, 4].map(far)).toEqual([1, 2, 3, 3]);
    expect([0, 3, 4, 8, 9, 15, 16].map(powerOf)).toEqual([1, 1, 2, 2, 3, 3, 4]);
  });
  it('carries further from a taller tower', () => {
    const outer = lotIn(3);
    expect([1, 2, 3].map(bell => hearing(townWith([], { bell }), loudness(townWith([], { bell }), 1)).heard.has(outer))).toEqual([false, false, true]);
  });
  it('is passed on by a chime that hears it, and by the chimes that one wakes', () => {
    // A chime on the first circle, one it can wake further out, and a lot only the second can reach.
    const chain = LOTS.flatMap((lot, a) => (lot.ring !== 1 ? [] : NEIGHBOURS[a].flatMap(b => (LOTS[b].ring !== 2 ? [] : NEIGHBOURS[b].flatMap(c => (LOTS[c].ring === 3 && !NEIGHBOURS[a].includes(c) ? [[a, b, c]] : []))))))[0];
    const [a, b, c] = chain;
    expect(hearing(townWith([built(b, 'chime')]), 1).heard.has(c)).toBe(false);
    const { heard, chimes } = hearing(townWith([built(b, 'chime'), built(a, 'chime')]), 1);
    expect(heard.has(c)).toBe(true); expect(chimes).toEqual([a, b]);
  });
  it('moves everyone in earshot once and nobody else, and the count on the page agrees', () => {
    const near = lotIn(1), far = lotIn(3), town = townWith([built(near, 'garden'), built(far, 'woodlot')]);
    const idle = town.folk.filter(p => p.at < 0).length;
    expect(answering(town, 1)).toBe(2 + idle);
    const { ring: out } = ring(town, 1, 12);
    expect(out.acts.filter(a => a.deed !== 'dance').map(a => a.lot)).toEqual([near, near]);
    expect(out.acts).toHaveLength(2 + idle);
    expect(answering(town, 3)).toBe(4 + idle);
  });
  it('gets more done from each person on gold and prism', () => {
    const town = townWith([built(lotIn(1), 'garden')]);
    expect([1, 2, 3, 4].map(power => ring(town, power, 12).ring.acts.filter(a => a.deed !== 'dance').length)).toEqual([1, 2, 3, 4].map(power => 2 * DEEDS[power]));
  });
  it('leaves the town it was given alone', () => {
    const town = newTown(9), before = JSON.stringify(town);
    ring(town, 4, 12); rest(town, 30); begin(town, 'woodlot', 0);
    expect(JSON.stringify(town)).toBe(before);
  });
});

describe('building', () => {
  it('takes a plan on any free lot, up to three sites, and the tower only on the green', () => {
    let town = newTown(4);
    expect(canBegin(town, 'woodlot', 5)).toBe(false);
    expect(canBegin(town, 'woodlot', BELL)).toBe(false);
    expect(canBegin(town, 'tower', BELL)).toBe(false);
    for (let i = 0; i < SITES; i++) town = begin(town, town.offer[0], freeLots(town)[0]);
    expect(sites(town)).toHaveLength(SITES);
    expect(begin(town, town.offer[0], freeLots(town)[0])).toBe(town);
  });
  it('spends from the store load by load and opens when all is brought and built', () => {
    let town = begin(newTown(4), 'woodlot', 0), used = 0;
    const cost = costOf(newTown(4), 'woodlot');
    for (let i = 0; i < 60 && sites(town).length; i++) { const next = ring(town, 1, 1); used += next.ring.acts.filter(a => a.deed === 'fetch').reduce((n, a) => n + a.n!, 0); town = next.town; }
    expect(placeAt(town, 0)).toMatchObject({ kind: 'woodlot', done: true });
    expect(used).toBe(cost.wood);
  });
  it('never gets stuck without materials: builders look for their own', () => {
    let town = begin({ ...newTown(4), store: { food: 0, wood: 0, stone: 0 } }, 'cottage', 0);
    for (let i = 0; i < 200 && sites(town).length; i++) town = ring(town, 1, 1).town;
    expect(sites(town)).toHaveLength(0);
  });
  it('doubles a garden beside a kitchen', () => {
    const lot = lotIn(1), garden = built(lot, 'garden'), alone = townWith([garden]), helped = townWith([garden, built(NEIGHBOURS[lot][0], 'kitchen')]);
    expect(loadOf(helped, garden)).toBe(loadOf(alone, garden) * 2);
  });
  it('raises a building with the same plan, which stays open meanwhile', () => {
    const lot = lotIn(1), town = { ...townWith([built(lot, 'cottage'), built(lotIn(2), 'chime')]), offer: ['cottage', 'chime'] as Kind[] };
    expect(lotsFor(town, 'cottage')).toContain(lot);
    expect(lotsFor(town, 'chime')).not.toContain(lotIn(2));
    let next = begin(town, 'cottage', lot);
    expect(next.places).toHaveLength(2); expect(placeAt(next, lot)).toMatchObject({ level: 2, done: false });
    expect(beds(next)).toBe(beds(town));
    for (let i = 0; i < 200 && sites(next).length; i++) next = ring(next, 2, 1).town;
    expect(beds(next)).toBe(beds(town) + PLANS.cottage.beds!);
    expect(lotsFor(next, 'cottage')).not.toContain(lot);
  });
  it('raises the bell when the tower is done, and frees the green for the next', () => {
    const { game } = run(checkpoint('tower', 7), g => g.town.bell > 1, 200);
    expect(game.town.bell).toBe(2);
    expect(placeAt(game.town, BELL)).toBeUndefined();
  });
  it('always leaves enough lots for the beds the great bell asks for', () => {
    const taken = Object.values(MOST).reduce((a, b) => a + b, 0);
    expect((LOTS.length - taken) * PLANS.cottage.beds! + 1).toBeGreaterThanOrEqual(TOWER_AT[2]);
  });
  it('begins something by itself when nobody picks a plan', () => {
    const { game } = run(newGame(12), g => g.town.places.length > 4, 200, false);
    expect(game.town.places.length).toBeGreaterThan(4);
  });
});

describe('the day', () => {
  it('ends with supper, and the next card is the next morning', () => {
    const late = { ...newTown(5), minute: 1190 }, night = ring(late, 1, 12);
    expect(night.ring.kind).toBe('dusk');
    expect(night.town).toMatchObject({ night: true, day: 1 });
    expect(late.store.food - night.town.store.food).toBe(night.town.today.ate);
    // The bell can rest all it likes: the night waits for a card.
    expect(rest(night.town, 30).town).toMatchObject({ night: true, minute: night.town.minute });
    const morning = ring(night.town, 1, 12);
    expect(morning.ring.kind).toBe('dawn');
    expect(morning.town).toMatchObject({ night: false, day: 2, minute: DAWN + 12 });
  });
  it('brings newcomers by the best streak, never more than there are beds or food for', () => {
    const base = newTown(5), today = (best: number, short = 0) => ({ ...base.today, best, short }), roomy = { ...base, night: true, store: { food: 90, wood: 0, stone: 0 }, places: [...base.places, built(0, 'cottage'), built(2, 'cottage')] };
    expect([1, 4, 9, 16].map(best => comers({ ...roomy, today: today(best) }))).toEqual(COMERS.slice(1));
    expect(comers({ ...roomy, places: base.places, today: today(16) })).toBe(beds(base) - base.folk.length);
    expect(comers({ ...roomy, store: { food: SUPPER * 2, wood: 0, stone: 0 }, today: today(16) })).toBe(2);
    expect(comers({ ...roomy, today: today(16, 1) })).toBe(0);
    // However many beds there are, the valley fills up.
    expect(beds({ ...roomy, places: LOTS.map((_, i) => ({ ...built(i, 'cottage'), level: 2 })) })).toBe(FULL);
  });
  it('keeps whoever missed supper working at half pace for a day', () => {
    const town = townWith([built(lotIn(1), 'garden')]); town.folk = town.folk.map(p => ({ ...p, hungry: true }));
    let acts = 0, now = town;
    for (let i = 0; i < 8; i++) { const next = ring(now, 1, 1); acts += next.ring.acts.filter(a => a.deed !== 'dance').length; now = next.town; }
    expect(acts).toBe(8);
  });
});

describe('the whole game', () => {
  it('always deals a table that can be played on', () => {
    for (let seed = 1; seed < 30; seed++) { let game = newGame(seed); for (let i = 0; i < 40; i++) { expect(plays(game).length).toBeGreaterThan(0); game = draw(game); } }
  });
  it('keeps every number in bounds and reaches the great bell inside two weeks', () => {
    for (const seed of [11, 402]) {
      const { game, cards } = run(newGame(seed), g => {
        const { town } = g, { store, folk } = town;
        expect(Math.min(store.food, store.wood, store.stone)).toBeGreaterThanOrEqual(0);
        expect(Math.max(store.food, store.wood, store.stone)).toBeLessThanOrEqual(STORE * town.bell);
        expect(new Set(town.places.map(p => p.lot)).size).toBe(town.places.length); expect(town.offer.every(kind => lotsFor(town, kind).length > 0)).toBe(true); expect(folk.length).toBeLessThanOrEqual(FULL);
        expect(folk.every(p => p.at === -1 || !!placeAt(town, p.at))).toBe(true);
        return !!town.sung;
      }, 1200);
      expect(game.town.bell).toBe(3); expect(game.town.day).toBeLessThan(14); expect(cards).toBeGreaterThan(200);
    }
  });
  it('comes back from a save, and turns away a broken one', () => {
    const game = checkpoint('hamlet', 7);
    expect(restore(JSON.stringify(game))).toEqual({ ...game, ring: null });
    // A game from before anyone could leave town goes on where it was.
    const old = JSON.parse(JSON.stringify(game)); old.version = 1; delete old.trip; delete old.beats; delete old.town.relics; delete old.town.cleared; delete old.town.trips; old.town.folk.forEach((p: Record<string, unknown>) => { delete p.calling; delete p.level; delete p.gear; });
    expect(restore(JSON.stringify(old))).toMatchObject({ version: 2, run: game.run, trip: null, town: { day: game.town.day, relics: [], folk: game.town.folk.map(p => ({ name: p.name, coat: p.coat, calling: p.calling, level: 1 })) } });
    for (const broken of [null, '', '{', '{}', JSON.stringify({ ...game, version: 3 }), JSON.stringify({ ...game, town: { ...game.town, bell: 9 } }), JSON.stringify({ ...game, seats: [1] })]) expect(restore(broken)).toBeNull();
  });
});
