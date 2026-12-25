// Who people are: what they love, how good they have become at it, what they wear, who they are close to, and the houses they keep. Pure: no React, no drawing.
import { noise } from '../../hollow/rules/table';
import { AGES, CLOTH, DEFT, DRESSED, FINEST, FRIEND, GOODS, HOUSES, KNOWN_AFTER, LAND, LOVED, LOVES, PLANS, SKILLS, SOONER, STREAK_STEPS, TASTES, isHouse, type Age, type House, type Love } from './data';
import type { Person, Town } from './town';

/** What each kind of person puts on, one step finer at a time. */
export const SETS: Record<Love, { name: string; loves: string }> = {
  food: { name: 'Gardener', loves: 'gardening' }, wood: { name: 'Forester', loves: 'the woods' }, stone: { name: 'Mason', loves: 'stonework' },
  build: { name: 'Builder', loves: 'building' }, care: { name: 'Keeper', loves: 'looking after people' }, roam: { name: 'Adventurer', loves: 'adventure' },
};
export const STEPS_OF_CLOTH = ['Plain', 'Patched', 'Fine', "Master's"] as const;

/** What someone will turn out to love. Nobody knows until they have tried it. */
export function tasteOf(seed: number, id: number): Love {
  if (id < 5) return (['roam', 'stone', 'food', 'wood', 'build'] as const)[id];
  let at = noise(seed ^ 0x51c3, id) * 100;
  return LOVES.find(love => (at -= TASTES[love]) < 0) ?? 'build';
}
/** What someone is doing with their days just now. */
export function jobOf(town: Pick<Town, 'places'>, person: Pick<Person, 'at' | 'builds'>): Love {
  const place = person.builds ? undefined : town.places.find(p => p.lot === person.at);
  return place ? PLANS[place.kind].makes ?? (isHouse(place.kind) ? HOUSES[place.kind].love : 'build') : GOODS.find(good => !person.builds && LAND[good] === person.at) ?? 'build';
}
/** Whoever keeps a house stays there, and does not stand in line. */
export const keeps = (town: Pick<Town, 'places'>, person: Person): House | null => { const place = person.builds || person.away ? undefined : town.places.find(p => p.lot === person.at && p.done); return place && isHouse(place.kind) ? place.kind : null; };
export const keeperOf = (town: Town, kind: House) => town.folk.find(p => keeps(town, p) === kind);
/** How well a house is kept: 0 for none, 1 with someone in it, 2 if they love it, 3 if they are dressed for it too. */
export function keptBy(town: Town, kind: House): 0 | 1 | 2 | 3 {
  if (!town.places.some(p => p.kind === kind && p.done)) return 0;
  const keeper = keeperOf(town, kind);
  return !keeper || !keeper.sure || keeper.love !== HOUSES[kind].love ? 1 : keeper.wears > 1 ? 3 : 2;
}
export const skillOf = (person: Person, love: Love) => SKILLS.filter(n => (person.did[love] ?? 0) >= n).length;
/** Clothes help with the work they were made for. */
export const dressedFor = (person: Person, love: Love) => (person.sure && person.love === love ? person.wears : 0);
/** What someone adds to their work beyond a pair of hands: love, practice, clothes, and a friend beside them. */
export const gift = (town: Town, person: Person, job: Love) => 1 + (person.sure && person.love === job ? LOVED : 0) + DEFT * skillOf(person, job) + DRESSED * dressedFor(person, job) + (person.pal >= 0 && !town.folk[person.pal]?.away ? FRIEND : 0);

/** Fed, doing what they love, and not alone. */
export const contentOf = (town: Town, person: Person) => ((person.hungry ? 0 : 1) + (person.sure && person.love === jobOf(town, person) ? 1 : 0) + (person.pal >= 0 ? 1 : 0)) / 3;
export const morale = (town: Town) => town.folk.reduce((sum, person) => sum + contentOf(town, person), 0) / town.folk.length;

/* ---------- The town grows up ---------- */
export const housesOf = (town: Pick<Town, 'places'>) => town.places.filter(p => p.done && isHouse(p.kind)).length;
export const ageOf = (town: Pick<Town, 'places' | 'folk'>): number => { let age = 0; while (AGES[age + 1] && town.folk.length >= AGES[age + 1].folk && housesOf(town) >= AGES[age + 1].houses) age++; return age; };
export const nextAge = (town: Town): Age | undefined => AGES[ageOf(town) + 1];
/** The houses it knows it wants by now. */
export const wanted = (town: Town): House[] => AGES.slice(0, ageOf(town) + 1).flatMap(age => age.opens);

/* ---------- What the houses do at the table ---------- */
/** The tavern: a broken streak starts again part of the way up. */
export const headStart = (town: Town): number => keptBy(town, 'tavern');
/** The workshop: each reward of a streak comes sooner. */
export const stepsOf = (town: Town): number[] => { const less = SOONER[keptBy(town, 'workshop')]; return STREAK_STEPS.map((step, i) => step - less[i]); };

/* ---------- A day in someone's life ---------- */
export interface Moment { who: number; kind: 'love' | 'skill' | 'dress' | 'pal'; love: Love; /** The step of skill or cloth, or the friend. */ n: number }
/** A shift of practice. The school makes it count for more, and sooner or later someone knows what they were made for. */
export function practise(town: Town, person: Person, love: Love, out: Moment[]) {
  const was = skillOf(person, love);
  person.did = { ...person.did, [love]: (person.did[love] ?? 0) + 1 + keptBy(town, 'school') };
  if (!person.sure && person.love === love && person.did[love]! >= KNOWN_AFTER) { person.sure = true; person.wears = Math.max(1, person.wears); out.push({ who: person.id, kind: 'love', love, n: 1 }); }
  else if (skillOf(person, love) > was) out.push({ who: person.id, kind: 'skill', love, n: skillOf(person, love) });
}
/** People who stand in the same line come to know each other. The tavern brings more of them together of an evening. */
export function befriend(town: Town, out: Moment[]) {
  for (let n = 0; n < 1 + keptBy(town, 'tavern'); n++) {
    const alone = town.folk.filter(p => p.pal < 0 && !p.away), job = (p: Person) => jobOf(town, p);
    const pairs = alone.flatMap((a, i) => alone.slice(i + 1).filter(b => a.id % 2 === b.id % 2).map(b => ({ a, b, at: +(job(a) === job(b)) + +(a.at === b.at) + noise(town.seed ^ 0x6d1, town.day * 97 + a.id * 41 + b.id) })));
    const best = pairs.sort((x, y) => y.at - x.at)[0];
    if (!best) return;
    best.a.pal = best.b.id; best.b.pal = best.a.id; out.push({ who: best.a.id, kind: 'pal', love: best.a.love, n: best.b.id });
  }
}
/** The tailor sees to whoever has waited longest for something finer, as far as the bell has risen. */
export function dress(town: Town, out: Moment[]) {
  for (let n = 0; n < 1 + keptBy(town, 'tailor') && keptBy(town, 'tailor'); n++) {
    const who = town.folk.filter(p => p.sure && !p.away && p.wears < Math.min(FINEST, 1 + town.bell)).sort((a, b) => a.wears - b.wears || a.id - b.id)[0], price = who ? CLOTH * (who.wears + 1) : 0;
    if (!who || town.store.food < price * 2 || town.store.wood < price) return;
    town.store.food -= price; town.store.wood -= price; who.wears++;
    out.push({ who: who.id, kind: 'dress', love: who.love, n: who.wears });
  }
}
/** How well a job would suit someone: what they love first, then something they have not tried for long enough. */
export function suits(person: Person, job: Love) {
  if (person.sure) return person.love === job ? 4 : 0;
  const tried = person.did[job] ?? 0;
  return tried >= KNOWN_AFTER ? -0.5 : tried ? 1.4 : 0.8;
}
