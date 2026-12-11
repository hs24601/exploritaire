/** Landing frame authored from Eric's 1432 x 734 camera capture, 2026-12-03.
 * Store world focus rather than raw pixel pan so portrait/resize keep the subject.
 * Reference pan: (-236.075855, -116.070629), zoom 1.491825.
 */
export const CIR_LANDING_SHOT = {
  durationMs: 1500,
  worldFocus: { x: -1.080618, y: -.733499 },
  zoom: 1.491825,
} as const;

export function landingShotProgress(elapsedSeconds: number, sequenceSeconds: number, reduced = false) {
  if (reduced) return 1;
  const duration = CIR_LANDING_SHOT.durationMs / 1000;
  return Math.max(0, Math.min(1, (elapsedSeconds - (sequenceSeconds - duration)) / duration));
}
