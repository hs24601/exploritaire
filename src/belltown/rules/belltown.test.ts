import { describe, expect, it } from 'vitest';
import { plan as pick } from '../../furrow/rules/solver';
import { checkpoint, restore } from '../save';
import { COMERS, DAWN, FAR, FINDS, FIND_AT, FULL, HAND, KITCHEN, LOTS, MOST, NEIGHBOURS, PLANS, SHIFTS, SITES, STEPS, STORE, SUPPER, TIMES, TOWER_AT, TRADES, WILD_AT, powerOf, type Kind } from './data';
import { build, draw, newGame, play, plays, ringOut, settle, tokenOf, wild, work, type Game } from './game';
import { BELL, assign, beds, begin, bestLot, canBegin, comers, costOf, crewOf, freeLots, hears, labour, loadsOf, lotsFor, newTown, none, placeAt, sites, strengthOf, tradeOf, type Place, type Rung, type Tally, type Town } from './town';

const built = (lot: number, kind: Kind): Place => { const { wood, stone, work } = PLANS[kind], need = { wood, stone, work }; return { lot, kind, level: 1, ...need, need, done: true }; };
/** A town with these places standing and everyone sent to work in it. */
const townWith = (places: Place[], more: Partial<Town> = {}): Town => { const town = { ...newTown(3), places, ...more }; assign(town); return town; };
const lotIn = (circle: number, n = 0) => LOTS.flatMap((lot, i) => (lot.ring === circle ? [i] : []))[n];
const shift = (all: Partial<Tally>, crew: number[], no = 0): Rung => ({ no, crew, all: { ...none(), ...all }, left: { ...none(), ...all }, steps: STEPS, cards: 10, best: 5 });
/** Works a whole shift off, and hands back every act on the way. */
function through(town: Town, rung: Rung) { const acts = []; while (rung.steps) { const next = labour(town, rung); ({ town, rung } = next); acts.push(...next.ring.acts); } return { town, rung, acts }; }
/** Plays a whole game, placing every plan on the town's own choice of lot. */
function run(game: Game, until: (game: Game) => boolean, most: number, plan = true) {
  let cards = 0;
  while (!until(game) && cards < most) {
    if (plan) for (const kind of [...game.town.offer]) { const lot = bestLot(game.town, kind); if (canBegin(game.town, kind, lot)) game = build(game, kind, lot); }
    if (game.queue.length) { game = work(game); continue; }
    const next = plays(game).length ? pick(game, 2, 60) : null;
    game = next ? play(game, next.column, next.seat) : game.wilds ? wild(game, 0) : draw(game); cards += next ? 1 : 0;
  }
  return { game, cards };
}
const everyone = (town: Town) => town.folk.map(p => p.id);

describe('a shift', () => {
  it('lines up every other villager, so the rest can be at work', () => {
    const town = newTown(3), [a, b] = [crewOf(town, 0), crewOf(town, 1)];
    expect([...a, ...b].sort()).toEqual(everyone(town)); expect(a.some(id => b.includes(id))).toBe(false); expect(crewOf(town, 2)).toEqual(a);
  });
  it('loads the cards with the trades of whoever is in line, and nothing else', () => {
    const game = newGame(7), trades = new Set(game.shift.crew.map(id => tradeOf(game.town, game.town.folk[id])));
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
    let game = newGame(7);
    for (let i = 0; i < 60; i++) {
      const next = plays(game).length ? pick(game, 3, 90) : null;
      if (!next) { game = draw(game); continue; }
      const cards = game.table.columns[next.column], { trade, n } = tokenOf(game, cards[cards.length - 1].id), after = play(game, next.column, next.seat);
      expect(after.shift.got[trade] - game.shift.got[trade]).toBe(n * TIMES[powerOf(after.run)]); expect(after.town.store).toEqual(game.town.store);
      game = after;
    }
  });
  it('has so many stock cards, and then the bell rings and the next line steps up', () => {
    let game = settle(newGame(7)); const { whole, crew } = game.shift;
    for (let i = 0; i < whole; i++) { game = draw(game); expect(game.struck).toBe(0); }
    expect(game.shift.pulls).toBe(0); game = draw(game);
    expect(game.struck).toBe(1); expect(game.queue[0].crew).toEqual(crew); expect(game.shift).toMatchObject({ no: 1, cards: 0, got: none() }); expect(game.shift.crew).not.toEqual(crew);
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
    const town = newTown(9), before = JSON.stringify(town);
    labour(town, shift({ food: 5, build: 5 }, everyone(town))); begin(town, 'woodlot', 0);
    expect(JSON.stringify(town)).toBe(before);
  });
});

describe('a streak', () => {
  /** A table where any card goes, so a streak can be as long as we like. */
  const chain = (game: Game, cards: number) => { for (let i = 0; i < cards; i++) { game = { ...game, seats: [0 as never, game.seats[1]] }; game = play(game, i % 7, 0); } return game; };
  it('counts double, triple, then four times', () => expect([1, 3, 4, 8, 9, 15, 16].map(n => TIMES[powerOf(n)])).toEqual([1, 1, 2, 2, 3, 3, 4]));
  it('brings a wild card, then something new for the town', () => {
    const start = newGame(5), a = chain(start, WILD_AT - 1), b = chain(start, WILD_AT), c = chain(start, FIND_AT);
    expect([a.wilds, b.wilds]).toEqual([0, 1]); expect(b.gift).toEqual({ kind: 'wild' });
    expect(c.town.found).toHaveLength(1); expect(c.gift).toMatchObject({ kind: 'find', find: c.town.found[0] });
  });
  it('gives no wild card to a streak that used one, and the hand holds only so many', () => {
    const eased = chain(wild({ ...newGame(5), wilds: 1 }, 0), WILD_AT); expect(eased.wilds).toBe(0);
    expect(chain({ ...newGame(5), wilds: HAND }, WILD_AT).wilds).toBe(HAND);
  });
  it('goes on over a wild card, which takes any card at all', () => {
    let game = { ...newGame(5), wilds: 1 }; while (plays(game).length) { const m = pick(game, 2, 40)!; game = play(game, m.column, m.seat); }
    const { run: was } = game, next = wild({ ...game, wilds: 1 }, 0);
    expect(plays(next).length).toBe(7); expect(next.run).toBe(was); expect(play(next, 3, 0).run).toBe(was + 1);
    expect(wild({ ...game, wilds: 0 }, 0).seats).toEqual(game.seats);
  });
  it('turns up a building nobody could plan before, and puts it on the table', () => {
    for (let seed = 1; seed < 30; seed++) { const before = settle(newGame(seed)); expect(before.town.offer.some(kind => Object.values(FINDS).some(f => f.plan === kind))).toBe(false); const { town, gift } = chain(before, FIND_AT); if (gift?.kind === 'find' && FINDS[gift.find].plan) expect(town.offer).toContain(FINDS[gift.find].plan); }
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
    const start = { ...begin(newTown(4), 'woodlot', 0), offer: [] }, cost = costOf(newTown(4), 'woodlot'), { town } = through(start, shift({ build: cost.work + cost.wood / 2 + 3 }, everyone(start)));
    expect(placeAt(town, 0)).toMatchObject({ kind: 'woodlot', done: true }); expect(start.store.wood - town.store.wood).toBe(cost.wood);
    // What it did not need is kept for the next site.
    expect(town.banked).toBe(3);
  });
  it('never gets stuck without materials: builders look for their own', () => {
    const start = begin({ ...newTown(4), store: { food: 0, wood: 0, stone: 0 } }, 'cottage', 0), { town } = through(start, shift({ build: 120 }, everyone(start)));
    expect(sites(town)).toHaveLength(0);
  });
  it('raises a building with the same plan, which stays open meanwhile', () => {
    const lot = lotIn(1), town = { ...townWith([built(lot, 'cottage'), built(lotIn(2), 'chime')]), offer: ['cottage', 'chime'] as Kind[] };
    expect(lotsFor(town, 'cottage')).toContain(lot);
    expect(lotsFor(town, 'chime')).not.toContain(lotIn(2));
    let next = begin(town, 'cottage', lot);
    expect(next.places).toHaveLength(2); expect(placeAt(next, lot)).toMatchObject({ level: 2, done: false });
    expect(beds(next)).toBe(beds(town));
    next = through(next, shift({ build: 90 }, everyone(next))).town;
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
  it('is so many shifts long, ends with supper, and the next bell is the next morning', () => {
    const town = newTown(5), noon = through(town, shift({ food: 4 }, everyone(town), 1)), late = through(noon.town, shift({ food: 4 }, everyone(town), SHIFTS - 1));
    expect(noon.town).toMatchObject({ night: false, day: 1 }); expect(late.town).toMatchObject({ night: true, day: 1 });
    expect(noon.town.store.food + 4 - late.town.store.food).toBe(late.town.today.ate);
    const morning = labour(late.town, shift({}, everyone(town), SHIFTS));
    expect(morning.ring.kind).toBe('dawn'); expect(morning.town).toMatchObject({ night: false, day: 2 }); expect(morning.town.minute).toBeLessThan(DAWN + 60);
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
});

describe('the whole game', () => {
  it('always deals a table that can be played on', () => {
    for (let seed = 1; seed < 30; seed++) { let game = newGame(seed); for (let i = 0; i < 40; i++) { expect(plays(game).length).toBeGreaterThan(0); game = draw(game); } expect(game.struck).toBeGreaterThan(5); }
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
      }, 3000);
      expect(game.town.bell).toBe(3); expect(game.town.day).toBeLessThan(14); expect(cards).toBeGreaterThan(200);
    }
  });
  it('comes back from a save, and turns away a broken one', () => {
    const game = checkpoint('hamlet', 7);
    expect(restore(JSON.stringify(game))).toEqual({ ...game, ring: null, gift: null });
    // A game from when every card rang the bell goes on in the same town, with a shift lined up.
    const { shift: _, queue: __, wilds: ___, ...old } = JSON.parse(JSON.stringify(game)); old.version = 1; for (const key of ['relics', 'cleared', 'trips', 'found', 'banked']) delete old.town[key]; old.town.folk.forEach((p: Record<string, unknown>) => { delete p.calling; delete p.level; delete p.gear; });
    const back = restore(JSON.stringify(old))!;
    expect(back).toMatchObject({ version: 3, run: 0, queue: [], town: { day: game.town.day, store: game.town.store, folk: game.town.folk.map(p => ({ name: p.name, coat: p.coat, calling: p.calling, level: 1 })) } });
    expect(back.shift.crew.length).toBeGreaterThan(0); expect(ringOut(back).struck).toBe(1);
    for (const broken of [null, '', '{', '{}', JSON.stringify({ ...game, version: 4 }), JSON.stringify({ ...game, town: { ...game.town, bell: 9 } }), JSON.stringify({ ...game, seats: [1] })]) expect(restore(broken)).toBeNull();
  });
});
