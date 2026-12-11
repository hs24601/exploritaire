import type { SkyPoint } from '../../stellar/stellarSky';

const RADIUS = 94;
const SIZE = RADIUS * 2;

/** Refract only the patch under the pointer, using bilinear samples for tiny stars. */
export function createStarfieldRefraction(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')!;
  const scratch = document.createElement('canvas');
  scratch.width = scratch.height = SIZE;
  const sample = scratch.getContext('2d', { willReadFrequently: true })!;
  const output = sample.createImageData(SIZE, SIZE);

  return (point: SkyPoint, phase: number, strength = 1) => {
    const x = Math.round(point.x) - RADIUS;
    const y = Math.round(point.y) - RADIUS;
    sample.clearRect(0, 0, SIZE, SIZE);
    sample.drawImage(canvas, -x, -y);
    const source = sample.getImageData(0, 0, SIZE, SIZE).data;
    output.data.set(source);
    for (let row = 1; row < SIZE - 1; row++) {
      for (let col = 1; col < SIZE - 1; col++) {
        const dx = col - RADIUS, dy = row - RADIUS;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance >= RADIUS - 2 || distance < 1) continue;
        const edge = Math.min(1, (RADIUS - 2 - distance) / 32);
        const falloff = edge * edge * (3 - 2 * edge);
        const wave = distance * .115 - phase;
        const radial = Math.sin(wave) * 24 * Math.min(1, distance / 24);
        const drift = Math.sin(phase * .7 + dy * .034) * 8;
        const sx = Math.max(0, Math.min(SIZE - 2, col + (dx / distance * radial + drift) * falloff * strength));
        const sy = Math.max(0, Math.min(SIZE - 2, row + (dy / distance * radial - drift * .65) * falloff * strength));
        const ix = Math.floor(sx), iy = Math.floor(sy);
        const fx = sx - ix, fy = sy - iy;
        const a = (iy * SIZE + ix) * 4;
        const b = a + SIZE * 4;
        const dest = (row * SIZE + col) * 4;
        for (let channel = 0; channel < 3; channel++) {
          const top = source[a + channel] * (1 - fx) + source[a + 4 + channel] * fx;
          const bottom = source[b + channel] * (1 - fx) + source[b + 4 + channel] * fx;
          output.data[dest + channel] = top * (1 - fy) + bottom * fy;
        }
      }
    }
    context.putImageData(output, x, y);
  };
}

/** Small, independently drifting motes with different lifetimes and trails. */
export function createStarfieldMotes(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')!;
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 24;
  const ink = sprite.getContext('2d')!;
  const glow = ink.createRadialGradient(12, 12, 0, 12, 12, 12);
  glow.addColorStop(0, '#fffaff');
  glow.addColorStop(.15, '#eee3ff');
  glow.addColorStop(.36, '#bb9bff66');
  glow.addColorStop(1, '#a17cf100');
  ink.fillStyle = glow;
  ink.fillRect(0, 0, 24, 24);
  const randomMote = (age = 0) => ({
    age, life: .7 + Math.random() * 1.7, angle: Math.random() * Math.PI * 2,
    distance: 8 + Math.random() * 54, phase: Math.random() * 7,
    rise: 10 + Math.random() * 28, size: 5 + Math.random() * 9,
  });
  const motes = Array.from({ length: 12 }, () => randomMote(Math.random()));
  return (at: SkyPoint, elapsed: number) => {
    context.save();
    context.globalCompositeOperation = 'screen';
    for (let i = 0; i < motes.length; i++) {
      let mote = motes[i];
      mote.age += elapsed;
      if (mote.age >= mote.life) mote = motes[i] = randomMote();
      const t = mote.age / mote.life;
      const spread = mote.distance + 18 * t;
      const x = at.x + Math.cos(mote.angle) * spread + Math.sin(mote.phase + t * 5) * 10;
      const y = at.y + Math.sin(mote.angle) * spread - mote.rise * t;
      context.globalAlpha = Math.sin(Math.PI * t) * .85;
      context.drawImage(sprite, x - mote.size / 2, y - mote.size / 2, mote.size, mote.size);
    }
    context.restore();
  };
}
