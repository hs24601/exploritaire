// Brush-dabbed foliage, painted once onto small canvases and worn by every tree and bush.
import * as THREE from 'three';
import { stream } from './noise';

/** Grey to white dabs on clear ground; each plant tints them. */
function dabs(size: number, draw: (c: CanvasRenderingContext2D, r: ReturnType<typeof stream>) => void, seed: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  draw(c, stream(seed));
  // Bleed the colour out under the clear parts so edges don't go dark when the picture is made small.
  const image = c.getImageData(0, 0, size, size), d = image.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = d[i + 1] = d[i + 2] = 190; }
  const texture = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), size, size, THREE.RGBAFormat);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}
const grey = (n: number) => `rgb(${n},${n},${n})`;
function leaf(c: CanvasRenderingContext2D, x: number, y: number, angle: number, long: number, wide: number, shade: number) {
  c.save();
  c.translate(x, y); c.rotate(angle);
  c.fillStyle = grey(shade);
  c.beginPath();
  c.moveTo(-long / 2, 0);
  c.quadraticCurveTo(0, -wide, long / 2, 0);
  c.quadraticCurveTo(0, wide, -long / 2, 0);
  c.fill();
  c.restore();
}

export const leafTexture = () => dabs(256, (c, r) => {
  for (let i = 0; i < 74; i++) {
    const a = r.next() * Math.PI * 2, far = Math.sqrt(r.next()) * 92, t = i / 74;
    leaf(c, 128 + Math.cos(a) * far, 128 + Math.sin(a) * far, a + r.between(-0.9, 0.9), r.between(34, 56), r.between(11, 18), 120 + t * 120 + r.between(-14, 14));
  }
}, 3);
export const blossomTexture = () => dabs(256, (c, r) => {
  for (let i = 0; i < 58; i++) {
    const a = r.next() * Math.PI * 2, far = Math.sqrt(r.next()) * 98, x = 128 + Math.cos(a) * far, y = 128 + Math.sin(a) * far, size = r.between(11, 17), turn = r.next() * 6, shade = 165 + (i / 58) * 80;
    for (let p = 0; p < 5; p++) {
      const b = turn + (p / 5) * Math.PI * 2;
      c.fillStyle = grey(shade + r.between(-14, 10));
      c.beginPath(); c.ellipse(x + Math.cos(b) * size * 0.62, y + Math.sin(b) * size * 0.62, size * 0.6, size * 0.46, b, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = grey(shade - 60); c.beginPath(); c.arc(x, y, size * 0.2, 0, 7); c.fill();
  }
}, 5);
/** A drooping bough of needles, stalk at the top of the picture. */
export const needleTexture = () => dabs(256, (c, r) => {
  c.lineCap = 'round';
  for (let layer = 0; layer < 3; layer++) for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 30; i++) {
    const t = i / 30, y = 8 + t * 226, reach = Math.sin(Math.PI * (0.16 + t * 0.8)) * r.between(74, 112) * (1 - layer * 0.18);
    c.strokeStyle = grey(92 + layer * 48 + t * 40 + r.between(-16, 16));
    c.lineWidth = r.between(5, 9);
    c.beginPath(); c.moveTo(128, y); c.quadraticCurveTo(128 + side * reach * 0.6, y + 4, 128 + side * reach, y + r.between(18, 36)); c.stroke();
  }
  c.strokeStyle = grey(110); c.lineWidth = 7; c.beginPath(); c.moveTo(128, 2); c.lineTo(128, 246); c.stroke();
}, 9);
