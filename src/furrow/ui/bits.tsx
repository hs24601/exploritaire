// Art, names and small pieces shared by the map and the tray.
import type { ReactNode } from 'react';
import { CROPS, FOLK, FOLK_IDS, GOODS, STREAK_STEPS, type Good } from '../rules/data';
import { project, type Farm, type Task } from '../rules/farm';
import type { Verb } from '../rules/work';

const BASE = `${import.meta.env.BASE_URL}assets/runtime/`;
/** Names starting with "h:" come from the art set shared with Hollow. */
export const art = (name: string) => (name.startsWith('h:') ? `${BASE}hollow/v1/${name.slice(2)}.webp` : `${BASE}furrow/v1/${name}.webp`);
export const Art = ({ name, className, alt = '', style }: { name: string; className?: string; alt?: string; style?: React.CSSProperties }) =>
  <img src={art(name)} className={className} alt={alt} draggable={false} style={style} />;

export const goodArt = (good: Good) => (([...CROPS] as string[]).includes(good) ? `h:${good}` : good);
export const VERB_ART: Record<Verb, string> = {
  walk: 'boots', hoe: 'hoe', sow: 'packet', water: 'can', pick: 'basket', eggs: 'egg', find: 'flower', sell: 'coin', buy: 'packet', build: 'hammer', chop: 'axe', mine: 'pickaxe', fish: 'rod', cast: 'rod', reel: 'rod', chat: 'heart', show: 'ribbon', sleep: 'moon',
};
const VERB_NAME: Record<Verb, string> = {
  walk: 'Walk', hoe: 'Hoe', sow: 'Sow', water: 'Water', pick: 'Harvest', eggs: 'Collect eggs', find: 'Pick flowers', sell: 'Sell', buy: 'Buy seeds', build: 'Build', chop: 'Chop', mine: 'Mine', fish: 'Fish', cast: 'Cast', reel: 'Reel in', chat: 'Visit', show: 'Spring fair', sleep: 'Sleep',
};
export const verbName = (verb: Verb) => VERB_NAME[verb];
export const taskName = (farm: Farm, task: Pick<Task, 'job' | 'ref'>) =>
  task.job === 'chat' ? `Visit ${FOLK[FOLK_IDS[task.ref]].name}` : task.job === 'build' ? `Build the ${project(farm)?.name.toLowerCase() ?? 'farm'}` : task.job === 'sleep' ? 'Home to bed' : VERB_NAME[task.job];

type Glyph = 'star' | 'sun' | 'night' | 'rain' | 'menu' | 'sound' | 'mute' | 'play' | 'close';
const PATHS: Record<Glyph, ReactNode> = {
  star: <path d="M12 2.6l2.9 6.2 6.7.7-5 4.5 1.5 6.6L12 17.2l-6.1 3.4 1.5-6.6-5-4.5 6.7-.7z" fill="currentColor" />,
  sun: <><circle cx="12" cy="12" r="4.5" fill="currentColor" /><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" /></>,
  night: <path d="M19 15A8 8 0 0 1 9 5a7 7 0 1 0 10 10z" fill="currentColor" />,
  rain: <path d="M7 14a4 4 0 1 1 1-8 5 5 0 0 1 9 2 3 3 0 0 1 0 6zM8 17l-1 3m5-3l-1 3m5-3l-1 3" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  sound: <path d="M4 10v4h4l5 4V6L8 10zM16 9c1.5 2 1.5 4 0 6M18.5 6.5c3 3.5 3 7.5 0 11" />,
  mute: <path d="M4 10v4h4l5 4V6L8 10zM16 10l5 5m0-5l-5 5" />,
  play: <path d="M5 6l6 6-6 6zM13 6l6 6-6 6z" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
};
export const Icon = ({ name, className = '' }: { name: Glyph; className?: string }) => <svg className={`fw-icon ${className}`} viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>;
/** The mark of quality: nothing for plain, then silver, gold and prism. */
export const Star = ({ power }: { power: number }) => (power > 1 ? <Icon name="star" className={`fw-star is-${power}`} /> : null);

export const clock = (minute: number) => {
  const h = Math.floor(minute / 60) % 24, m = minute % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
/** How far along the streak rail a run sits: a third for each star. */
export const railAt = (run: number) => {
  const marks = [0, ...STREAK_STEPS];
  for (let i = 1; i < marks.length; i++) if (run < marks[i]) return ((i - 1) + (run - marks[i - 1]) / (marks[i] - marks[i - 1])) / STREAK_STEPS.length;
  return 1;
};
export const inBag = (farm: Farm) => GOODS.reduce((n, good) => n + (farm.bag[good]?.reduce((a, b) => a + b, 0) ?? 0), 0);
