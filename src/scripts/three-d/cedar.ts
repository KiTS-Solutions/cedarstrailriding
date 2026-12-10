// The Lebanon cedar (Cedrus libani) as a polygon: a short flared trunk under five broad, cloud-like
// foliage slabs stacked like the cedar on the national flag, symmetric about x = 0. Each slab is a
// thick pad whose tip droops, with a rounded outer end, a gently scalloped top, and a
// narrow dark slot above it (cut in towards the trunk) that separates it from the next slab up; the
// slabs narrow towards a small rounded cap. y runs from -1 (trunk base) to +1 (crown); callers flip
// y for SVG. Particles for the WebGL centrepiece are rejection-sampled inside it.
// Pure geometry: the scallops come from a fixed formula, no RNG.
import { mulberry32 } from "./rng.ts";
import { drain } from "./steps.ts";
import type { Steps } from "./steps.ts";

type Pt = [number, number];

interface Slab {
  /** Half-width: x of the slab's outer end. */
  w: number;
  /** Vertical thickness (before the end rounding). */
  thick: number;
  /** Lobes on the top surface. */
  lobes: number;
}

const TRUNK_HALF = 0.08;
const TRUNK_BASE = 0.17;
/** Dark slot between slabs: its height, and (per slab, from the second) how far in towards the
 *  trunk it is cut: x of its inner end, deeper (smaller) on the lower slabs. */
const SLOT = 0.05;
const SLOT_X = [0, 0.3, 0.26, 0.22, 0.18];
/** Every slab tilts down towards its tip by this much per unit of x. */
const DROOP = 0.15;
const SLABS: Slab[] = [
  { w: 0.97, thick: 0.27, lobes: 3 },
  { w: 0.82, thick: 0.26, lobes: 2 },
  { w: 0.66, thick: 0.24, lobes: 2 },
  { w: 0.5, thick: 0.22, lobes: 2 },
  { w: 0.34, thick: 0.2, lobes: 1 },
];
const FIRST_SLAB_Y = -0.7;
const OVER_BULGE = 0.025;
const END_R = 0.11;

/** Lobed path from a to b (a and b excluded): `lobes` rounded bulges of height `amp`, pushed `dir`
 *  (+1 up, -1 down), with a cusp between neighbouring lobes. */
function scallop(a: Pt, b: Pt, lobes: number, amp: number, dir: 1 | -1): Pt[] {
  const out: Pt[] = [];
  for (let k = 0; k < lobes; k++) {
    for (const f of [0.5, 1]) {
      const s = (k + f) / lobes;
      const bulge = f === 1 ? 0 : amp; // lobe crest mid-way, a knot (cusp) between lobes
      out.push([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s + dir * bulge]);
    }
  }
  out.pop(); // the last knot is b itself
  return out;
}

/** Right-hand half of the outline, bottom to top; the left half is its mirror. */
function rightHalf(): Pt[] {
  const pts: Pt[] = [
    [TRUNK_BASE, -1],
    [TRUNK_HALF + 0.03, -0.9],
    [TRUNK_HALF, -0.78],
  ];
  let yb = FIRST_SLAB_Y; // underside height at the inner edge of the current slab
  SLABS.forEach((t, i) => {
    const xn = i === 0 ? TRUNK_HALF : SLOT_X[i];
    const under = (x: number): number => yb - DROOP * (x - xn);
    const over = (x: number): number => yb + t.thick - DROOP * (x - xn);

    // underside, running out and down to where the end rounding starts
    const xu = t.w - END_R;
    const inner: Pt = [xn, yb];
    const uEnd: Pt = [xu, under(xu)];
    pts.push(inner, uEnd);

    // rounded outer end: a half-ellipse, sampled at -55, 0 and +55 degrees
    const cy = (under(xu) + over(xu)) / 2;
    const ry = (over(xu) - under(xu)) / 2;
    for (const deg of [-55, 0, 55]) {
      const r = (deg * Math.PI) / 180;
      pts.push([xu + END_R * Math.cos(r), cy + ry * Math.sin(r)]);
    }
    const tEnd: Pt = [xu, over(xu)];
    pts.push(tEnd);

    // top surface, scalloped, running back in towards the trunk
    const last = i === SLABS.length - 1;
    const corner: Pt = [last ? 0.13 : xn, over(last ? 0.13 : xn)];
    pts.push(...scallop(tEnd, corner, t.lobes, OVER_BULGE, 1), corner);
    if (i < SLABS.length - 1) {
      yb = corner[1] + SLOT;
    } else {
      // crown cap: a small rounded dome above the top slab
      const y0 = corner[1];
      pts.push([0.115, y0 + 0.07], [0.09, y0 + 0.13], [0.05, y0 + 0.185]);
    }
  });
  return pts;
}

/** Closed polygon in [-1, 1]^2, first point not repeated at the end. */
export function cedarOutline(): Array<[number, number]> {
  const right = rightHalf();
  const apex: Pt = [0, right[right.length - 1][1] + 0.025];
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

/** Points per slice of sampleCedarSteps (about 1.5 ms on a desktop). */
const POINTS_PER_STEP = 128;

export type CedarSample = { target: Float32Array; start: Float32Array; delay: Float32Array };

export function sampleCedar(count: number, seed: number): CedarSample {
  return drain(sampleCedarSteps(count, seed));
}

/** sampleCedar in slices: yields every POINTS_PER_STEP points. Same random stream, same output. */
export function* sampleCedarSteps(count: number, seed: number): Steps<CedarSample> {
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
    if ((i + 1) % POINTS_PER_STEP === 0 && i + 1 < count) yield;
  }
  return { target, start, delay };
}
