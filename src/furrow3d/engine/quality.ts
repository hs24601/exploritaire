// How much the machine can carry. Starts high and gives ground only when frames run late.
export type Level = 'auto' | 'high' | 'low';
const KEY = 'exploritaire.furrow3d.quality';
export const LEVELS: Level[] = ['auto', 'high', 'low'];
export function readLevel(): Level {
  const asked = new URLSearchParams(location.search).get('fx') as Level | null;
  if (asked && LEVELS.includes(asked)) return asked;
  try { const kept = localStorage.getItem(KEY) as Level | null; if (kept && LEVELS.includes(kept)) return kept; } catch { /* Private windows may refuse storage. */ }
  return 'auto';
}
export function keepLevel(level: Level) { try { localStorage.setItem(KEY, level); } catch { /* It still applies until the page closes. */ } }

/** What is fixed when the valley is built. */
export const buildFor = (level: Level) => (level === 'low'
  ? { samples: 0, shadows: 1024, mirror: false, corners: false, blades: 48, flowers: 900, forest: 210, lamps: 2, sharp: 1 }
  : { samples: 4, shadows: 2048, mirror: true, corners: true, blades: 118, flowers: 2400, forest: 340, lamps: 4, sharp: 1.35 });

/** Steps of ease, from everything to the least: how sharp, how much grass, which passes still run, and how many frames share one set of shadows. */
const STEPS = [
  { sharp: 1, grass: 1, corners: true, mirror: true, shade: 1 }, { sharp: 0.87, grass: 0.85, corners: true, mirror: true, shade: 2 }, { sharp: 0.76, grass: 0.7, corners: true, mirror: true, shade: 2 },
  { sharp: 0.7, grass: 0.55, corners: false, mirror: true, shade: 2 }, { sharp: 0.62, grass: 0.42, corners: false, mirror: false, shade: 3 }, { sharp: 0.52, grass: 0.3, corners: false, mirror: false, shade: 4 },
];
export function createPace(level: Level) {
  let step = 0, slow = 0, quick = 0, settle = 1.5, tries = 0;
  return {
    get now() { return STEPS[step]; },
    /** Feed it each frame's length in seconds. True when the step changed. */
    frame(dt: number): boolean {
      if (level === 'high' || dt > 0.4) return false;
      if ((settle -= dt) > 0) return false;
      slow = dt > 1 / 48 ? slow + dt : Math.max(0, slow - dt * 0.7);
      quick = dt < 1 / 56 ? quick + dt : 0;
      if (slow > 0.9 && step < STEPS.length - 1) { step++; tries++; slow = quick = 0; settle = 1; return true; }
      // Only climb back while it hasn't proved too much before.
      if (quick > 12 && step > 0 && tries < 4) { step--; slow = quick = 0; settle = 1; return true; }
      return false;
    },
  };
}
