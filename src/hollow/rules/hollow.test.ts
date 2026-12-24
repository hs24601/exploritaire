import { describe, expect, it } from 'vitest';
import { COLUMNS, dealTable, front, jobsFor, legalPlays, openAlive, take } from './table';
import { CREW, FOOD_PER_KIN, KIN, REACH, type KinId } from './data';
import * as T from './town';
import { drawRoute, foeIn, nextRooms, strikeLane, tick } from './delve';
import * as G from './game';
import { plan } from './solver';
import { checkpoint, restore } from '../save';

const shift = (seed = 42) => G.startShift(G.newGame(seed), 'field', ['hero']);
const fight = (seed = 42) => checkpoint('delve', seed);
const drawUntil = (game: G.Game, stop: (g: G.Game) => boolean) => { for (let i = 0; i < 60 && !stop(game); i++) game = G.draw(game, i % game.bout!.seats.length); return game; };

describe('the table', () => {
  it('deals seven columns of four and refills from the back', () => {
    const table = dealTable(7, 0.3);
    expect(table.columns.map(c => c.length)).toEqual(Array(COLUMNS).fill(4));
    const next = take(table, 2);
    expect(next.table.columns[2]).toHaveLength(4);
    expect(front(next.table, 2)).toEqual(table.columns[2][2]);
    expect(next.table.columns[2][0].id).toBe(table.cursor);
  });
  it('never opens dead', () => {
    for (let seed = 0; seed < 300; seed++) expect(legalPlays(openAlive(dealTable(seed, 0.2), [5, 9]), [5, 9]).length).toBeGreaterThan(0);
  });
  it('frees rooted neighbours, and rooted columns cannot be played', () => {
    const table = { ...dealTable(3, 0.3), bound: [false, true, false, true, false, false, false] };
    expect(legalPlays(table, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]).some(p => p.column === 1)).toBe(false);
    expect(take(table, 2).freed).toEqual([1, 3]);
  });
  it('pays more on every fifth card', () => { expect([1, 4, 5, 6, 10, 20, 40].map(run => jobsFor(run))).toEqual([1, 1, 2, 1, 3, 4, 4]); });
});

describe('a shift', () => {
  it('seats the crew beside the land', () => { expect(shift().bout!.seats.map(s => s.kin)).toEqual(['hero', null]); });
  it('one card is one job at the place behind its column', () => {
    const game = shift(), [move] = G.plays(game), after = G.play(game, move.column, move.seat);
    expect(after.bout!.receipts).toBe(1);
    expect(after.town.plots[move.column]).not.toEqual(game.town.plots[move.column]);
    expect(after.town.plots.filter((plot, i) => plot !== game.town.plots[i])).toHaveLength(1);
  });
  it('drawing costs one stamina, ends the run and never comes up dead', () => {
    for (let seed = 1; seed < 80; seed++) {
      let game = shift(seed);
      for (let guard = 0; guard < 60 && G.plays(game).length; guard++) { const [m] = G.plays(game); game = G.play(game, m.column, m.seat); }
      const before = game.bout!.seats[0].stamina;
      const after = G.draw(game, 1);
      expect(after.bout!.run).toBe(0);
      expect(after.bout!.seats[0].stamina).toBe(before - 1);
      expect(G.plays(after).length).toBeGreaterThan(0);
    }
  });
  it('gives each kin one shift a day, and keeps what stamina is left', () => {
    const game = G.endShift(G.draw(shift(), 0));
    expect(game.town.kin[0]).toMatchObject({ worked: true, stamina: KIN.hero.stamina - 1 });
    expect(G.startShift(game, 'grove', ['hero'])).toBe(game);
    expect(G.startShift(game, 'grove', ['mochi']).shift?.site).toBe('grove');
  });
});

describe('the town', () => {
  it('grows only what was watered, and rich soil gives more', () => {
    const town = T.newTown(1);
    const plots = town.plots.map((plot, i) => (i === 2 ? { ...plot, wet: true, rich: 2 } : plot));
    const next = T.dawn({ ...town, plots }, 1).town;
    expect(next.plots[2]).toMatchObject({ left: 9 });
    expect(next.plots[3]).toMatchObject({ grown: 1, left: 0 });
  });
  it('feeds everyone or sends them to bed hungry, with half their stamina', () => {
    const { town, report } = T.dawn({ ...T.newTown(1), goods: { ...T.emptyGoods(), turnip: FOOD_PER_KIN } }, 1);
    expect(report.hungry).toEqual(['mochi']);
    expect(town.kin.map(k => k.stamina)).toEqual([4, 2]);
  });
  it('pairs of neighbours add appeal', () => {
    const goods = { ...T.emptyGoods(), wood: 60 };
    const town = T.build(T.build({ ...T.newTown(1), goods }, 'campfire', 0), 'bench', 1);
    expect(T.appeal(town)).toBe(6);
    expect(T.combos(town.lots)[0].name).toBe('Hearth');
    expect(T.appeal(T.clear(town, 1))).toBe(2);
  });
  it('a warmed guest moves in once there is a bed', () => {
    let town = T.dawn({ ...T.newTown(1), goods: { ...T.emptyGoods(), turnip: 9, wood: 20 } }, 1).town;
    expect(town.guests[0]?.id).toBe('banks');
    town = T.gift(town, 'banks', 'turnip');
    expect(town.guests[0].hearts).toBe(2);
    expect(T.gift(town, 'banks', 'turnip')).toBe(town);
    town = T.warm(town, 'banks', 9);
    expect(T.welcome(town, 'banks', 1)).toBe(town);
    expect(T.welcome(T.build(town, 'leanto', 0), 'banks', 1).kin).toHaveLength(3);
  });
});

describe('the Underroot', () => {
  it('draws a route where every room leads on', () => {
    for (let seed = 0; seed < 60; seed++) for (const light of [1, 2, 3] as const) {
      const floors = drawRoute(seed, light, false);
      expect(floors).toHaveLength(REACH[light]);
      floors.slice(0, -1).forEach((rooms, i) => rooms.forEach(r => { expect(r.to.length).toBeGreaterThan(0); r.to.forEach(lane => expect(floors[i + 1].some(b => b.lane === lane)).toBe(true)); }));
    }
  });
  it('hits the foe behind the column, and open ground raises guard', () => {
    const { delve } = fight();
    const [foe] = delve!.foes;
    expect(strikeLane(delve!, foe.lanes[0]).delve.foes[0].hp).toBe(foe.hp - 1);
    const open = [0, 1, 2, 3, 4, 5, 6].find(c => foeIn(delve!, c) < 0)!;
    expect(strikeLane(delve!, open).delve.guard).toBe(delve!.guard + 1);
  });
  it('a broken foe takes double and loses its move', () => {
    const game = fight();
    let delve = game.delve!;
    const { lanes, poise, hp, fuse } = delve.foes[0];
    for (let i = 0; i < poise; i++) delve = strikeLane(delve, lanes[0]).delve;
    expect(delve.foes[0]).toMatchObject({ broken: true, hp: hp - poise });
    expect(strikeLane(delve, lanes[0]).amount).toBe(2);
    const after = tick(delve, game.bout!.table, fuse).delve;
    expect(after.hp).toBe(delve.hp);
    expect(after.foes[0]).toMatchObject({ broken: false, poise });
  });
  it('foes act on their count: a card is one beat, a draw three', () => {
    const game = fight();
    const fuse = game.delve!.foes[0].fuse;
    const [m] = G.plays(game);
    expect(G.play(game, m.column, m.seat).delve!.foes[0].fuse).toBe(fuse - 1);
    expect(G.draw(game, 0).delve!.foes[0].fuse).toBe(fuse - 3);
  });
  it('falling halves the pack and leaves the party sore', () => {
    let game = fight();
    game = { ...game, delve: { ...game.delve!, hp: 1, pack: { ...game.delve!.pack, goods: { ...T.emptyGoods(), ember: 5 } } } };
    game = drawUntil(game, g => g.delve!.stage === 'fallen');
    expect(game.delve!.pack.goods.ember).toBe(2);
    const home = G.goHome(game);
    expect(home.morning!.delve!.fell).toBe(true);
    expect(home.town.kin.every(k => k.sore)).toBe(true);
    expect(home.town.goods.ember).toBe(2);
    expect(home.town.day).toBe(game.town.day + 1);
  });
  it('tearing a root loose is how the Old Root is hurt', () => {
    const game = checkpoint('boss', 5);
    const bound = game.bout!.table.bound.map((_, c) => c === 1);
    const ready = { ...game, bout: { ...game.bout!, table: { ...game.bout!.table, bound }, seats: game.bout!.seats.map((s, i) => (i === 0 ? { ...s, rank: (front(game.bout!.table, 0)!.rank % 13 + 1) as 1 } : s)) } };
    const after = G.play(ready, 0, 0);
    expect(after.bout!.table.bound[1]).toBe(false);
    expect(after.delve!.foes[0].hp).toBe(game.delve!.foes[0].hp - 1 - 4);
  });
});

describe('the whole game', () => {
  it('auto only plays cards, and a bot can go down and come home', () => {
    let game = fight(9);
    for (let i = 0; i < 400 && game.delve?.stage === 'fight'; i++) {
      const next = plan(game, 4, 120);
      game = next ? G.play(game, next.play.column, next.play.seat) : G.draw(game, i % 2);
    }
    expect(['spoils', 'fallen']).toContain(game.delve!.stage);
    if (game.delve!.stage === 'spoils') game = G.takeSpoil(game, 0);
    expect(game.delve!.stage === 'fallen' || nextRooms(game.delve!).length > 0).toBe(true);
    game = G.goHome(game);
    expect(game.delve).toBeNull();
    expect(game.morning).not.toBeNull();
  });
  it('light opens the table up, and the Heartwood ends it', () => {
    let game: G.Game = { ...G.newGame(1), town: { ...T.newTown(1), goods: { ...T.emptyGoods(), ember: 28 } } };
    game = G.feedTree(G.feedTree(game));
    expect(game.town.light).toBe(3);
    expect(CREW[game.town.light]).toBe(3);
    expect(G.feedTree(game)).toBe(game);
    expect(G.feedTree({ ...game, town: { ...game.town, heartwood: true } }).town.won).toBe(true);
  });
  it('comes back from a save, and refuses a broken one', () => {
    const game = fight(3);
    expect(restore(JSON.stringify(game))).toEqual({ ...game, fx: [] });
    for (const bad of [null, '', '{', '{}', JSON.stringify({ ...game, bout: null }), JSON.stringify({ ...game, town: { ...game.town, kin: [{ id: 'nobody' as KinId }] } })]) expect(restore(bad)).toBeNull();
  });
});
