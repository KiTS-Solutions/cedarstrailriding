// Pure maths for the Phase 10 home motion primitives (scroll progress, pointer tilt, count-up,
// step tracking). No DOM access here so it runs under node --experimental-strip-types.

/** Clamp to 0..1; NaN becomes 0. */
export function clamp01(v: number): number {
  if (!(v > 0)) return 0;
  return v > 1 ? 1 : v;
}

/**
 * How far a box has travelled through the viewport: 0 when its top sits at the viewport bottom
 * (it is about to enter), 1 when its bottom sits at the viewport top (it has fully left).
 * `top` is the box's viewport-relative top (getBoundingClientRect().top).
 */
export function sectionProgress(top: number, height: number, vh: number): number {
  const span = vh + height;
  if (!(span > 0)) return 0;
  return clamp01((vh - top) / span);
}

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

export function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

/** Count-up value at progress `t` (0..1): eased from 0 to `target`. */
export function countValue(target: number, t: number): number {
  return target * easeOutCubic(t);
}

/** Fixed-decimal Latin-digit string; locale digits are the caller's concern. */
export function formatCount(value: number, decimals: number): string {
  return value.toFixed(Math.max(0, Math.floor(decimals)));
}

/** Index of the step whose centre is nearest the viewport centre (0 for an empty list). */
export function activeStep(centers: number[], viewportCenter: number): number {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < centers.length; i++) {
    const d = Math.abs(centers[i] - viewportCenter);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}
