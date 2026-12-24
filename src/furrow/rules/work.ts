// One card, one thing done. The streak decides how well: further steps, more plots, better fish.
import {
  CAST_LUCK, CARD_TIME, CROP, CROPS, DRAW_TIME, FAINT_FEE, FAIR_CARDS, FISH, FOLK_IDS, FOLK, GOODS, HAGGLE, HEARTS, HOME, PACKETS, PASS_OUT, PLOTS, PRICE, RAIN_LUCK, REACH, RIBBONS, RIBBON_AT, SPREAD, STRIDE, WEARY_TIME, isBlocked,
  type Crop, type Good, type Power, type Tile,
} from './data';
import { bagKinds, beside, fallAsleep, gain, gap, has, project, roll, route, sleepHour, stackWorth, steps, type Farm, type Job } from './farm';
import { bestSeed, decide, goal, wantedSeeds } from './brain';

export type Verb = Job | 'walk' | 'cast' | 'reel';
export type Tone = 'good' | 'coin' | 'water' | 'soil' | 'wood' | 'stone' | 'heart' | 'rest' | 'work' | 'miss';
export interface Note { x: number; y: number; text: string; tone: Tone; good?: Good; star?: Power }
/** What one card (or a fresh foundation card) did, for the page to act out. */
export interface Beat { verb: Verb | 'draw'; who: 0 | 1; power: Power; trail: Tile[]; look: Tile; notes: Note[]; say?: string }

const copy = (farm: Farm): Farm => structuredClone(farm);

/** Which verb the next card will be. */
export function nextVerb(farm: Farm): Verb {
  if (farm.asleep) return 'sleep';
  const target = goal(farm, farm.task);
  if (!target) return 'walk';
  if (route(farm.at, target.at).length > REACH) return 'walk';
  return farm.task.job === 'fish' ? (farm.line ? 'reel' : 'cast') : farm.task.job;
}

/** Whoever isn't working keeps close by. */
function follow(farm: Farm, who: 0 | 1, to: Tile) {
  const from = who ? farm.mate ?? to : farm.at;
  if (who) farm.mate = to; else farm.at = to;
  if (!farm.mate) return;
  const other = who ? farm.at : farm.mate;
  if (gap(other, to) <= REACH && gap(other, to) > 0) return;
  const spot = gap(from, to) === 1 ? from : beside(to, steps(other)) ?? to;
  if (who) farm.at = spot; else farm.mate = spot;
}

export function act(before: Farm, power: Power, who: 0 | 1 = 0): { farm: Farm; beat: Beat } {
  const farm = copy(before);
  farm.today.cards++; farm.total.cards++;
  const beat: Beat = { verb: 'walk', who, power, trail: [who && farm.mate ? farm.mate : farm.at], look: farm.at, notes: [] };
  if (farm.asleep) {
    beat.verb = 'sleep'; beat.look = HOME;
    const day = farm.day;
    sleepHour(farm, power);
    beat.notes.push({ x: HOME[0], y: HOME[1], text: 'z'.repeat(power), tone: 'rest', star: power });
    if (farm.day > day) beat.say = farm.rain ? `Day ${farm.day}: rain waters the field` : `Day ${farm.day}`;
    decide(farm);
    return { farm, beat };
  }
  const target = goal(farm, farm.task)!;
  const path = route(farm.at, target.at);
  beat.look = target.look;
  if (path.length > REACH) {
    const went = path.slice(0, STRIDE[power] + (has(farm, 'lanterns') ? 1 : 0));
    beat.trail = [farm.at, ...went];
    farm.mate &&= went[went.length - 2] ?? farm.at;
    farm.at = went[went.length - 1];
    // Hero notices things when a walk is going well.
    if (power > 2 && roll(farm) < 0.3) {
      gain(farm, 'flower', power);
      beat.notes.push({ x: farm.at[0], y: farm.at[1], text: '+1', tone: 'good', good: 'flower', star: power });
    }
  } else {
    beat.trail = [beat.trail[0], target.at];
    follow(farm, farm.mate ? who : 0, target.at);
    beat.verb = nextVerb({ ...before, at: target.at });
    work(farm, power, beat, target.plots);
  }
  pass(farm, CARD_TIME, beat);
  return { farm, beat };
}

/** Turn up new foundation cards: the streak ends, time slips by and energy goes. */
export function breathe(before: Farm): { farm: Farm; beat: Beat } {
  const farm = copy(before);
  farm.today.draws++; farm.total.draws++;
  const beat: Beat = { verb: 'draw', who: 0, power: 1, trail: [farm.at], look: farm.at, notes: [] };
  if (farm.asleep) {
    const day = farm.day;
    sleepHour(farm, 0);
    if (farm.day > day) beat.say = farm.rain ? `Day ${farm.day}: rain waters the field` : `Day ${farm.day}`;
    decide(farm);
    return { farm, beat };
  }
  if (farm.line) {
    farm.line.fight++;
    if (++farm.line.slack > 1) {
      farm.line = null;
      farm.task.done = true;
      beat.notes.push({ x: farm.at[0], y: farm.at[1], text: 'It got away', tone: 'miss' });
    }
  }
  const tired = farm.energy <= 0;
  farm.energy = Math.max(0, farm.energy - 1);
  pass(farm, tired ? WEARY_TIME : DRAW_TIME, beat);
  return { farm, beat };
}

function pass(farm: Farm, minutes: number, beat: Beat) {
  if (farm.asleep) return;
  farm.minute += minutes;
  if (farm.minute >= PASS_OUT) {
    const lost = Math.min(80, Math.round(farm.coins * FAINT_FEE));
    farm.coins -= lost;
    farm.fainted = true;
    fallAsleep(farm);
    beat.say = lost ? `Out cold. ${lost} coins gone` : 'Out cold';
    return;
  }
  decide(farm);
}

function work(farm: Farm, power: Power, beat: Beat, plots: number[]) {
  const note = (at: Tile, text: string, tone: Tone, extra?: Partial<Note>) => beat.notes.push({ x: at[0], y: at[1], text, tone, ...extra });
  const near = (n: number) => plots.slice().sort((a, b) => gap(PLOTS[plots[0]], PLOTS[a]) - gap(PLOTS[plots[0]], PLOTS[b])).slice(0, n);
  switch (farm.task.job) {
    case 'hoe': for (const i of near(SPREAD[power])) { farm.plots[i].tilled = true; farm.plots[i].wet = farm.rain; note(PLOTS[i], '', 'soil'); } return;
    case 'water': for (const i of near(SPREAD[power])) { farm.plots[i].wet = true; note(PLOTS[i], '', 'water'); } return;
    case 'sow': for (const i of near(SPREAD[power])) {
      const crop = CROPS.reduce<Crop | null>((best, c) => (farm.seeds[c] > (best ? farm.seeds[best] : 0) ? c : best), null);
      if (!crop) return;
      farm.seeds[crop]--;
      farm.plots[i] = { ...farm.plots[i], crop, age: 0 };
      note(PLOTS[i], '', 'soil');
    } return;
    case 'pick': {
      const plot = farm.plots[plots[0]], crop = plot.crop!, { nights, again } = CROP[crop];
      gain(farm, crop, power);
      if (again) plot.age = nights - again; else { plot.crop = null; plot.age = 0; }
      note(PLOTS[plots[0]], '+1', 'good', { good: crop, star: power });
      return;
    }
    case 'eggs': { const n = Math.min(farm.eggs, power); farm.eggs -= n; gain(farm, 'egg', power, n); note(beat.look, `+${n}`, 'good', { good: 'egg', star: power }); return; }
    case 'find': farm.finds = farm.finds.filter(t => gap(t, beat.look) > 0); gain(farm, 'flower', power); note(beat.look, '+1', 'good', { good: 'flower', star: power }); return;
    case 'chop': {
      const tree = farm.trees[farm.task.ref];
      tree.hp -= power;
      const wood = 1 + (tree.hp <= 0 ? 2 + power : 0);
      farm.wood += wood;
      note(beat.look, `+${wood}`, 'wood');
      return;
    }
    case 'mine': {
      const rock = farm.rocks[farm.task.ref];
      rock.hp -= power;
      const stone = 1 + (rock.hp <= 0 ? 2 + power : 0);
      farm.stone += stone;
      note(beat.look, `+${stone}`, 'stone');
      if (rock.hp <= 0 && power > 2 && roll(farm) < 0.4) { gain(farm, 'gem', power); note(beat.look, '+1', 'good', { good: 'gem', star: power }); }
      return;
    }
    case 'fish': return fish(farm, power, note);
    case 'sell': {
      const good = bagKinds(farm.bag).sort((a, b) => stackWorth(b, farm.bag[b]!) - stackWorth(a, farm.bag[a]!))[0];
      const coins = Math.round(stackWorth(good, farm.bag[good]!) * HAGGLE[power]);
      delete farm.bag[good];
      farm.coins += coins; farm.today.coins += coins; farm.total.coins += coins;
      note(beat.look, `+${coins}`, 'coin', { good, star: power });
      return;
    }
    case 'buy': {
      const crop = bestSeed(farm)!;
      const n = Math.min(PACKETS[power], wantedSeeds(farm), Math.floor(farm.coins / CROP[crop].seed));
      farm.coins -= n * CROP[crop].seed;
      farm.seeds[crop] += n;
      note(farm.at, `+${n}`, 'work', { good: crop });
      return;
    }
    case 'build': {
      const next = project(farm)!;
      if (farm.site === null) { farm.site = next.work; farm.wood -= next.wood; farm.stone -= next.stone; farm.coins -= next.coins; }
      farm.site -= power;
      if (farm.site > 0) return note(next.spot, '', 'work');
      farm.site = null;
      farm.built.push(next.id);
      beat.say = next.done;
      if (next.id === 'burrow') farm.mate = [next.at[0] - 1, next.at[1]];
      if (next.id === 'arch') farm.fair = { left: FAIR_CARDS, points: 0 };
      return;
    }
    case 'chat': {
      const id = FOLK_IDS[farm.task.ref], friend = farm.folk[id], before = Math.floor(friend.hearts / HEARTS);
      friend.met = true;
      friend.hearts += power;
      note(FOLK[id].spot, '♥'.repeat(power), 'heart');
      if (Math.floor(friend.hearts / HEARTS) > before) beat.say = gift(farm, id);
      return;
    }
    case 'show': {
      const fair = farm.fair!;
      const best = GOODS.filter(good => farm.total.goods[good]).sort((a, b) => PRICE[b] - PRICE[a])[FAIR_CARDS - fair.left] ?? 'turnip';
      // Judged on how well that good was raised all season, and on how well it is shown off now.
      const stars = farm.total.goods[best] ?? [1, 0, 0, 0];
      const raised = Math.round(stars.reduce((n, count, i) => n + count * (i + 1), 0) / stars.reduce((a, b) => a + b, 0)) as Power;
      fair.left--;
      fair.points += power + raised;
      note(beat.look, `+${power + raised}`, 'good', { good: best, star: raised });
      if (fair.left) return;
      const ribbon = Math.max(1, RIBBON_AT.filter(need => fair.points >= need).length - 1);
      farm.ribbon = ribbon; farm.fairDay = farm.day;
      beat.say = `${RIBBONS[ribbon]} ribbon at the spring fair`;
      return;
    }
    case 'sleep': fallAsleep(farm); sleepHour(farm, power); note(HOME, 'z'.repeat(power), 'rest', { star: power });
  }
}

function fish(farm: Farm, power: Power, note: (at: Tile, text: string, tone: Tone, extra?: Partial<Note>) => void) {
  if (!farm.line) {
    const luck = roll(farm) + (power - 1) * CAST_LUCK + (farm.rain ? RAIN_LUCK : 0) - (farm.bites > 0 ? 0 : 1);
    farm.bites = Math.max(0, farm.bites - 1);
    const index = FISH.reduce((best, f, i) => (luck >= f.past ? i : best), 0);
    farm.line = { fish: index, fight: FISH[index].fight, slack: 0 };
    return;
  }
  farm.line.fight -= power;
  if (farm.line.fight > 0) return;
  const { good } = FISH[farm.line.fish];
  gain(farm, good, power);
  note(farm.at, '+1', 'good', { good, star: power });
  farm.line = null;
  farm.task.done = true;
}

function gift(farm: Farm, id: typeof FOLK_IDS[number]): string {
  if (id === 'dem') { farm.wood += 12; return 'Dem brings 12 wood'; }
  if (id === 'riv') { gain(farm, 'moonfish', 3); return 'Riv shares a moonfish'; }
  farm.seeds.starbloom += 2;
  return 'Mochi slips you 2 starbloom seeds';
}

/** The jobs coming up, found by letting the farmer carry on with an ordinary streak. */
export function ahead(farm: Farm, n = 3): { job: Job; ref: number }[] {
  const list = [{ job: farm.task.job, ref: farm.task.ref }];
  let at = farm;
  for (let i = 0; i < 90 && list.length < n && !(at.asleep && at !== farm); i++) {
    at = act(at, 2).farm;
    const last = list[list.length - 1];
    if (at.task.job !== last.job && !at.task.done) list.push({ job: at.task.job, ref: at.task.ref });
  }
  return list;
}
export { isBlocked };
