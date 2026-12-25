// What villagers put on once they know what they love: a hat for each kind of work, plain at first and finer later.
import * as THREE from 'three';
import { ball, box, join, ring, rod, tinted } from '../../furrow3d/engine/craft';
import type { Love } from '../rules/data';

const BRASS = '#e6ad3e', FLAT: [number, number, number] = [Math.PI / 2, 0, 0];
const dome = (r: number, hex: string, y = 0, squash = 1) => tinted(new THREE.SphereGeometry(r, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), hex, { scale: [1, squash, 1], move: [0, y, 0], foot: 0.15 });
/** Each stands on y = 0, the crown of the head, and looks along +z. fine: the master's cut, with a trim that catches the light. */
export const HATS: Record<Love, (fine: boolean) => THREE.BufferGeometry> = {
  // A wide straw hat, later with a flower in the band.
  food: fine => join([rod(0.33, 0.35, 0.03, '#e3bd62', { move: [0, 0.03, 0], foot: 0 }, 16), rod(0.15, 0.19, 0.16, '#edcb78', { move: [0, 0.12, 0] }, 12), rod(0.193, 0.198, 0.045, fine ? '#4f7d3a' : '#c4623f', { move: [0, 0.07, 0], foot: 0 }, 12), ...(fine ? [ball(0.065, '#f08aa8', { move: [0.14, 0.11, 0.15] }, 1), ball(0.05, '#fff3dc', { move: [0.05, 0.1, 0.19] }, 1), ball(0.045, '#f6c63c', { move: [0.19, 0.08, 0.07] }, 1)] : [])]),
  // A red knitted cap with a bobble, later with an owl's feather.
  wood: fine => join([dome(0.2, '#b8392f', 0.03, 1.15), ring(0.195, 0.05, '#f1e3c6', { turn: FLAT, move: [0, 0.05, 0] }), ball(0.075, '#f1e3c6', { move: [0, 0.29, 0] }, 1), ...(fine ? [box(0.05, 0.32, 0.02, '#8a6a4a', { turn: [-0.35, 0, -0.35], move: [0.21, 0.24, -0.04] }), box(0.05, 0.08, 0.022, '#f1e3c6', { turn: [-0.35, 0, -0.35], move: [0.265, 0.38, -0.09] })] : [])]),
  // A leather cap with goggles pushed up on it.
  stone: fine => join([dome(0.205, '#7a5a40', 0.02, 0.9), box(0.3, 0.025, 0.14, '#644730', { move: [0, 0.035, 0.2] }), rod(0.208, 0.208, 0.04, '#3f3a3a', { move: [0, 0.08, 0], foot: 0 }, 14), ...[-1, 1].flatMap(s => [ring(0.06, 0.022, fine ? BRASS : '#8f98a6', { move: [s * 0.075, 0.12, 0.19] }), rod(0.05, 0.05, 0.02, '#9fd4e8', { turn: FLAT, move: [s * 0.075, 0.12, 0.185], foot: 0 }, 10)]), ...(fine ? [ball(0.035, BRASS, { move: [0, 0.21, 0] }, 1)] : [])]),
  // A blue cap with a pencil behind the ear, later a brass badge.
  build: fine => join([rod(0.21, 0.19, 0.13, '#3f6fb0', { move: [0, 0.09, 0] }, 14), rod(0.215, 0.215, 0.02, '#4f80c2', { move: [0, 0.165, 0], foot: 0 }, 14), box(0.32, 0.025, 0.15, '#2f558c', { turn: [0.12, 0, 0], move: [0, 0.04, 0.22] }), box(0.03, 0.03, 0.28, '#f0c04a', { turn: [0.1, 0, 0], move: [0.22, 0.08, 0.02] }), ...(fine ? [rod(0.055, 0.055, 0.025, BRASS, { turn: FLAT, move: [0, 0.11, 0.2], foot: 0 }, 10), rod(0.2, 0.2, 0.025, BRASS, { move: [0, 0.05, 0], foot: 0 }, 14)] : [])]),
  // A lilac kerchief with a heart, later a ring of flowers.
  care: fine => join([dome(0.205, '#a98fd6', 0.0, 0.78), box(0.2, 0.03, 0.12, '#8f74c0', { turn: [0.5, 0, 0], move: [0, 0.02, -0.2] }), ...[-1, 1].map(s => box(0.05, 0.16, 0.02, '#8f74c0', { turn: [0.3, 0, s * 0.4], move: [s * 0.05, -0.05, -0.24] })), ...(fine ? Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.283; return ball(0.045, ['#fff3dc', '#f39ab8', '#f6c63c'][i % 3], { move: [Math.sin(a) * 0.195, 0.05, Math.cos(a) * 0.195] }, 1); }) : [ball(0.04, '#f6f0ff', { move: [0, 0.1, 0.17] }, 1)])]),
  // A steel cap for the road, later with a crest and a brass brow.
  roam: fine => join([dome(0.215, fine ? '#c3ccd8' : '#98a2b0', 0.0, 1.05), rod(0.22, 0.225, 0.05, fine ? BRASS : '#6f7a88', { move: [0, 0.025, 0], foot: 0 }, 14), box(0.045, 0.13, 0.03, fine ? BRASS : '#6f7a88', { move: [0, -0.03, 0.215] }), ...(fine ? Array.from({ length: 6 }, (_, i) => ball(0.075, '#c4453a', { scale: [0.6, 1.2, 1], move: [0, 0.27 - Math.abs(i - 1.8) * 0.03, 0.13 - i * 0.075] }, 1)) : [ball(0.04, '#c9d0da', { move: [0, 0.23, 0] }, 1)])]),
};
/** The shirt that goes with it, as a dye. */
export const SHIRTS: Record<Love, [number, number, number]> = { food: [1.25, 1.7, 0.5], wood: [2.4, 0.5, 0.42], stone: [1.7, 1.25, 0.85], build: [0.42, 1.0, 2.3], care: [1.6, 1.1, 2.3], roam: [1.35, 1.5, 1.85] };
