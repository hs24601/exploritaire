// How much the machine can carry. A computer starts high and gives ground only when frames run late; a phone starts light.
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

/** What the page can say about how it is being drawn, for the menu. */
export const report = { chip: '', full: false, fps: 0, wide: 0, tall: 0 };

/** Shapes are cut coarser on the light build. Set before anything is made. */
export const shape = { coarse: false };

export const onPhone = () => /Android|iPhone|iPad/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches;
/** Asks the graphics chip its name, and whether it can draw into the deep-colour pictures the finishing passes need. */
function chip(): { name: string; deep: boolean } {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return { name: '', deep: false };
  const info = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const deep = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return { name, deep };
}

/** What is fixed when the valley is built. The light build draws once, straight to the screen; the full one draws to a deep-colour picture and finishes it in a dozen passes. */
const FULL = { direct: false, samples: 4, shadows: 2048, mirror: true, corners: true, blades: 118, flowers: 2400, forest: 340, lamps: 4, sharp: 1.35 };
const LIGHT = { direct: true, samples: 0, shadows: 1024, mirror: false, corners: false, blades: 44, flowers: 800, forest: 190, lamps: 1, sharp: 1 };
export type Build = typeof FULL;
export function buildFor(level: Level): Build {
  const { name, deep } = chip(), phone = onPhone(), full = deep && (level === 'high' || (level === 'auto' && !phone));
  report.chip = name; report.full = full; shape.coarse = !full;
  return full ? FULL : phone ? { ...LIGHT, sharp: 1.6 } : LIGHT;
}

/** Steps of ease, from everything to the least: how sharp, how much grass, which passes still run, and how many frames share one set of shadows. */
const STEPS = [
  { sharp: 1, grass: 1, corners: true, mirror: true, shade: 1 }, { sharp: 0.87, grass: 0.85, corners: true, mirror: true, shade: 2 }, { sharp: 0.76, grass: 0.7, corners: true, mirror: true, shade: 2 },
  { sharp: 0.7, grass: 0.55, corners: false, mirror: true, shade: 2 }, { sharp: 0.62, grass: 0.42, corners: false, mirror: false, shade: 3 }, { sharp: 0.52, grass: 0.3, corners: false, mirror: false, shade: 4 },
];
/** steady: this machine was asked for the best it can do, so nothing is given up. */
export function createPace(steady: boolean, first = 0) {
  let step = first, slow = 0, quick = 0, settle = 1.5, tries = 0;
  return {
    get now() { return STEPS[step]; },
    /** Feed it each frame's length in seconds. True when the step changed. */
    frame(dt: number): boolean {
      if (dt < 0.4) report.fps += (1 / dt - report.fps) * Math.min(1, dt * 2);
      if (steady || dt > 0.4) return false;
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
