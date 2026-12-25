// A motion is a small piece of choreography as plain data: what moves, when, and what else happens on the way.
// It knows nothing about pages, sprites or renderers. Anything that can write JSON can make one.
export const MOTION = 'motion/1';
export const EASES = ['smooth', 'linear', 'hold', 'in', 'out', 'back'];
/** How a track joins what is already there. set: takes over. add: on top of it. times: scales it. */
export const WAYS = ['set', 'add', 'times'];
