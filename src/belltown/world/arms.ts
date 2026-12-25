// What a party carries: a weapon for each calling, cut from better metal as they find it, and the four marks their cards are loaded with.
import * as THREE from 'three';
import { ball, box, join, ring, rod, tinted } from '../../furrow3d/engine/craft';
import type { Arm, Calling } from '../rules/wilds';

/** Bare, Oak, Copper, Iron, Silver, Gold, Star. */
export const METAL = ['#b08a5c', '#a9743f', '#cf7a45', '#9aa4b2', '#dbe4ef', '#f2bd3f', '#a8d8ff'];
const GRIP = '#6b4527';
const blade = (h: number, w: number, hex: string, y: number) => [box(w, h, 0.035, hex, { move: [0, y + h / 2, 0], foot: 0.05 }), tinted(new THREE.ConeGeometry(w * 0.7, w * 1.3, 4).rotateY(Math.PI / 4).scale(1, 1, 0.26), hex, { move: [0, y + h + w * 0.6, 0], foot: 0 })];
const heater = (w: number, h: number, hex: string, thick = 0.06) => {
  const s = new THREE.Shape(); s.moveTo(-w / 2, h * 0.42); s.quadraticCurveTo(0, h * 0.56, w / 2, h * 0.42); s.quadraticCurveTo(w * 0.52, -h * 0.2, 0, -h * 0.56); s.quadraticCurveTo(-w * 0.52, -h * 0.2, -w / 2, h * 0.42);
  return tinted(new THREE.ExtrudeGeometry(s, { depth: thick, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, -thick / 2), hex, { foot: 0.1 });
};
/** Each is held at y = 0 and stands up from there, its face along +z. */
export const WEAPON: Record<Calling, (tier: number) => THREE.BufferGeometry> = {
  blade: tier => join([...blade(0.5 + Math.min(6, tier) * 0.025, 0.1, METAL[Math.min(6, tier)], 0.12), box(0.26, 0.05, 0.07, tier > 4 ? '#c8463c' : '#8a5a34', { move: [0, 0.11, 0] }), rod(0.022, 0.026, 0.17, GRIP, { move: [0, 0.01, 0] }, 6), ball(0.035, METAL[Math.max(1, Math.min(6, tier))], { move: [0, -0.09, 0] }, 1)]),
  guard: tier => join([heater(0.5, 0.62, tier > 1 ? METAL[Math.min(6, tier)] : '#8f6238').translate(0, 0.16, 0), heater(0.36, 0.46, tier > 3 ? '#b8392f' : tier > 1 ? '#3f6fb0' : '#a9743f', 0.09).translate(0, 0.17, 0), ball(0.06, tier > 1 ? '#f2d58a' : '#d9b27a', { scale: [1, 1, 0.6], move: [0, 0.2, 0.06] }, 1)]),
  herb: tier => join([rod(0.02, 0.026, 0.95, '#8a6238', { move: [0, 0.3, 0] }, 6), ring(0.09, 0.02, '#9a6a3c', { move: [0, 0.84, 0] }, 4.9), ball(0.062, tier > 1 ? METAL[Math.min(6, tier)] : '#9fcf6a', { move: [0, 0.85, 0] }, 1), ball(0.045, '#6fae48', { scale: [1.5, 0.5, 1], move: [0.09, 0.72, 0] }, 1), ball(0.045, '#8ac45e', { scale: [1.5, 0.5, 1], move: [-0.08, 0.66, 0.02] }, 1)]),
  lamp: tier => join([rod(0.018, 0.022, 0.62, GRIP, { move: [0, 0.2, 0] }, 6), box(0.2, 0.025, 0.025, GRIP, { move: [0.08, 0.5, 0] }), rod(0.075, 0.075, 0.03, METAL[Math.max(1, Math.min(6, tier))], { move: [0.17, 0.24, 0] }, 8), rod(0.03, 0.085, 0.06, METAL[Math.max(1, Math.min(6, tier))], { move: [0.17, 0.44, 0] }, 8), rod(0.06, 0.06, 0.15, '#ffd97a', { move: [0.17, 0.335, 0], foot: 0 }, 8), ...[0, 1, 2, 3].map(i => rod(0.007, 0.007, 0.17, METAL[Math.max(1, Math.min(6, tier))], { move: [0.17 + Math.sin(i * 1.571) * 0.068, 0.335, Math.cos(i * 1.571) * 0.068] }, 4))]),
};
const heartShape = () => { const s = new THREE.Shape(); s.moveTo(0, -0.42); s.bezierCurveTo(-0.62, 0.0, -0.46, 0.46, -0.19, 0.4); s.bezierCurveTo(-0.08, 0.38, 0, 0.26, 0, 0.2); s.bezierCurveTo(0, 0.26, 0.08, 0.38, 0.19, 0.4); s.bezierCurveTo(0.46, 0.46, 0.62, 0.0, 0, -0.42); return tinted(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelSize: 0.06, bevelThickness: 0.07, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -0.06), '#e2495f', { foot: 0.3 }); };
const flameShape = (k: number, hex: string, z: number) => { const s = new THREE.Shape(); s.moveTo(0, -0.42); s.bezierCurveTo(-0.44, -0.4, -0.4, 0.02, -0.17, 0.16); s.bezierCurveTo(-0.2, 0.02, -0.12, -0.04, -0.08, -0.02); s.bezierCurveTo(-0.14, 0.26, 0.02, 0.4, 0.1, 0.52); s.bezierCurveTo(0.08, 0.32, 0.4, 0.14, 0.36, -0.14); s.bezierCurveTo(0.34, -0.36, 0.14, -0.42, 0, -0.42); return tinted(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 12 }), hex, { scale: k, move: [0, (k - 1) * 0.4, z], foot: 0 }, 0.03); };
/** Pictures of these go on the cards (tools/belltown-art-playwright.cjs). */
export const MARK: Record<Arm, () => THREE.BufferGeometry> = {
  sword: () => join([...blade(0.62, 0.17, '#dbe4ef', 0), box(0.44, 0.09, 0.12, '#e0a63a', { move: [0, -0.02, 0] }), rod(0.04, 0.045, 0.22, '#8a4a2a', { move: [0, -0.16, 0] }, 8), ball(0.065, '#e0a63a', { move: [0, -0.29, 0] }, 1)]).rotateZ(-0.7),
  shield: () => join([heater(0.86, 1.0, '#e6ad3e', 0.1), heater(0.68, 0.8, '#3f74bd', 0.17), box(0.12, 0.62, 0.05, '#f4e3b4', { move: [0, 0.0, 0.1] }), box(0.5, 0.12, 0.05, '#f4e3b4', { move: [0, 0.1, 0.1] })]),
  heart: () => join([heartShape(), ball(0.07, '#ffd3da', { scale: [1, 1.4, 0.5], turn: [0, 0, 0.5], move: [-0.21, 0.2, 0.13] }, 1)]),
  flame: () => join([flameShape(1, '#ff7a28', -0.05), flameShape(0.62, '#ffd257', 0.06)]),
};
