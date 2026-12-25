// The painted kin, each a pack of its own (../packs): which picture shows someone, and how big to draw it. A new drawing is a new folder and one line here.
import { markOf, show, uvOf, type Pose, type Sheet } from '../../studioKit';
import banksPicture from '../packs/banks-walk/banks-walk.webp';
import banks from '../packs/banks-walk/pack.json';
import heroPicture from '../packs/hero-even/hero-even.webp';
import hero from '../packs/hero-even/pack.json';

export interface Kin { picture: string; sheet: Sheet; /** How high the whole card is, in metres, and how far its foot is from its lower edge. */ card: number; sole: number }
const kin = (picture: string, made: unknown): Kin => { const sheet = made as Sheet, card = sheet.metres! * sheet.cell[1] / sheet.tall!; return { picture, sheet, card, sole: card * (1 - sheet.ground[1]) }; };
export const DOG = kin(heroPicture, hero), CAT = kin(banksPicture, banks);

const NOWHERE = [0, 0] as const;
/** Which part of the texture to show, for someone facing this way against the way to the viewer. Written into a list of four, where three.js wants its V upside down.
 *  Tells where the top of the head is in that picture, for what they wear: metres across the card, and up from the feet. */
export function frameOf({ sheet, card }: Kin, pose: Pose, angle: number, out: { setXYZW(at: number, x: number, y: number, z: number, w: number): unknown }, at: number): readonly [across: number, up: number] {
  const cell = show(sheet, pose, angle), [x, y, w, h] = uvOf(sheet, cell), [across, high] = markOf(sheet, cell, 'head') ?? NOWHERE;
  out.setXYZW(at, x, 1 - y - h, w, h);
  return [across * card, high * card];
}
const WALKS: Pose[] = ['walk1', 'walk2', 'walk3', 'walk4'].map(pose => ({ pose })), STANDS: Pose = { pose: 'stand' };
export const strideOf = (stride: number) => WALKS[Math.floor(stride) % 4], standing = STANDS;
