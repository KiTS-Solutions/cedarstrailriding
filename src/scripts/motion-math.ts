// Pure maths for the pointer tilt on inner-page cards (src/scripts/tilt.ts). No DOM access here so it
// runs under node --experimental-strip-types.

export interface TiltRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Card tilt toward the pointer. Physical, not logical: it reads the pointer's offset from the
 * rect centre in screen space, so the card leans toward the cursor in both directions and is
 * never mirrored by `dir="rtl"`. `ry` (rotateY) is positive toward the right edge, `rx`
 * (rotateX) is positive toward the top edge. Both are clamped to +/- maxDeg.
 */
export function tiltAngles(
  x: number,
  y: number,
  rect: TiltRect,
  maxDeg: number,
): { rx: number; ry: number } {
  const halfW = rect.width / 2;
  const halfH = rect.height / 2;
  const nx = halfW > 0 ? Math.max(-1, Math.min(1, (x - (rect.left + halfW)) / halfW)) : 0;
  const ny = halfH > 0 ? Math.max(-1, Math.min(1, (y - (rect.top + halfH)) / halfH)) : 0;
  // `+ 0` / `0 -` normalise a negative zero so the centre reads as exactly { 0, 0 }.
  return { rx: 0 - ny * maxDeg, ry: nx * maxDeg + 0 };
}
