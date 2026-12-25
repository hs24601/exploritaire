// How a fight moves. Every movement is a file in ../motions, which the kit's bench can open and change; here each one is given to whoever does it.
// What the words in those files mean on this stage:
//   near   how far of the way to the one they are after, 0 to 1        x, y  metres on top of that, x toward the other side
//   r      degrees of lean toward the other side                      sx, sy  squash and stretch
//   arm    degrees the weapon swings forward     raise, reach  metres it is lifted, and held out      arms  degrees a foe's limbs swing
//   glow, red, flash, lit   how much light they give off, how hurt they look, how white a foe flashes, how bright its own fire burns
import { Deck, type Motion, type Pose } from '../../studioKit';
import bash from '../motions/bash.motion.json';
import bite from '../motions/bite.motion.json';
import brace from '../motions/brace.motion.json';
import cast from '../motions/cast.motion.json';
import cheer from '../motions/cheer.motion.json';
import cleave from '../motions/cleave.motion.json';
import conjure from '../motions/conjure.motion.json';
import flinch from '../motions/flinch.motion.json';
import heal from '../motions/heal.motion.json';
import hurt from '../motions/hurt.motion.json';
import lift from '../motions/lift.motion.json';
import slam from '../motions/slam.motion.json';
import slash from '../motions/slash.motion.json';
import stagger from '../motions/stagger.motion.json';
import throwing from '../motions/throw.motion.json';

const FILES = { bash, bite, brace, cast, cheer, cleave, conjure, flinch, heal, hurt, lift, slam, slash, stagger, throw: throwing };
export type Move = keyof typeof FILES;
export const MOVES = FILES as unknown as Record<Move, Motion>;
/** What happens to someone, against what they are doing: the one never cuts the other short. */
const DONE_TO = new Set<Move>(['brace', 'flinch', 'hurt', 'lift', 'stagger']);

/** Anything a motion can move. */
export interface Mover { pose: Pose }
export const REST: Pose = {};
export const read = ({ pose }: Mover, of: string, rest = 0) => { const value = pose[of]; return typeof value === 'number' ? value : rest; };

export function createMoves(still: boolean) {
  const deck = new Deck<Mover>((one, pose) => { one.pose = pose; });
  return {
    /** Starts a movement. cues: what to do when the file says so. */
    go(move: Move, who: Mover, others: Readonly<Record<string, Mover>> = {}, cues: Readonly<Record<string, () => void>> = {}) {
      deck.play(MOVES[move], { who, ...others }, { still, slot: DONE_TO.has(move) ? move : 'body', over: DONE_TO.has(move) ? 1 : 0, onCue: ({ cue, when }) => { if (when === 'start') cues[cue.do]?.(); } });
    },
    tick(dt: number) { deck.tick(dt); },
    /** Everyone as they were. */
    clear() { deck.clear(); },
    get busy() { return deck.size > 0; },
  };
}
