export const HAND_CARD_SCALE = 1.25;
export const HAND_HOVER_SCALE = 1.08;

export const DEG_TO_RAD = Math.PI / 180;
const FAN = { maxArcDegrees: 50, minArcDegrees: 10, arcRadius: 600 } as const;

export function computeFanPositions(n: number, minCenterDistance: number, maxCenterDistance: number) {
  if (n === 0) return [];
  const totalArc = Math.min(FAN.maxArcDegrees, Math.max(FAN.minArcDegrees, n * 8));
  const startAngle = -totalArc / 2;
  const step = n > 1 ? totalArc / (n - 1) : 0;
  const minStep = Math.max(0, (minCenterDistance / FAN.arcRadius) * (180 / Math.PI));
  const maxStep = Math.max(minStep, (maxCenterDistance / FAN.arcRadius) * (180 / Math.PI));
  const cappedStep = n > 1 ? Math.min(Math.max(step, minStep), maxStep) : 0;
  const cappedTotalArc = n > 1 ? cappedStep * (n - 1) : 0;
  const cappedStartAngle = -cappedTotalArc / 2;

  return Array.from({ length: n }, (_, i) => {
    const angleDeg = cappedStartAngle + i * cappedStep;
    const angleRad = angleDeg * DEG_TO_RAD;
    const x = Math.sin(angleRad) * FAN.arcRadius;
    const y = (1 - Math.cos(angleRad)) * FAN.arcRadius;
    return { x, y, rotation: angleDeg };
  });
}
