// What a fight on the road sounds like, made on the spot from filtered hiss and falling tones until there are recordings. Each is told at the moment it is seen.
import { voice } from '../../hollow/ui/sound';
import type { Noise } from '../world/trail';

let hiss: AudioBuffer | null = null;
const last = new Map<Noise, number>();
interface Air { /** Where the filter starts, and where it goes. */ from: number; to: number; length: number; loud: number; kind?: BiquadFilterType; sharp?: number; wait?: number }
function air(audio: AudioContext, { from, to, length, loud, kind = 'bandpass', sharp = 1, wait = 0 }: Air) {
  if (!hiss) { hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate); const data = hiss.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1; }
  const at = audio.currentTime + wait, source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
  source.buffer = hiss; filter.type = kind; filter.Q.value = sharp; filter.frequency.setValueAtTime(from, at); filter.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(0.0001, at); gain.gain.exponentialRampToValueAtTime(loud, at + Math.min(0.02, length * 0.2)); gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(filter).connect(gain).connect(audio.destination); source.start(at, Math.random() * 0.4, length + 0.05);
}
function tone(audio: AudioContext, from: number, to: number, length: number, loud: number, wait = 0, kind: OscillatorType = 'sine') {
  const at = audio.currentTime + wait, source = audio.createOscillator(), gain = audio.createGain();
  source.type = kind; source.frequency.setValueAtTime(from, at); source.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(0.0001, at); gain.gain.exponentialRampToValueAtTime(loud, at + 0.006); gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(gain).connect(audio.destination); source.start(at); source.stop(at + length + 0.02);
}
const MADE: Record<Noise, (audio: AudioContext) => void> = {
  whoosh(a) { air(a, { from: 500, to: 2600, length: 0.17, loud: 0.09, sharp: 1.4 }); },
  strike(a) { air(a, { from: 5200, to: 1400, length: 0.07, loud: 0.16, kind: 'highpass' }); tone(a, 310, 110, 0.1, 0.16, 0, 'triangle'); },
  heavy(a) { air(a, { from: 2600, to: 240, length: 0.26, loud: 0.3, kind: 'lowpass' }); tone(a, 170, 44, 0.34, 0.34); tone(a, 520, 210, 0.09, 0.08, 0, 'square'); },
  flame(a) { air(a, { from: 380, to: 1500, length: 0.3, loud: 0.16, sharp: 0.7 }); tone(a, 120, 70, 0.22, 0.1); },
  art(a) { [392, 587, 784].forEach((f, i) => tone(a, f, f * 1.004, 0.6 - i * 0.08, 0.055, i * 0.045, 'triangle')); air(a, { from: 900, to: 4200, length: 0.4, loud: 0.03 }); },
  mend(a) { [523, 784].forEach((f, i) => tone(a, f, f, 0.5, 0.05, i * 0.08)); },
  hurt(a) { tone(a, 150, 52, 0.24, 0.26, 0, 'triangle'); air(a, { from: 900, to: 200, length: 0.16, loud: 0.2, kind: 'lowpass' }); },
  block(a) { tone(a, 830, 800, 0.2, 0.06, 0, 'triangle'); tone(a, 1247, 1210, 0.16, 0.045, 0, 'triangle'); air(a, { from: 3400, to: 1200, length: 0.06, loud: 0.12 }); },
  break(a) { air(a, { from: 6000, to: 2600, length: 0.3, loud: 0.14, kind: 'highpass' }); [1318, 988, 784].forEach((f, i) => tone(a, f, f * 0.98, 0.3, 0.06, i * 0.05, 'triangle')); tone(a, 120, 46, 0.3, 0.24); },
  fell(a) { tone(a, 105, 38, 0.36, 0.26, 0.04); air(a, { from: 700, to: 160, length: 0.3, loud: 0.16, kind: 'lowpass', wait: 0.03 }); },
};
/** Several of the same at once are one sound. */
export function noise(what: Noise) {
  const audio = voice(); if (!audio) return;
  if (audio.currentTime - (last.get(what) ?? -1) < 0.06) return;
  last.set(what, audio.currentTime); MADE[what](audio);
}
