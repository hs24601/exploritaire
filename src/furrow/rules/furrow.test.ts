import { describe, expect, it } from 'vitest';
import { BANKS, BEDTIME, COOP_AT, ENERGY, FOLK, HOME, PASS_OUT, PLOTS, PROJECTS, ROCKS, SPREAD, STALL, STREAK_STEPS, STRIDE, TREES, WAKE, isBlocked, powerOf } from './data';
import { beside, far, newFarm, planted, route, steps, type Farm } from './farm';
import { decide, goal, options } from './brain';
import { act, ahead, breathe, nextVerb } from './work';
import { draw, newGame, play, plays, type Game } from './game';
import { plan } from './solver';
import { checkpoint, restore } from '../save';

const farm = (change: Partial<Farm> = {}): Farm => ({ ...newFarm(5), ...change });
const until = (at: Farm, stop: (farm: Farm) => boolean, power: 1 | 2 | 3 | 4 = 2) => { let f = at; for (let i = 0; i < 400 && !stop(f); i++) f = act(f, power).farm; return f; };
const sown = (n: number, wet: boolean): Farm => { const f = farm({ seeds: { turnip: 0, berry: 0, pumpkin: 0, starbloom: 0 } }); f.plots = f.plots.map((plot, i) => (i < n ? { tilled: true, crop: 'turnip', age: 0, wet } : plot)); f.task = { job: 'water', ref: 0 }; return f; };

describe('the map', () => {
  it('lets the farmer reach every place there is work', () => {
    const map = steps(HOME);
    const places = [STALL, COOP_AT, ...PLOTS, ...PROJECTS.map(p => p.at), ...BANKS.map(b => b.at), ...Object.values(FOLK).map(f => f.at)];
    for (const place of places) expect(isBlocked(...place) ? -1 : far(map, place), String(place)).toBeGreaterThanOrEqual(0);
    for (const thing of [...TREES, ...ROCKS]) expect(beside(thing, map), String(thing)).not.toBeNull();
  });
  it('walks one tile at a time and never through anything', () => {
    let [x, y] = HOME;
    for (const [nx, ny] of route(HOME, BANKS[2].at)) { expect(Math.max(Math.abs(nx - x), Math.abs(ny - y))).toBe(1); expect(isBlocked(nx, ny)).toBe(false); [x, y] = [nx, ny]; }
    expect([x, y]).toEqual(BANKS[2].at);
  });
});

describe('one card, one thing done', () => {
  it('walks further on a better streak', () => {
    const away = farm({ task: { job: 'chat', ref: 2 } });
    for (const power of [1, 2, 3, 4] as const) {
      const { farm: next, beat } = act(away, power);
      expect(beat.verb).toBe('walk');
      expect(route(HOME, FOLK.riv.at).length - route(next.at, FOLK.riv.at).length).toBe(STRIDE[power]);
    }
  });
  it('waters more plots on a better streak', () => {
    for (const power of [1, 2, 3, 4] as const) expect(act({ ...sown(12, false), at: PLOTS[0] }, power).farm.plots.filter(p => p.wet).length).toBe(SPREAD[power]);
  });
  it('marks what is picked with the quality of the streak', () => {
    const ripe = sown(1, true); ripe.plots[0].age = 9; ripe.at = PLOTS[0]; ripe.task = { job: 'pick', ref: 0 };
    expect(act(ripe, 3).farm.bag.turnip).toEqual([0, 0, 1, 0]);
    expect(act(ripe, 1).farm.bag.turnip).toEqual([1, 0, 0, 0]);
  });
  it('leaves the farm it was given alone', () => {
    const before = farm(), copy = structuredClone(before);
    act(before, 4); breathe(before);
    expect(before).toEqual(copy);
  });
  it('spends an hour of the night on each dream card, and a good one rests more', () => {
    const late = act(farm({ minute: BEDTIME, task: { job: 'sleep', ref: 0 } }), 2).farm;
    expect(late.asleep).toBe(7);
    const morning = until(late, f => !f.asleep, 4);
    expect([morning.day, morning.minute]).toEqual([2, WAKE]);
    expect(morning.full).toBeGreaterThan(until(late, f => !f.asleep, 1).full);
  });
  it('grows watered crops overnight and leaves dry ones', () => {
    for (const wet of [true, false]) {
      const night = { ...sown(4, wet), minute: BEDTIME, task: { job: 'sleep' as const, ref: 0 } };
      expect(until(night, f => f.day > 1).plots.slice(0, 4).map(p => p.age)).toEqual(Array(4).fill(wet ? 1 : 0));
    }
  });
  it('carries the farmer home when the night runs out', () => {
    const { farm: out, beat } = breathe(farm({ minute: PASS_OUT - 20, coins: 200, energy: 0, at: [25, 6] }));
    expect(out.asleep).toBe(4);
    expect(out.at).toEqual(HOME);
    expect(out.coins).toBeLessThan(200);
    expect(beat.say).toContain('Out cold');
  });
});

describe('the farmer decides', () => {
  it('hoes, sows and waters on the first morning without being told', () => {
    const seen = new Set<string>();
    let f = farm();
    while (planted(f) < 8 || f.plots.some(p => p.crop && !p.wet)) { seen.add(nextVerb(f)); f = act(f, 1).farm; }
    expect([...seen].filter(v => v !== 'walk')).toEqual(['hoe', 'sow', 'water']);
  });
  it('goes to bed at bedtime, or when the energy is gone', () => {
    const late = farm({ minute: BEDTIME }), spent = farm({ energy: 0 });
    decide(late); decide(spent);
    expect([late.task.job, spent.task.job]).toEqual(['sleep', 'sleep']);
  });
  it('builds as soon as it can pay', () => {
    const rich = { ...sown(8, true), wood: 60 };
    expect(options(rich)[0].job).toBe('build');
  });
  it('always has something it can do', () => {
    let f = farm();
    for (let i = 0; i < 1500; i++) { f = i % 9 ? act(f, (1 + (i % 4)) as 1).farm : breathe(f).farm; if (!f.asleep) expect(goal(f, f.task), `${f.day} ${f.task.job}`).not.toBeNull(); }
    expect(f.day).toBeGreaterThan(10);
  });
  it('can say what is coming up, starting with the job in hand', () => {
    const f = farm();
    expect(ahead(f).map(t => t.job)).toEqual(['hoe', 'sow', 'water']);
  });
});

describe('the table', () => {
  it('steps up at each star', () => { expect([1, ...STREAK_STEPS].map(powerOf)).toEqual([1, 2, 3, 4]); });
  it('never turns up a dead foundation card', () => {
    let game = newGame(3);
    for (let i = 0; i < 300; i++) { game = draw(game); expect(plays(game).length).toBeGreaterThan(0); }
  });
  it('keeps the streak through bedtime and drops it on a draw', () => {
    let game: Game = { ...newGame(3), run: 6 };
    game = { ...game, farm: { ...game.farm, minute: BEDTIME, task: { job: 'sleep', ref: 0 } } };
    const move = plan(game)!;
    expect(play(game, move.column, move.seat)).toMatchObject({ run: 7, farm: { asleep: 7 } });
    expect(draw(game).run).toBe(0);
    expect(draw(game).farm.energy).toBe(ENERGY - 1);
  });
  it('gives Banks a foundation once his burrow is built', () => {
    let game = newGame(3);
    game = { ...game, farm: { ...game.farm, site: 1, at: PROJECTS[0].at, task: { job: 'build', ref: 0 } } };
    const move = plan(game)!;
    game = play(game, move.column, move.seat);
    expect(game.seats).toHaveLength(2);
    expect(game.farm.mate).not.toBeNull();
  });
  it('survives a save, and refuses a broken one', () => {
    const game = checkpoint('duo', 7);
    expect(game.seats).toHaveLength(2);
    expect(restore(JSON.stringify(game))?.farm).toEqual(game.farm);
    expect(restore('{"version":1}')).toBeNull();
  });
});
