// Seeded low-poly terrain, trail ribbons and parallax ridge silhouettes. Pure: the WebGL engine
// uploads the arrays, the SVG/CSS fallbacks read ridgeSilhouettes().
import { mulberry32 } from "./rng.ts";
import { drain } from "./steps.ts";
import type { Steps } from "./steps.ts";

export type TerrainOpts = {
  seed: number;
  cols: number;
  rows: number;
  width: number;
  depth: number;
  height: number;
};

export type Terrain = {
  positions: Float32Array;
  normals: Float32Array;
  heightAt(x: number, z: number): number;
  opts: TerrainOpts;
};

/** Integer lattice hash to [0, 1). */
function hash2(ix: number, iz: number, seed: number): number {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iz | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** 2D value noise in [0, 1], continuous. */
function valueNoise(x: number, z: number, seed: number): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = smooth(x - x0);
  const fz = smooth(z - z0);
  const a = hash2(x0, z0, seed);
  const b = hash2(x0 + 1, z0, seed);
  const c = hash2(x0, z0 + 1, seed);
  const d = hash2(x0 + 1, z0 + 1, seed);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

const OCTAVES = 4;

/** Normalised 4-octave fBm in [0, 1]. */
function fbm(x: number, z: number, seed: number): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let freq = 1;
  for (let o = 0; o < OCTAVES; o++) {
    sum += amp * valueNoise(x * freq, z * freq, seed + o * 101);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

/** Grid rows per slice of buildTerrainSteps (about 0.2 ms each on a desktop at the 96x48 tier). */
const TERRAIN_ROWS_PER_STEP = 2;
/** Ribbon segments per slice of buildTrailRibbonsSteps. */
const RIBBON_SEGMENTS_PER_STEP = 24;

export function buildTerrain(o: TerrainOpts): Terrain {
  return drain(buildTerrainSteps(o));
}

/** buildTerrain in slices: yields every few grid rows. */
export function* buildTerrainSteps(o: TerrainOpts): Steps<Terrain> {
  const { seed, cols, rows, width, depth, height } = o;

  function heightAt(x: number, z: number): number {
    // Noise is sampled on a coarse lattice so the relief reads at the terrain's scale.
    const n = fbm((x / width) * 3 + 11.3, (z / depth) * 3 + 7.7, seed);
    // Ridge profile peaks along the depth midline (z = 0) and relaxes toward both edges.
    const zn = depth > 0 ? z / (depth / 2) : 0;
    const ridge = 0.22 + 0.78 * Math.exp(-zn * zn * 2.2);
    const y = height * n * ridge;
    return y < 0 ? 0 : y > height ? height : y;
  }

  const stepX = width / cols;
  const stepZ = depth / rows;
  const positions = new Float32Array(cols * rows * 6 * 3);
  const normals = new Float32Array(cols * rows * 6 * 3);
  let p = 0;

  const tri = (
    ax: number, az: number, bx: number, bz: number, cx: number, cz: number,
  ): void => {
    const ay = heightAt(ax, az);
    const by = heightAt(bx, bz);
    const cy = heightAt(cx, cz);
    // Counter-clockwise seen from above (+y): the normal's y is positive.
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    const verts = [ax, ay, az, bx, by, bz, cx, cy, cz];
    for (let i = 0; i < 3; i++) {
      positions[p] = verts[i * 3];
      positions[p + 1] = verts[i * 3 + 1];
      positions[p + 2] = verts[i * 3 + 2];
      normals[p] = nx;
      normals[p + 1] = ny;
      normals[p + 2] = nz;
      p += 3;
    }
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = -width / 2 + c * stepX;
      const x1 = x0 + stepX;
      const z0 = -depth / 2 + r * stepZ;
      const z1 = z0 + stepZ;
      tri(x0, z0, x0, z1, x1, z0);
      tri(x1, z0, x0, z1, x1, z1);
    }
    if ((r + 1) % TERRAIN_ROWS_PER_STEP === 0 && r + 1 < rows) yield;
  }

  return { positions, normals, heightAt, opts: o };
}

/**
 * The terrain surface as the renderer actually draws it: piecewise-linear over the same grid and
 * the same diagonal as buildTerrain (triangles A-B-C and C-B-D per cell, A at x0/z0, B at x0/z1,
 * C at x1/z0, D at x1/z1). Trail ribbons sample this, not the continuous heightAt, so on a coarse
 * mesh they lie on the facets instead of sinking into them or floating above them.
 */
export function facetSurface(t: Terrain): Pick<Terrain, "heightAt" | "opts"> {
  const { cols, rows, width, depth } = t.opts;
  const stepX = width / cols;
  const stepZ = depth / rows;
  return {
    opts: t.opts,
    heightAt(x: number, z: number): number {
      const gx = Math.min(cols - 1e-9, Math.max(0, (x + width / 2) / stepX));
      const gz = Math.min(rows - 1e-9, Math.max(0, (z + depth / 2) / stepZ));
      const c = Math.floor(gx);
      const r = Math.floor(gz);
      const u = gx - c;
      const v = gz - r;
      const x0 = -width / 2 + c * stepX;
      const z0 = -depth / 2 + r * stepZ;
      const hA = t.heightAt(x0, z0);
      const hB = t.heightAt(x0, z0 + stepZ);
      const hC = t.heightAt(x0 + stepX, z0);
      if (u + v <= 1) return hA + u * (hC - hA) + v * (hB - hA);
      const hD = t.heightAt(x0 + stepX, z0 + stepZ);
      return hD + (1 - u) * (hB - hD) + (1 - v) * (hC - hD);
    },
  };
}

export type TrailRibbons = { positions: Float32Array; along: Float32Array; line: Float32Array };
type RibbonOpts = { count: number; seed: number; segments: number; halfWidth: number; lift: number };

export function buildTrailRibbons(t: Pick<Terrain, "heightAt" | "opts">, o: RibbonOpts): TrailRibbons {
  return drain(buildTrailRibbonsSteps(t, o));
}

/** buildTrailRibbons in slices: yields every few segments. */
export function* buildTrailRibbonsSteps(t: Pick<Terrain, "heightAt" | "opts">, o: RibbonOpts): Steps<TrailRibbons> {
  const { count, seed, segments, halfWidth, lift } = o;
  const { width, depth } = t.opts;
  const rand = mulberry32(seed);
  const vertsPerRibbon = segments * 6;
  const positions = new Float32Array(count * vertsPerRibbon * 3);
  const along = new Float32Array(count * vertsPerRibbon);
  const line = new Float32Array(count * vertsPerRibbon);
  let p = 0;
  let v = 0;

  for (let i = 0; i < count; i++) {
    // One stratum of the usable depth band per ribbon (distinct z), jittered by the seed.
    const band = (depth * 0.8) / Math.max(1, count);
    const zBase = -depth * 0.4 + (i + 0.15 + rand() * 0.7) * band;
    const amp = depth * 0.03 * (0.5 + rand());
    const phase = rand() * Math.PI * 2;
    const waves = 1 + rand() * 1.5;

    const centre = (s: number): [number, number] => {
      const x = -width / 2 + s * width;
      return [x, zBase + Math.sin(phase + s * waves * Math.PI * 2) * amp];
    };
    const push = (s: number, side: number): void => {
      const [x, z] = centre(s);
      const zz = z + side * halfWidth;
      positions[p++] = x;
      positions[p++] = t.heightAt(x, zz) + lift;
      positions[p++] = zz;
      along[v] = s;
      line[v] = i;
      v++;
    };

    for (let k = 0; k < segments; k++) {
      const s0 = k / segments;
      const s1 = (k + 1) / segments;
      push(s0, -1); push(s0, 1); push(s1, -1);
      push(s0, 1); push(s1, 1); push(s1, -1);
      if ((k + 1) % RIBBON_SEGMENTS_PER_STEP === 0 && k + 1 < segments) yield;
    }
  }

  return { positions, along, line };
}

/**
 * Parallax ridge silhouettes: one array of 0..1 heights per depth layer, back first, front last.
 * Back layers are smoother and taller; the front layer is the roughest and lowest.
 */
export function ridgeSilhouettes(o: { seed: number; layers: number; samples: number }): number[][] {
  const { seed, layers, samples } = o;
  const out: number[][] = [];
  for (let l = 0; l < layers; l++) {
    const depthT = layers > 1 ? l / (layers - 1) : 1; // 0 back .. 1 front
    const base = 0.62 - depthT * 0.3;
    const rough = 0.1 + depthT * 0.22;
    const scale = 1.6 + depthT * 2.2;
    const row: number[] = [];
    for (let i = 0; i < samples; i++) {
      const u = samples > 1 ? i / (samples - 1) : 0;
      const n = fbm(u * scale + l * 17.1, l * 5.3 + 0.5, seed + l * 977);
      const y = base + (n - 0.5) * 2 * rough;
      row.push(y < 0 ? 0 : y > 1 ? 1 : y);
    }
    out.push(row);
  }
  return out;
}
