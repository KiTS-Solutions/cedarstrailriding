// The Lebanon cedar as a polygon: trunk plus five flat, drooping tiers, symmetric about x = 0.
// y runs from -1 (trunk base) to +1 (crown); callers flip y for SVG. Particles for the WebGL
// centrepiece are rejection-sampled inside it.
import { mulberry32 } from "./rng.ts";

type Pt = [number, number];

const TIERS = 5;
const TRUNK_HALF = 0.07;
const TIER_PITCH = 0.34;
const FIRST_TIER_Y = -0.62;

/** Right-hand half of the outline, bottom to top; the left half is its mirror. */
function rightHalf(): Pt[] {
  const pts: Pt[] = [[TRUNK_HALF, -1]];
  for (let i = 0; i < TIERS; i++) {
    const w = 0.95 - i * 0.17; // tiers shrink upward
    const yb = FIRST_TIER_Y + i * TIER_PITCH;
    pts.push([i === 0 ? TRUNK_HALF : w * 0.36, yb + 0.07]); // shoulder under the tier
    pts.push([w, yb]); // drooping lower tip
    pts.push([w - 0.04, yb + 0.1]); // top edge, sloping up and in
    pts.push([w * 0.3, yb + 0.2]); // top surface near the trunk
  }
  return pts;
}

/** Closed polygon in [-1, 1]^2, first point not repeated at the end. */
export function cedarOutline(): Array<[number, number]> {
  const right = rightHalf();
  const top = right[right.length - 1];
  const apex: Pt = [0, top[1] + 0.03];
  const left: Pt[] = [];
  for (let i = right.length - 1; i >= 0; i--) left.push([-right[i][0], right[i][1]]);
  return [...right, apex, ...left];
}

/** Even-odd ray cast. */
export function pointInPolygon(p: [number, number], poly: Array<[number, number]>): boolean {
  const [x, y] = p;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function sampleCedar(
  count: number,
  seed: number,
): { target: Float32Array; start: Float32Array; delay: Float32Array } {
  const rand = mulberry32(seed);
  const poly = cedarOutline();
  const target = new Float32Array(count * 3);
  const start = new Float32Array(count * 3);
  const delay = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    let x = 0;
    let y = 0;
    do {
      x = rand() * 2 - 1;
      y = rand() * 2 - 1;
    } while (!pointInPolygon([x, y], poly));
    target[i * 3] = x;
    target[i * 3 + 1] = y;
    target[i * 3 + 2] = (rand() * 2 - 1) * 0.05;

    // Uniform in a sphere of radius 3 (cube-root radius, uniform direction).
    const r = 3 * Math.cbrt(rand());
    const cosT = rand() * 2 - 1;
    const sinT = Math.sqrt(1 - cosT * cosT);
    const phi = rand() * Math.PI * 2;
    start[i * 3] = r * sinT * Math.cos(phi);
    start[i * 3 + 1] = r * sinT * Math.sin(phi);
    start[i * 3 + 2] = r * cosT;

    delay[i] = rand() * 0.4;
  }
  return { target, start, delay };
}
