// A handful of synthesized notes: a run climbs a pentatonic scale, so a long one plays itself a tune.
const SCALE = [0, 2, 4, 7, 9];
const KEY = 'exploritaire.hollow.mute';
let audio: AudioContext | null = null;
let muted = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();

export const isMuted = () => muted;
export function setMuted(next: boolean) { muted = next; try { localStorage.setItem(KEY, next ? '1' : '0'); } catch { /* not kept */ } }

function note(freq: number, at: number, length: number, gain: number, type: OscillatorType = 'triangle') {
  const ctx = audio!;
  const osc = ctx.createOscillator(), amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(0, at);
  amp.gain.linearRampToValueAtTime(gain, at + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + length + 0.02);
}
const ready = () => {
  if (muted) return false;
  try { audio ??= new AudioContext(); } catch { return false; }
  if (audio.state === 'suspended') void audio.resume();
  return true;
};
const pitch = (step: number) => 262 * 2 ** ((SCALE[step % 5] + 12 * Math.floor(step / 5)) / 12);

/** The page's one voice, for sounds made elsewhere. Null while it is muted or nobody has touched the page yet. */
export const voice = () => (ready() ? audio : null);

export const sound = {
  card(run: number, flourish: boolean) {
    if (!ready()) return;
    const now = audio!.currentTime, step = Math.min(run - 1, 14);
    note(pitch(step), now, 0.32, 0.09);
    if (flourish) [2, 4, 7].forEach((up, i) => note(pitch(step + up), now + 0.05 * (i + 1), 0.5, 0.06));
  },
  /** Three notes on a horn: the party is off. */
  horn() { if (ready()) [[196, 0, 0.3], [262, 0.2, 0.3], [392, 0.4, 0.75]].forEach(([freq, wait, length]) => { note(freq, audio!.currentTime + wait, length, 0.06, 'sawtooth'); note(freq / 2, audio!.currentTime + wait, length, 0.05); }); },
  strike(hard: boolean) { if (ready()) { note(hard ? 150 : 210, audio!.currentTime, 0.14, 0.07, 'square'); note(hard ? 96 : 340, audio!.currentTime + 0.02, 0.12, 0.05); } },
  draw() { if (ready()) { note(196, audio!.currentTime, 0.16, 0.05, 'sine'); note(147, audio!.currentTime + 0.05, 0.2, 0.05, 'sine'); } },
  hurt() { if (ready()) { note(82, audio!.currentTime, 0.3, 0.16, 'sawtooth'); note(61, audio!.currentTime + 0.04, 0.35, 0.14, 'square'); } },
  build() { if (ready()) [0, 2, 4].forEach((step, i) => note(pitch(step), audio!.currentTime + i * 0.07, 0.3, 0.08)); },
  /** One great stroke of a bell, a moment after it is let go. A better streak rings deeper and longer. */
  toll(power: number, wait = 0) {
    if (!ready()) return;
    const at = audio!.currentTime + wait, low = [220, 196, 165, 147][power - 1];
    [[0.5, 1.3], [1, 1], [1.19, 0.6], [1.5, 0.4], [2, 0.5], [2.66, 0.25], [4, 0.12]].forEach(([part, much]) => note(low * part, at, (2.2 + power * 0.7) / Math.sqrt(part), 0.085 * much, 'sine'));
    note(low * 5.4, at, 0.12, 0.04);
  },
  glad() { if (ready()) [4, 5, 7, 9].forEach((step, i) => note(pitch(step), audio!.currentTime + i * 0.09, 0.5, 0.07)); },
};
