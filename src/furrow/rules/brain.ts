// The farmer's own head. It weighs every job on the farm by what it earns for each card it will take,
// walking included, and gets on with the best one. The player never picks a job.
import {
  BANKS, BEDTIME, CARD_TIME, COOP_AT, CROP, CROPS, FOLK, FOLK_IDS, HOME, PLOTS, PRICE, PROJECTS, REACH, ROCKS, STALL, TREES,
  type Crop, type Tile,
} from './data';
import { affords, bagKinds, bagWorth, beside, far, gap, has, isRipe, planted, project, seedCount, steps, type Farm, type Job, type Task } from './farm';

export interface Goal { at: Tile; look: Tile; left: number; plots: number[] }

const nearest = (map: Int16Array, tiles: Tile[]) => tiles.reduce<Tile | null>((best, tile) => (far(map, tile) >= 0 && (!best || far(map, tile) < far(map, best)) ? tile : best), null);
const plotsFor = (farm: Farm, job: Job): number[] => {
  const which = farm.plots.flatMap((plot, i) => {
    const fits = job === 'pick' ? isRipe(plot) : job === 'water' ? !!plot.crop && !plot.wet && !isRipe(plot) : job === 'sow' ? plot.tilled && !plot.crop : !plot.tilled;
    return fits ? [i] : [];
  });
  const by = (i: number) => gap(farm.at, PLOTS[i]) * 100 + i;
  which.sort((a, b) => by(a) - by(b));
  if (job === 'sow') return which.slice(0, seedCount(farm));
  if (job === 'hoe') return which.slice(0, Math.max(0, seedCount(farm) - farm.plots.filter(plot => plot.tilled && !plot.crop).length));
  return which;
};

/** Where a task happens and how much of it is left, or null when there is nothing more to do there. */
export function goal(farm: Farm, { job, ref, done }: Task, map = steps(farm.at)): Goal | null {
  if (done) return null;
  const one = (at: Tile | null, look: Tile, left: number): Goal | null => (at && left > 0 ? { at, look, left, plots: [] } : null);
  switch (job) {
    case 'pick': case 'water': case 'sow': case 'hoe': {
      const plots = plotsFor(farm, job);
      return plots.length ? { at: PLOTS[plots[0]], look: PLOTS[plots[0]], left: plots.length, plots } : null;
    }
    case 'eggs': return one(COOP_AT, COOP_AT, farm.eggs);
    case 'find': { const at = nearest(map, farm.finds); return at && one(at, at, farm.finds.length); }
    case 'sell': return one(STALL, FOLK.mochi.spot, bagKinds(farm.bag).length);
    case 'buy': return one(STALL, FOLK.mochi.spot, wantedSeeds(farm));
    case 'build': { const next = project(farm); return next && (farm.site !== null || affords(farm, next)) ? one(next.at, next.spot, farm.site ?? next.work) : null; }
    case 'chop': return one(beside(TREES[ref], map), TREES[ref], farm.trees[ref].hp);
    case 'mine': return one(beside(ROCKS[ref], map), ROCKS[ref], farm.rocks[ref].hp);
    case 'fish': return one(BANKS[ref].at, BANKS[ref].float, farm.line?.fight ?? 1);
    case 'chat': return one(FOLK[FOLK_IDS[ref]].at, FOLK[FOLK_IDS[ref]].spot, farm.folk[FOLK_IDS[ref]].met ? 0 : 1);
    case 'show': return one(PROJECTS[5].at, PROJECTS[5].spot, farm.fair?.left ?? 0);
    case 'sleep': return one(HOME, HOME, farm.asleep || 8);
  }
}

/* ---------- Shopping ---------- */
/** How much of the field this farmer can keep up with. It grows as the days pass and help arrives. */
export const fieldWanted = (farm: Farm) => Math.min(PLOTS.length, 8 + (farm.day - 1) * 2 + (farm.mate ? 4 : 0));

/** Best seed for the money: profit a night, less for a crop the field is already full of. */
export function bestSeed(farm: Farm): Crop | null {
  const need = Math.max(1, fieldWanted(farm) - planted(farm) - seedCount(farm));
  const budget = Math.max(CROP.turnip.seed, (farm.coins / need) * 1.8);
  let best: Crop | null = null, top = 0;
  for (const crop of CROPS) {
    const { nights, again, seed, from } = CROP[crop];
    if (farm.day < from || seed > farm.coins || seed > budget) continue;
    const pickings = again ? 4 : 1;
    const share = (farm.plots.filter(plot => plot.crop === crop).length + farm.seeds[crop]) / fieldWanted(farm);
    const worth = ((PRICE[crop] * pickings - seed) / (nights + (again ?? 0) * (pickings - 1))) * (1.15 - share);
    if (worth > top) { top = worth; best = crop; }
  }
  return best;
}
export const wantedSeeds = (farm: Farm) => (bestSeed(farm) ? Math.max(0, fieldWanted(farm) - planted(farm) - seedCount(farm)) : 0);

/* ---------- Deciding ---------- */
/** Cards a typical stretch of play needs to cover some ground. */
const walkCards = (d: number) => (d <= REACH ? 0 : Math.ceil((d - REACH) / 3.6));

export interface Option extends Task { score: number }
export function options(farm: Farm): Option[] {
  const map = steps(farm.at);
  const list: Option[] = [];
  const next = project(farm);
  const lacking = (what: 'wood' | 'stone' | 'coins') => (next && farm.site === null ? Math.max(0, next[what] - farm[what]) : 0);
  const add = (job: Job, ref: number, worth: number, cards: number) => {
    const target = goal(farm, { job, ref }, map);
    if (!target) return;
    const d = far(map, target.at);
    if (d >= 0) list.push({ job, ref, score: worth / (walkCards(d) + cards) });
  };
  const count = (job: Job) => plotsFor(farm, job).length;
  const worthOf = (crop: Crop | null) => (crop ? PRICE[crop] : 0);

  const ripe = plotsFor(farm, 'pick');
  if (ripe.length) add('pick', 0, ripe.reduce((n, i) => n + 12 + worthOf(farm.plots[i].crop), 0), ripe.length);
  add('water', 0, count('water') * 13, count('water') / 1.7);
  add('sow', 0, count('sow') * 12, count('sow') / 1.7);
  add('hoe', 0, count('hoe') * 10, count('hoe') / 1.7);
  add('eggs', 0, farm.eggs * PRICE.egg, Math.max(1, farm.eggs / 1.7));
  add('find', 0, PRICE.flower * 1.3, 1);

  const bag = bagWorth(farm.bag), short = lacking('coins') > 0, seeds = farm.coins < 40 && wantedSeeds({ ...farm, coins: 999 }) > 0;
  if (bag >= (seeds ? 15 : 40 + farm.day * 15)) add('sell', 0, bag * (seeds ? 0.9 : short ? 0.5 : 0.25), bagKinds(farm.bag).length);
  const want = wantedSeeds(farm);
  if (want) add('buy', 0, want * 11, 1 + want / 4);
  if (next) add('build', 0, 90 + next.work * 14, next.work / 1.7);

  // Wood and stone matter most while the next building waits on them; after that a modest pile will do.
  const later = PROJECTS.filter(p => !has(farm, p.id)).slice(0, 2);
  const stock = (what: 'wood' | 'stone') => later.reduce((n, p) => n + p[what], 0);
  const tree = nearest(map, TREES.flatMap((t, i) => (farm.trees[i].hp > 0 ? [beside(t, map)] : [])).filter(t => !!t) as Tile[]);
  const treeAt = tree && TREES.findIndex((t, i) => farm.trees[i].hp > 0 && gap(t, tree) <= 1);
  if (treeAt !== null && treeAt >= 0) add('chop', treeAt, 5 * (lacking('wood') ? 9 : farm.wood < stock('wood') ? 4 : 1), 2.6);
  const rock = nearest(map, ROCKS.flatMap((t, i) => (farm.rocks[i].hp > 0 ? [beside(t, map)] : [])).filter(t => !!t) as Tile[]);
  const rockAt = rock && ROCKS.findIndex((t, i) => farm.rocks[i].hp > 0 && gap(t, rock) <= 1);
  if (rockAt !== null && rockAt >= 0) add('mine', rockAt, 4 * (lacking('stone') ? 10 : farm.stone < stock('stone') ? 4.5 : 1.5), 2.2);

  // The pond is good for a few fish a day; after that it is only somewhere to sit.
  const catchWorth = (farm.bites > 0 ? PRICE.perch * 1.5 : 3) * (short || seeds ? 1.3 : 1);
  BANKS.forEach((_, i) => add('fish', i, catchWorth, 3.2));
  FOLK_IDS.forEach((id, i) => { if (far(map, FOLK[id].at) <= 6) add('chat', i, 17, 1); });
  return list.sort((a, b) => b.score - a.score);
}

/** Time to turn in: late enough that the walk home ends at bedtime, or out of energy. */
export function shouldSleep(farm: Farm): boolean {
  if (farm.fair && farm.fair.left) return false;
  if (farm.line && farm.minute < BEDTIME + 40) return false;
  const home = walkCards(far(steps(farm.at), HOME)) * CARD_TIME * 1.4;
  return farm.energy <= 0 || farm.minute + home >= BEDTIME;
}

/** Pick the next thing to do, unless the current one still has something left in it. */
export function decide(farm: Farm) {
  if (farm.asleep) return;
  if (farm.fair?.left && farm.minute >= 17 * 60 && !farm.line) { farm.task = { job: 'show', ref: 0 }; return; }
  // Once the day is called, it stays called.
  if (farm.task.job === 'sleep' && !farm.task.done) return;
  if (shouldSleep(farm)) { farm.task = { job: 'sleep', ref: 0 }; return; }
  if (farm.task.job !== 'sleep' && goal(farm, farm.task)) return;
  const [best] = options(farm);
  farm.task = best ? { job: best.job, ref: best.ref } : { job: 'fish', ref: 0 };
}
