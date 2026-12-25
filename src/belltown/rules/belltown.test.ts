import { describe, expect, it } from 'vitest';
import { plan as pick } from '../../furrow/rules/solver';
import { checkpoint, restore } from '../save';
import { AGES, CALLS, CARRY, COMERS, DAWN, DRESSED, FAR, FEAT_EACH, FEAT_MOST, FINDS, FORAGE, FRIEND, FULL, HAND, KITCHEN, LOTS, LOVED, MASTER, MOST, NEIGHBOURS, PLANS, PULLS, ROAD_FOLK, SHIFTS, SITES, SKILLS, STEPS, STORE, SUPPER, TALLEST, TIMES, TOWER_AT, TRADES, STREAK_STEPS, powerOf, type Kind, type Trade } from './data';
import { ageOf, keeperOf, keptBy, stepsOf, wanted } from './folk';
import { front } from '../../hollow/rules/table';
import { build, draw, lineUp, newGame, welcome, play, plays, ringOut, settle, tokenOf, wild, work, worthOf, type Game } from './game';
import { BELL, assign, beds, begin, bestLot, canBegin, comers, costOf, crewOf, freeLots, hears, labour, loadsOf, lotsFor, founded, newTown, young, none, placeAt, pullsOf, sites, someone, strengthOf, tradeOf, wildGood, type Mark, type Person, type Place, type Rung, type Tally, type Town } from './town';

/** A game that starts where the opening ends. */
const five = (seed: number) => newGame(seed, founded(seed));
const built = (lot: number, kind: Kind): Place => { const { wood, stone, work } = PLANS[kind], need = { wood, stone, work }; return { lot, kind, level: 1, ...need, need, done: true }; };
/** A town with these places standing and everyone sent to work in it. */
const townWith = (places: Place[], more: Partial<Town> = {}): Town => { const town = { ...founded(3), places, ...more }; assign(town); return town; };
const lotIn = (circle: number, n = 0) => LOTS.flatMap((lot, i) => (lot.ring === circle ? [i] : []))[n];
const shift = (all: Partial<Tally>, crew: number[], no = 0): Rung => ({ no, crew, all: { ...none(), ...all }, left: { ...none(), ...all }, steps: STEPS, whole: STEPS, cards: 10, best: 5 });
/** Works a whole shift off, and hands back every act on the way. */
function through(town: Town, rung: Rung) { const acts = []; while (rung.steps) { const next = labour(town, rung); ({ town, rung } = next); acts.push(...next.ring.acts); } return { town, rung, acts }; }
/** Plays a whole game, placing every plan on the town's own choice of lot. */
function run(game: Game, until: (game: Game) => boolean, most: number, plan = true) {
  let cards = 0;
  while (!until(game) && cards < most) {
    if (plan) for (const kind of [...game.town.offer]) { const lot = bestLot(game.town, kind); if (canBegin(game.town, kind, lot)) game = build(game, kind, lot); }
    if (game.town.calls) { game = welcome(game, game.town.road[0]); continue; }
    if (game.queue.length) { game = work(game); continue; }
    const next = plays(game).length ? pick(game, 2, 60) : null;
    game = next ? play(game, next.column, next.seat) : game.wilds ? wild(game, 0) : draw(game); cards += next ? 1 : 0;
  }
  return { game, cards };
}
/** More stock without the shift running out. */
const turn = (game: Game) => draw({ ...game, shift: { ...game.shift, pulls: 2 } });
const everyone = (town: Town) => town.folk.map(p => p.id);

describe('a shift', () => {
  it('lines up every other villager once there are more than a handful, so the rest can be at work', () => {
    expect(crewOf(founded(3), 0)).toEqual(everyone(founded(3)));
    const town = crowd(9, []), [a, b] = [crewOf(town, 0), crewOf(town, 1)];
    expect([...a, ...b].sort()).toEqual(everyone(town)); expect(a.some(id => b.includes(id))).toBe(false); expect(crewOf(town, 2)).toEqual(a);
  });
  it('loads the cards with the trades of whoever is in line, and nothing else', () => {
    const game = five(7), trades = new Set<Mark>(game.shift.crew.map(id => tradeOf(game.town, game.town.folk[id])));
    expect(new Set(game.shift.loads.map(l => l.trade))).toEqual(trades);
    expect(game.shift.loads.reduce((sum, l) => sum + l.share, 0)).toBeCloseTo(1);
    for (const card of game.table.columns.flat()) { const { trade, n } = tokenOf(game, card.id); expect(trades.has(trade)).toBe(true); expect(n).toBeGreaterThan(0); }
  });
  it('is loaded better by a bell in earshot, a chime or a kitchen next door, and worse by an empty stomach', () => {
    const near = lotIn(1), far = lotIn(3), town = (places: Place[]) => townWith(places), at = (t: Town, lot: number) => strengthOf(t, t.folk.find(p => p.at === lot)!);
    expect(at(town([built(far, 'garden')]), far)).toBe(FAR); expect(at(town([built(near, 'garden')]), near)).toBe(1);
    expect(at(town([built(far, 'garden'), built(NEIGHBOURS[far][0], 'chime')]), far)).toBe(1);
    expect(at(town([built(near, 'garden'), built(NEIGHBOURS[near][0], 'kitchen')]), near)).toBe(KITCHEN);
    const hungry = town([built(near, 'garden')]); hungry.folk = hungry.folk.map(p => ({ ...p, hungry: true })); expect(at(hungry, near)).toBeLessThan(1);
    expect([1, 2, 3].map(bell => hears(townWith([], { bell }), far))).toEqual([false, false, true]);
  });
  it('collects each token as often as the streak counts it', () => {
    let game = five(7);
    for (let i = 0; i < 60; i++) {
      const next = plays(game).length ? pick(game, 3, 90) : null;
      if (!next) { game = draw(game); continue; }
      const cards = game.table.columns[next.column], { trade, n } = tokenOf(game, cards[cards.length - 1].id), after = play(game, next.column, next.seat);
      expect(after.shift.got[trade] - game.shift.got[trade]).toBe(n * TIMES[powerOf(after.run)]); expect(after.town.store).toEqual(game.town.store);
      game = after;
    }
  });
  it('has so many stock cards, and then the bell rings and the next line steps up', () => {
    let game = settle(five(7)); const { whole, crew } = game.shift;
    for (let i = 0; i < whole; i++) { game = draw(game); expect(game.struck).toBe(0); }
    expect(game.shift.pulls).toBe(0); game = draw(game);
    expect(game.struck).toBe(1); expect(game.queue[0].crew).toEqual(crew); expect(game.shift).toMatchObject({ no: 1, cards: 0, got: none() });
  });
  it('turns every token into goods or building, no more and no less', () => {
    const town = townWith([built(lotIn(1), 'garden'), built(lotIn(1, 1), 'woodlot'), built(lotIn(1, 2), 'yard')], { store: { food: 0, wood: 0, stone: 0 }, offer: [] });
    const { town: after, acts, rung } = through(town, shift({ food: 23, wood: 7, stone: 31, build: 9 }, everyone(town)));
    // The third day's step has not come, so nobody has eaten yet, and the work nobody could use is put by.
    expect(after.store).toEqual({ food: 23, wood: 7, stone: 31 }); expect(after.banked).toBe(9); expect(rung.left).toEqual(none());
    expect(acts.filter(a => a.deed === 'haul').reduce((sum, a) => sum + a.n!, 0)).toBe(61);
    expect(acts.every(a => town.folk[a.who])).toBe(true);
  });
  it('sends only its own line to work', () => {
    const town = townWith([built(lotIn(1), 'garden'), built(lotIn(1, 1), 'woodlot')]), crew = crewOf(town, 0);
    expect(through(town, shift({ food: 9, wood: 9 }, crew)).acts.every(a => crew.includes(a.who))).toBe(true);
  });
  it('leaves the town it was given alone', () => {
    const town = founded(9), before = JSON.stringify(town);
    labour(town, shift({ food: 5, build: 5 }, everyone(town))); begin(town, 'woodlot', 0);
    expect(JSON.stringify(town)).toBe(before);
  });
});

describe('a streak', () => {
  /** A table where any card goes, so a streak can be as long as we like. */
  const chain = (game: Game, cards: number) => { for (let i = 0; i < cards; i++) { game = { ...game, seats: [0 as never, game.seats[1]] }; game = play(game, i % 7, 0); } return game; };
  it('counts double, triple, then four times', () => expect([1, 3, 4, 8, 9, 15, 16].map(n => TIMES[powerOf(n)])).toEqual([1, 1, 2, 2, 3, 3, 4]));
  it('brings a wild card, then something new for the town', () => {
    const start = five(5), a = chain(start, STREAK_STEPS[1] - 1), b = chain(start, STREAK_STEPS[1]), c = chain(start, STREAK_STEPS[2]);
    expect([a.wilds, b.wilds]).toEqual([0, 1]); expect(b.gift).toEqual({ kind: 'wild' });
    expect(c.town.found).toHaveLength(1); expect(c.gift).toMatchObject({ kind: 'find', find: c.town.found[0] });
  });
  it('gives no wild card to a streak that used one, and the hand holds only so many', () => {
    const eased = chain(wild({ ...five(5), wilds: 1 }, 0), STREAK_STEPS[1]); expect(eased.wilds).toBe(0);
    expect(chain({ ...five(5), wilds: HAND }, STREAK_STEPS[1]).wilds).toBe(HAND);
  });
  it('goes on over a wild card, which takes any card at all', () => {
    let game = { ...five(5), wilds: 1 }; while (plays(game).length) { const m = pick(game, 2, 40)!; game = play(game, m.column, m.seat); }
    const { run: was } = game, next = wild({ ...game, wilds: 1 }, 0);
    expect(plays(next).length).toBe(7); expect(next.run).toBe(was); expect(play(next, 3, 0).run).toBe(was + 1);
    expect(wild({ ...game, wilds: 0 }, 0).seats).toEqual(game.seats);
  });
  it('turns up a building nobody could plan before, and puts it on the table', () => {
    for (let seed = 1; seed < 30; seed++) { const before = settle(five(seed)); expect(before.town.offer.some(kind => Object.values(FINDS).some(f => f.plan === kind))).toBe(false); const { town, gift } = chain(before, STREAK_STEPS[2]); if (gift?.kind === 'find' && FINDS[gift.find].plan) expect(town.offer).toContain(FINDS[gift.find].plan); }
  });
});

describe('building', () => {
  it('takes a plan on any free lot, up to three sites, and the tower only on the green', () => {
    let town = founded(4);
    expect(canBegin(town, 'woodlot', town.places[0].lot)).toBe(false);
    expect(canBegin(town, 'woodlot', BELL)).toBe(false);
    expect(canBegin(town, 'tower', BELL)).toBe(false);
    for (let i = 0; i < SITES; i++) town = begin(town, town.offer[0], freeLots(town)[0]);
    expect(sites(town)).toHaveLength(SITES);
    expect(begin(town, town.offer[0], freeLots(town)[0])).toBe(town);
  });
  it('spends from the store load by load and opens when all is brought and built', () => {
    const start = { ...begin({ ...founded(4), store: { food: 0, wood: 120, stone: 0 } }, 'woodlot', 0), offer: [] }, cost = costOf(founded(4), 'woodlot'), { town } = through(start, shift({ build: cost.work + Math.ceil(cost.wood / CARRY) + 3 }, everyone(start)));
    expect(placeAt(town, 0)).toMatchObject({ kind: 'woodlot', done: true }); expect(start.store.wood - town.store.wood).toBe(cost.wood);
    // What it did not need is kept for the next site.
    expect(town.banked).toBe(3);
  });
  it('never gets stuck without materials: builders look for their own', () => {
    const start = begin({ ...founded(4), store: { food: 0, wood: 0, stone: 0 } }, 'cottage', 0), { town } = through(start, shift({ build: PLANS.cottage.wood * FORAGE + PLANS.cottage.work + 60 }, everyone(start)));
    expect(sites(town)).toHaveLength(0);
  });
  it('raises a building with the same plan, which stays open meanwhile', () => {
    const lot = lotIn(1), town = { ...townWith([built(lot, 'cottage'), built(lotIn(2), 'chime')]), offer: ['cottage', 'chime'] as Kind[] };
    expect(lotsFor(town, 'cottage')).toContain(lot);
    expect(lotsFor(town, 'chime')).not.toContain(lotIn(2));
    let next = begin(town, 'cottage', lot);
    expect(next.places).toHaveLength(2); expect(placeAt(next, lot)).toMatchObject({ level: 2, done: false });
    expect(beds(next)).toBe(beds(town));
    next = through(next, shift({ build: 600 }, everyone(next))).town;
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
    expect((LOTS.length - taken) * PLANS.cottage.beds! * TALLEST + 1).toBeGreaterThanOrEqual(TOWER_AT[2]);
  });
  it('keeps a lot for every house there can be only one of, however many homes go up', () => {
    let town = founded(1);
    for (let n = 0; n < LOTS.length; n++) { const lot = lotsFor(town, 'cottage').find(l => !placeAt(town, l)); if (lot === undefined) break; town = { ...town, places: [...town.places, { ...town.places[0], lot, level: TALLEST }] }; }
    const single = (Object.keys(MOST) as Kind[]).filter(kind => MOST[kind] === 1);
    expect(freeLots(town).length).toBe(single.length); expect(single.every(kind => lotsFor(town, kind).length > 0)).toBe(true);
  });
  it('begins something by itself when nobody picks a plan', () => {
    const { game } = run(five(12), g => g.town.places.length > 4, 200, false);
    expect(game.town.places.length).toBeGreaterThan(4);
  });
});

/** A town of so many people, all fed and at work. */
const crowd = (n: number, places: Place[], more: Partial<Town> = {}) => { const town = founded(3); while (town.folk.length < n) town.folk.push(someone(town, town.folk.length)); Object.assign(town, { places, ...more }); assign(town, true); return town; };
describe('the opening', () => {
  /** A shift that lasted this many cards in one streak, and the bell after it. */
  const ring = (game: Game, streak: number) => { for (let i = 0; i < streak; i++) { game = { ...game, seats: [0 as never, game.seats[1]] }; game = play(game, i % 7, 0); } return ringOut(settle(game)); };
  const mean = (game: Game) => game.shift.loads.reduce((n, l) => n + l.share * l.n, 0);
  it('begins with Hero alone, one roof to raise, and nobody called yet', () => {
    const game = newGame(7), { town } = game;
    expect(town.folk.map(p => p.name)).toEqual(['Hero']); expect(town).toMatchObject({ places: [], offer: ['cottage'], calls: 0, road: ROAD_FOLK }); expect(mean(game)).toBe(1); expect(game.shift.whole).toBe(PULLS - 1);
    expect(welcome(game, ROAD_FOLK[0])).toBe(game);
    // Marking out the roof turns Hero to it at once.
    expect(game.shift.loads.map(l => l.trade)).toEqual(['wood']); expect(build(game, 'cottage', 0).shift.loads.map(l => l.trade)).toEqual(['build']);
  });
  it('brings someone with every bell, and another for a good streak', () => {
    expect(ring(newGame(7), 3).town.calls).toBe(CALLS[0]); expect(ring(newGame(7), STREAK_STEPS[1]).town.calls).toBe(CALLS[1]);
    expect(ring(newGame(7), STREAK_STEPS[2] + 4).town).toMatchObject({ calls: CALLS[1], found: [] });
  });
  it('puts one more on every card for each who joins, there and then, and keeps what was collected', () => {
    let game = ring(build(newGame(7), 'cottage', 0), STREAK_STEPS[1]); game = play(game, plays(game)[0].column, plays(game)[0].seat);
    const { got } = game.shift, two = welcome(game, 4), three = welcome(two, 1);
    expect([mean(game), mean(two), mean(three)].map(Math.round)).toEqual([1, 2, 3]); expect(three.shift.got).toEqual(got); expect(two.shift.whole).toBe(PULLS); expect(two.shift.pulls).toBe(game.shift.pulls + 1);
    expect(three.town.folk.map(p => p.name)).toEqual(['Hero', 'Juniper', 'Banks']); expect(three.town.folk.map(p => p.id)).toEqual([0, 1, 2]); expect(three.shift.crew).toEqual([0, 1, 2]);
    // Two were called, so the third has to wait for the next bell.
    expect(welcome(three, 2)).toBe(three);
    expect(new Set(three.shift.loads.map(l => l.trade))).toEqual(new Set(['build', 'stone']));
  });
  it('lets in whoever nobody came to meet, so it always comes to an end', () => {
    let game = newGame(7); for (let i = 0; i < 6; i++) game = ringOut(settle(game));
    expect(game.town.folk).toHaveLength(ROAD_FOLK.length + 1); expect(young(game.town)).toBe(false); expect(game.town.offer.length).toBeGreaterThan(1);
  });
  it('is over once all five have a roof, and tells how the work grew', () => {
    const { game } = run(newGame(7), g => g.town.begun > 0, 400);
    expect(game.town.folk).toHaveLength(5); expect(game.town.places.some(p => p.kind === 'cottage' && p.done)).toBe(true);
    const { paces } = game.town; expect(paces[0].hands).toBe(1); expect(paces[paces.length - 1].hands).toBe(5); expect(Math.max(...paces.map(p => p.got))).toBeGreaterThan(paces[0].got * 3);
    const all = founded(5); expect(all).toMatchObject({ begun: 1, road: [], calls: 0 }); expect(all.folk.map(p => tradeOf(all, p)).sort()).toEqual(['build', 'build', 'food', 'stone', 'wood']);
  });
});
describe('people', () => {
  it('find out what they love by doing it, dress for it, and are better at it from then on', () => {
    const lot = lotIn(1), town = crowd(5, [built(lot, 'garden')]), who = town.folk.find(p => p.at === lot)!;
    town.folk = town.folk.map(p => (p.id === who.id ? { ...p, love: 'food' } : p));
    const before = strengthOf(town, town.folk[who.id]), { town: after, rung } = through(town, shift({ food: 6 }, [who.id])), person = after.folk[who.id];
    expect(rung.steps).toBe(0); expect(person).toMatchObject({ sure: true, wears: 1, did: { food: 1 } });
    expect(strengthOf(after, person)).toBeCloseTo(before + LOVED + DRESSED);
  });
  it('move to what they love in the morning, when there is a place for them', () => {
    const [a, b] = [lotIn(1), lotIn(1, 1)], town = crowd(5, [built(a, 'garden'), built(b, 'woodlot')]);
    town.folk = town.folk.map(p => ({ ...p, sure: true, love: p.id < 2 ? 'wood' as const : p.id < 4 ? 'food' as const : 'build' as const, at: p.id < 2 ? a : p.id < 4 ? b : -1 }));
    assign(town); expect(town.folk[0].at).toBe(a);
    assign(town, true); expect(town.folk.slice(0, 4).map(p => p.at)).toEqual([b, b, a, a]);
  });
  it('make friends in their own line, one pair a night, and work better beside them', () => {
    const { town, acts } = through(crowd(5, []), shift({ build: 2 }, [0, 2, 4], SHIFTS - 1)), pair = town.folk.filter(p => p.pal >= 0);
    expect(acts.length).toBeGreaterThan(0); expect(pair).toHaveLength(2); expect(pair[0].pal).toBe(pair[1].id); expect(pair[0].id % 2).toBe(pair[1].id % 2);
    expect(strengthOf(town, pair[0]) - strengthOf(town, { ...pair[0], pal: -1 })).toBeCloseTo(FRIEND);
  });
  it('who keep a house stay there, and it is kept best by someone who loves it', () => {
    const lot = lotIn(1), town = crowd(9, [built(lot, 'tavern')]), keeper = keeperOf(town, 'tavern')!, as = (more: Partial<Person>) => keptBy({ ...town, folk: town.folk.map(p => (p === keeper ? { ...p, ...more } : p)) }, 'tavern');
    expect([...crewOf(town, 0), ...crewOf(town, 1)]).not.toContain(keeper.id); expect(crewOf(town, 0).length + crewOf(town, 1).length).toBe(8);
    expect([as({ sure: false }), as({ sure: true, love: 'care', wears: 1 }), as({ sure: true, love: 'care', wears: 2 })]).toEqual([1, 2, 3]);
    expect(keptBy(town, 'school')).toBe(0);
  });
});

describe('houses', () => {
  const lot = lotIn(1), at = (kind: Kind, more: Partial<Town> = {}): Game => { const game = settle(five(7)), town = crowd(9, [built(lot, kind)], more); return { ...game, town, shift: lineUp(town, 3) }; };
  it('are dreamed of as the town grows up', () => {
    expect(wanted(crowd(5, []))).toEqual([]); expect(wanted(crowd(9, []))).toEqual(AGES[1].opens);
    const village = crowd(14, [built(lotIn(1), 'tavern'), built(lotIn(1, 1), 'tailor')]); expect(AGES[ageOf(village)].name).toBe('Village'); expect(wanted(village)).toContain('school');
  });
  it('change the cards: a head start, sooner rewards, one more stock card, a wild card at dawn', () => {
    expect(draw(at('garden')).run).toBe(0); expect(draw(at('tavern')).run).toBe(1);
    expect(stepsOf(at('workshop').town)[0]).toBe(STREAK_STEPS[0] - 1); expect(pullsOf(at('clinic').town, 0)).toBe(pullsOf(at('garden').town, 0) + 1);
    const night = { ...at('guild', { night: true }), queue: [shift({ food: 1 }, [0])] }; expect(work(night).wilds).toBe(night.wilds + 1);
  });
  it('teach, and dress people more finely', () => {
    const { town } = through(crowd(9, [built(lot, 'school')]), shift({ build: 3 }, [0])); expect(Object.values(town.folk[0].did)).toEqual([2]);
    const shop = crowd(9, [built(lot, 'tailor')], { night: true, store: { food: 300, wood: 200, stone: 0 } }); shop.folk = shop.folk.map(p => (p.id === 2 ? { ...p, sure: true, wears: 1 } : p));
    const { town: next, ring } = labour(shop, shift({}, [0], SHIFTS)); expect(next.folk[2].wears).toBe(2); expect(ring.life.some(m => m.kind === 'dress' && m.who === 2)).toBe(true); expect(next.store.wood).toBeLessThan(200);
  });
});

describe('master cards', () => {
  const lots = [lotIn(1), lotIn(1, 1)];
  /** A game whose line is all masters of one trade, so some of its cards are master cards. */
  const masters = (kind: 'garden' | 'woodlot' | 'yard' | null, trade: Trade): Game => {
    const town = crowd(9, kind ? [built(lots[0], kind)] : []), game = settle(five(7));
    town.folk = town.folk.map(p => ({ ...p, did: { [trade]: SKILLS[MASTER - 1] } }));
    const crew = crewOf(town, 0), loads = loadsOf(town, crew).filter(l => l.trade === trade);
    return { ...game, town, run: 0, shift: { ...lineUp(town, 0), loads: [{ ...loads[0], share: 1 }] } };
  };
  it('come from the skill in the line, and from workplaces that have been raised', () => {
    const plain = crowd(9, [built(lots[0], 'garden')]); expect(loadsOf(plain, [0, 1, 2, 3, 4, 5, 6, 7, 8]).every(l => !l.feats)).toBe(true);
    const raised = crowd(9, [{ ...built(lots[0], 'garden'), level: 2 }]); expect(loadsOf(raised, [0, 1, 2, 3, 4, 5, 6, 7, 8]).find(l => l.trade === 'food')!.feats).toBeCloseTo(FEAT_EACH);
    expect(masters(null, 'build').shift.loads[0].feats).toBe(FEAT_MOST);
  });
  it('pay for playing well', () => {
    const of = (game: Game) => { const id = Array.from({ length: 400 }, (_, i) => i).find(i => { const t = tokenOf(game, i); return t.feat && t.n > 1; })!; return { id, n: tokenOf(game, id).n }; };
    const crop = masters('garden', 'food'), c = of(crop); expect(worthOf(crop, c.id)).toBe(c.n); expect(worthOf({ ...crop, shift: { ...crop.shift, cards: 25 } }, c.id)).toBe(Math.round(c.n * 4));
    const key = masters('yard', 'stone'), k = of(key); expect(worthOf({ ...key, run: 11 }, k.id)).toBe(k.n * 3); expect(worthOf(key, k.id)).toBeLessThan(k.n);
    const joint = masters(null, 'build'), j = of(joint); expect(worthOf(joint, j.id)).toBe(j.n); expect(worthOf({ ...joint, shift: { ...joint.shift, after: 'build' } }, j.id)).toBe(j.n * 2);
  });
  it('fell a trunk onto the next column, and double the card it lands on', () => {
    let game = masters('woodlot', 'wood');
    for (let i = 0; i < 200; i++) {
      const next = plays(game)[0]; if (!next) { game = turn(game); continue; }
      const { id } = front(game.table, next.column)!, under = (front(game.table, next.column + 1) ?? front(game.table, next.column - 1))!.id, was = worthOf(game, under), after = play(game, next.column, next.seat);
      if (tokenOf(game, id).feat) { expect(after.shift.felled).toContain(under); expect(worthOf(after, under)).toBe(was * (game.shift.felled?.includes(under) ? 1 : 2)); return; }
      game = after;
    }
    throw new Error('no trunk came up');
  });
});

describe('the day', () => {
  it('is so many shifts long, ends with supper, and the next bell is the next morning', () => {
    const town = founded(5), noon = through(town, shift({ food: 4 }, everyone(town), 1)), late = through(noon.town, shift({ food: 4 }, everyone(town), SHIFTS - 1));
    expect(noon.town).toMatchObject({ night: false, day: 1 }); expect(late.town).toMatchObject({ night: true, day: 1 });
    expect(noon.town.store.food + 4 - late.town.store.food).toBe(late.town.today.ate);
    const morning = labour(late.town, shift({}, everyone(town), SHIFTS));
    expect(morning.ring.kind).toBe('dawn'); expect(morning.town).toMatchObject({ night: false, day: 2 }); expect(morning.town.minute).toBeLessThan(DAWN + 60);
  });
  it('brings newcomers by the best streak, never more than there are beds or food for', () => {
    const base = founded(5), today = (best: number, short = 0) => ({ ...base.today, best, short }), roomy = { ...base, night: true, store: { food: 600, wood: 0, stone: 0 }, places: [...base.places, built(0, 'cottage'), built(2, 'cottage')] };
    expect([1, 4, 9, 16].map(best => comers({ ...roomy, today: today(best) }))).toEqual(COMERS.slice(1));
    expect(comers({ ...roomy, places: base.places, today: today(16) })).toBe(beds(base) - base.folk.length);
    expect(comers({ ...roomy, store: { food: SUPPER * 2, wood: 0, stone: 0 }, today: today(16) })).toBe(2);
    expect(comers({ ...roomy, today: today(16, 1) })).toBe(0);
    // However many beds there are, the valley fills up.
    expect(beds({ ...roomy, places: LOTS.map((_, i) => ({ ...built(i, 'cottage'), level: 2 })) })).toBe(FULL);
  });
});

describe('the whole game', () => {
  it('always deals a table that can be played on', () => {
    for (let seed = 1; seed < 30; seed++) { let game = five(seed); for (let i = 0; i < 40; i++) { expect(plays(game).length).toBeGreaterThan(0); game = draw(game); } expect(game.struck).toBeGreaterThan(5); }
  });
  it('keeps every number in bounds and reaches the great bell inside two weeks', () => {
    for (const seed of [11, 402]) {
      const { game, cards } = run(five(seed), g => {
        const { town } = g, { store, folk } = town;
        expect(Math.min(store.food, store.wood, store.stone)).toBeGreaterThanOrEqual(0);
        expect(Math.max(store.food, store.wood, store.stone)).toBeLessThanOrEqual(STORE * town.bell);
        expect(new Set(town.places.map(p => p.lot)).size).toBe(town.places.length); expect(town.offer.every(kind => lotsFor(town, kind).length > 0)).toBe(true); expect(folk.length).toBeLessThanOrEqual(FULL);
        expect(folk.every(p => p.at === -1 || !!placeAt(town, p.at) || !!wildGood(p.at))).toBe(true);
        return !!town.sung;
      }, 3000);
      expect(game.town.bell).toBe(3); expect(game.town.day).toBeLessThan(14); expect(cards).toBeGreaterThan(200);
    }
  });
  it('comes back from a save, and turns away a broken one', () => {
    const game = checkpoint('hamlet', 7);
    expect(restore(JSON.stringify(game))).toEqual({ ...game, ring: null, gift: null });
    // Older saves counted in smaller measures: their towns come back whole, with everything in them worth what it was.
    const { store } = game.town, worth = { food: Math.round(store.food * 20 / 3), wood: store.wood * 6, stone: store.stone * 6 }, before = () => { const old = JSON.parse(JSON.stringify(game)); old.version = 6; for (const key of ['road', 'calls', 'paces', 'begun']) delete old.town[key]; return old; };
    const same = restore(JSON.stringify(before()))!; expect(same).toMatchObject({ version: 7, table: game.table, town: { day: game.town.day, store: worth, road: [] } }); expect(same.town.places.map(p => p.need.work)).toEqual(game.town.places.map(p => p.need.work * 4)); expect(ringOut(same).struck).toBe(game.struck + 1);
    // A game from when every card rang the bell goes on in the same town, with a shift lined up.
    const { shift: _, queue: __, wilds: ___, ...old } = before(); old.version = 1; for (const key of ['relics', 'cleared', 'trips', 'found', 'banked']) delete old.town[key]; old.town.folk.forEach((p: Record<string, unknown>) => { delete p.calling; delete p.level; delete p.gear; });
    const back = restore(JSON.stringify(old))!;
    expect(back).toMatchObject({ version: 7, run: 0, queue: [], town: { day: game.town.day, store: worth, folk: game.town.folk.map(p => ({ name: p.name, coat: p.coat, level: 1 })) } });
    expect(back.shift.crew.length).toBeGreaterThan(0); expect(ringOut(back).struck).toBe(1);
    // One from before anyone knew what they loved keeps its town, its cards and whatever is still being worked off.
    const last = { ...before(), queue: JSON.parse(JSON.stringify(ringOut(game).queue)) }; last.version = 3; last.queue.forEach((r: Record<string, unknown>) => { delete r.whole; }); last.town.folk.forEach((p: Record<string, unknown>) => { for (const key of ['love', 'sure', 'did', 'wears', 'pal']) delete p[key]; });
    const kept = restore(JSON.stringify(last))!; expect(kept).toMatchObject({ version: 7, table: last.table }); expect(kept.town.places.map(p => p.lot)).toEqual(game.town.places.map(p => p.lot)); expect(kept.town.folk.every(p => !p.sure && p.pal === -1 && !!p.love)).toBe(true); expect(settle(kept).queue).toEqual([]);
    for (const broken of [null, '', '{', '{}', JSON.stringify({ ...game, version: 8 }), JSON.stringify({ ...game, town: { ...game.town, bell: 9 } }), JSON.stringify({ ...game, seats: [1] })]) expect(restore(broken)).toBeNull();
  });
});
