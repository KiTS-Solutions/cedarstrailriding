import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mulberry32 } from "../../src/scripts/three-d/rng.ts";
import {
  buildTerrain,
  buildTerrainSteps,
  buildTrailRibbons,
  buildTrailRibbonsSteps,
  facetSurface,
  ridgeSilhouettes,
} from "../../src/scripts/three-d/terrain.ts";
import { cedarOutline, pointInPolygon, sampleCedar, sampleCedarSteps } from "../../src/scripts/three-d/cedar.ts";
import { drain, withCleanup } from "../../src/scripts/three-d/steps.ts";
import type { Steps } from "../../src/scripts/three-d/steps.ts";
import {
  can3D,
  createGovernor,
  initialTier,
  resumeGovernor,
  stepGovernor,
  TIERS,
} from "../../src/scripts/three-d/quality.ts";
import type { Governor, GateEnv } from "../../src/scripts/three-d/quality.ts";

const bytes = (a: Float32Array): Buffer => Buffer.from(a.buffer, a.byteOffset, a.byteLength);

// --- rng ---------------------------------------------------------------------------------

test("mulberry32 is seeded and repeatable, values in [0, 1)", () => {
  const a = mulberry32(7);
  const b = mulberry32(7);
  const first = Array.from({ length: 5 }, () => a());
  const second = Array.from({ length: 5 }, () => b());
  assert.deepEqual(first, second);
  assert.ok(first.every((v) => v >= 0 && v < 1));
  assert.notDeepEqual(first, Array.from({ length: 5 }, mulberry32(8)));
});

// --- terrain -----------------------------------------------------------------------------

const TOPTS = { seed: 1, cols: 4, rows: 2, width: 20, depth: 10, height: 3 };

test("buildTerrain emits non-indexed triangles with per-face normals, y within [0, height]", () => {
  const t = buildTerrain(TOPTS);
  assert.equal(t.positions.length, 4 * 2 * 6 * 3);
  assert.equal(t.normals.length, 4 * 2 * 6 * 3);
  for (let i = 1; i < t.positions.length; i += 3) {
    assert.ok(t.positions[i] >= 0 && t.positions[i] <= TOPTS.height, `y=${t.positions[i]}`);
  }
  for (let i = 0; i < t.normals.length; i += 9) {
    // flat shading: the three vertices of a face share one unit normal pointing up
    assert.deepEqual(Array.from(t.normals.slice(i, i + 3)), Array.from(t.normals.slice(i + 3, i + 6)));
    assert.ok(t.normals[i + 1] > 0);
    assert.ok(Math.abs(Math.hypot(t.normals[i], t.normals[i + 1], t.normals[i + 2]) - 1) < 1e-5);
  }
  assert.ok(t.heightAt(0, 0) >= 0 && t.heightAt(0, 0) <= TOPTS.height);
  assert.equal(t.opts, TOPTS);
});

test("buildTerrain is deterministic per seed and differs across seeds", () => {
  const a = buildTerrain(TOPTS);
  const b = buildTerrain(TOPTS);
  assert.ok(bytes(a.positions).equals(bytes(b.positions)));
  assert.ok(bytes(a.normals).equals(bytes(b.normals)));
  const c = buildTerrain({ ...TOPTS, seed: 2 });
  assert.ok(!bytes(a.positions).equals(bytes(c.positions)));
});

test("heightAt peaks toward the depth midline and stays within bounds everywhere", () => {
  const t = buildTerrain({ ...TOPTS, cols: 96, rows: 48 });
  let mid = 0;
  let edge = 0;
  let n = 0;
  for (let x = -10; x <= 10; x += 0.25) {
    const h0 = t.heightAt(x, 0);
    const h1 = t.heightAt(x, 5);
    assert.ok(h0 >= 0 && h0 <= 3 && h1 >= 0 && h1 <= 3);
    mid += h0;
    edge += h1;
    n++;
  }
  assert.ok(mid / n > edge / n);
});

test("buildTrailRibbons: one line per ribbon, along runs 0 to 1 without decreasing", () => {
  const t = buildTerrain({ ...TOPTS, cols: 24, rows: 12 });
  const o = { count: 9, seed: 5, segments: 12, halfWidth: 0.1, lift: 0.04 };
  const r = buildTrailRibbons(t, o);
  assert.equal(r.positions.length, 9 * 12 * 6 * 3);
  assert.equal(r.along.length, 9 * 12 * 6);
  assert.equal(r.line.length, 9 * 12 * 6);
  assert.equal(new Set(r.line).size, 9);

  const perRibbon = 12 * 6;
  for (let i = 0; i < 9; i++) {
    const a = Array.from(r.along.slice(i * perRibbon, (i + 1) * perRibbon));
    assert.ok(r.line.slice(i * perRibbon, (i + 1) * perRibbon).every((v) => v === i));
    assert.equal(a[0], 0);
    assert.equal(Math.max(...a), 1);
    // Each segment is a quad of two triangles whose vertices alternate between its two
    // ends, so the sequence is non-decreasing at quad granularity: a quad's span ends where
    // the next one starts.
    let prevMax = 0;
    for (let q = 0; q < 12; q++) {
      const quad = a.slice(q * 6, q * 6 + 6);
      assert.ok(Math.min(...quad) >= prevMax - 1e-9, `ribbon ${i} quad ${q} goes backwards`);
      prevMax = Math.max(...quad);
    }
    assert.equal(prevMax, 1);
  }
});

test("buildTrailRibbons hugs the terrain (y >= lift) and is deterministic", () => {
  const t = buildTerrain({ ...TOPTS, cols: 24, rows: 12 });
  const o = { count: 4, seed: 9, segments: 8, halfWidth: 0.1, lift: 0.04 };
  const a = buildTrailRibbons(t, o);
  const b = buildTrailRibbons(t, o);
  assert.ok(bytes(a.positions).equals(bytes(b.positions)));
  for (let i = 1; i < a.positions.length; i += 3) assert.ok(a.positions[i] >= 0.04 - 1e-6);
});

test("ridgeSilhouettes returns seeded 0..1 layers, front last", () => {
  const s = ridgeSilhouettes({ seed: 3, layers: 4, samples: 64 });
  assert.equal(s.length, 4);
  for (const layer of s) {
    assert.equal(layer.length, 64);
    assert.ok(layer.every((v) => v >= 0 && v <= 1));
  }
  assert.deepEqual(s, ridgeSilhouettes({ seed: 3, layers: 4, samples: 64 }));
  assert.notDeepEqual(s, ridgeSilhouettes({ seed: 4, layers: 4, samples: 64 }));
});

// --- cedar -------------------------------------------------------------------------------

test("cedarOutline lies in [-1,1]^2 and is mirror-symmetric about x = 0", () => {
  const poly = cedarOutline();
  assert.ok(poly.length >= 20);
  for (const [x, y] of poly) {
    assert.ok(Math.abs(x) <= 1 && Math.abs(y) <= 1);
    assert.ok(
      poly.some(([mx, my]) => Math.abs(mx + x) < 1e-6 && Math.abs(my - y) < 1e-6),
      `no mirror for (${x}, ${y})`,
    );
  }
});

function segmentsCross(a: [number, number], b: [number, number], c: [number, number], d: [number, number]): boolean {
  const o = (p: [number, number], q: [number, number], r: [number, number]): number =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

test("cedarOutline is a simple polygon (no self-intersections) and reads as a layered tree", () => {
  const poly = cedarOutline();
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue; // adjacent through the closing edge
      assert.ok(
        !segmentsCross(poly[i], poly[(i + 1) % n], poly[j], poly[(j + 1) % n]),
        `edges ${i} and ${j} cross`,
      );
    }
  }
  // trunk at the base, tiers narrowing upward
  assert.ok(pointInPolygon([0, -0.9], poly));
  assert.ok(!pointInPolygon([0.5, -0.9], poly));
  assert.ok(pointInPolygon([0.8, -0.58], poly));
  assert.ok(!pointInPolygon([0.8, 0.0], poly));
  assert.ok(!pointInPolygon([0.9, 0.9], poly));
  // widest at the bottom tier, narrower near the crown
  const widthAt = (y: number): number => {
    let w = 0;
    for (let x = 0; x <= 1; x += 0.01) if (pointInPolygon([x, y], poly)) w = x;
    return w;
  };
  assert.ok(widthAt(-0.55) > widthAt(-0.2) && widthAt(-0.2) > widthAt(0.8));
});

test("cedarOutline stays light enough to inline and heavy enough to fill with particles", () => {
  const poly = cedarOutline();
  assert.ok(poly.length <= 120, `${poly.length} vertices`);
  let a2 = 0; // shoelace, twice the signed area
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    a2 += x0 * y1 - x1 * y0;
  }
  const area = Math.abs(a2) / 2; // the square [-1,1]^2 is 4
  assert.ok(area > 0.9 && area < 2.2, `area ${area}`);
});

test("sampleCedar targets all fall inside the outline; arrays sized and bounded", () => {
  const poly = cedarOutline();
  const s = sampleCedar(500, 3);
  assert.equal(s.target.length, 1500);
  assert.equal(s.start.length, 1500);
  assert.equal(s.delay.length, 500);
  for (let i = 0; i < 500; i++) {
    assert.ok(pointInPolygon([s.target[i * 3], s.target[i * 3 + 1]], poly), `point ${i}`);
    assert.ok(Math.abs(s.target[i * 3 + 2]) <= 0.05);
    assert.ok(Math.hypot(s.start[i * 3], s.start[i * 3 + 1], s.start[i * 3 + 2]) <= 3 + 1e-5);
    assert.ok(s.delay[i] >= 0 && s.delay[i] <= 0.4);
  }
  const again = sampleCedar(500, 3);
  assert.ok(bytes(s.target).equals(bytes(again.target)));
  assert.ok(bytes(s.start).equals(bytes(again.start)));
  assert.ok(!bytes(s.target).equals(bytes(sampleCedar(500, 4).target)));
});

// --- quality -----------------------------------------------------------------------------

const clean: GateEnv = { reducedMotion: false, saveData: false, deviceMemory: 4, webgl: true, sessionOff: false };

test("can3D is false for each disqualifier alone, true for a clean env", () => {
  assert.equal(can3D(clean), true);
  assert.equal(can3D({ ...clean, deviceMemory: undefined }), true);
  assert.equal(can3D({ ...clean, reducedMotion: true }), false);
  assert.equal(can3D({ ...clean, saveData: true }), false);
  assert.equal(can3D({ ...clean, webgl: false }), false);
  assert.equal(can3D({ ...clean, sessionOff: true }), false);
  assert.equal(can3D({ ...clean, deviceMemory: 2 }), false);
  assert.equal(can3D({ ...clean, deviceMemory: 0.5 }), false);
  assert.equal(can3D({ ...clean, deviceMemory: 3 }), true);
});

test("initialTier is 1 for coarse or narrow, else 2; TIERS are pinned", () => {
  assert.equal(initialTier({ coarse: true, narrow: false }), 1);
  assert.equal(initialTier({ coarse: false, narrow: true }), 1);
  assert.equal(initialTier({ coarse: false, narrow: false }), 2);
  assert.deepEqual(TIERS[1], { dpr: 1.0, cols: 48, rows: 24, cedarPoints: 1500 });
  assert.deepEqual(TIERS[2], { dpr: 1.5, cols: 96, rows: 48, cedarPoints: 4000 });
});

const feed = (g: Governor, n: number, ms: number | ((i: number) => number)): Governor => {
  let cur = g;
  for (let i = 0; i < n; i++) cur = stepGovernor(cur, typeof ms === "function" ? ms(i) : ms);
  return cur;
};
const warmed = (tier: 1 | 2): Governor => feed(createGovernor(tier), 10, 16);

test("governor ignores the first 10 frames (warm-up), however slow", () => {
  const g = feed(createGovernor(2), 10, 100);
  assert.equal(g.tier, 2);
  assert.equal(g.samples.length, 0);
  assert.equal(g.warmup, 0);
});

test("governor is pure: stepGovernor never mutates its input", () => {
  const g = warmed(2);
  const snap = JSON.stringify(g);
  stepGovernor(g, 50);
  assert.equal(JSON.stringify(g), snap);
});

// Controller ruling (plan self-contradiction): the plan said "60 frames of 30 ms drops 2->1",
// but a flat 30 ms window is inside the capped band [30, 36] ms with p90 <= 40 ms, so by the
// capped-mode rule it must NOT drop. The drop cases therefore use 28 ms frames (above the
// 22 ms default threshold, outside the capped band). 30 ms is covered by the capped test below.
test("governor drops 2 -> 1 then 1 -> 0 on sustained slow frames; 0 is terminal", () => {
  let g = warmed(2);
  g = feed(g, 59, 28);
  assert.equal(g.tier, 2);
  g = feed(g, 1, 28);
  assert.equal(g.tier, 1);
  assert.equal(g.samples.length, 0);
  g = feed(g, 60, 28);
  assert.equal(g.tier, 0);
  g = feed(g, 500, 200);
  assert.equal(g.tier, 0);
});

test("governor never drops on 16 ms frames", () => {
  const g = feed(warmed(2), 600, 16);
  assert.equal(g.tier, 2);
  assert.equal(g.capped, false);
});

test("a flat 30 ms window is a deliberate 30 fps cap: capped mode, no drop", () => {
  const g = feed(warmed(2), 600, 30);
  assert.equal(g.tier, 2);
  assert.equal(g.capped, true);
});

test("steady 33 ms (+/- 1 ms) enters capped mode and never drops", () => {
  const g = feed(warmed(2), 600, (i) => 33 + (i % 2 === 0 ? -1 : 1));
  assert.equal(g.tier, 2);
  assert.equal(g.capped, true);
});

test("capped mode still drops when frames fall far below 30 fps", () => {
  const g = feed(feed(warmed(2), 60, 33), 60, 60);
  assert.equal(g.tier, 1); // mean crosses 40 ms and the window clears
  assert.equal(g.capped, true);
});

test("capped check runs once: a later slow stretch uses the default threshold", () => {
  // first full window is fast (not capped); later 33 ms frames must drop, not re-qualify as capped
  const g = feed(feed(warmed(2), 60, 16), 60, 33);
  assert.equal(g.capped, false);
  assert.equal(g.tier, 1);
});

test("a long first window with outliers is not mistaken for capped (p90 > 40 ms)", () => {
  const g = feed(warmed(2), 60, (i) => (i % 5 === 0 ? 80 : 32));
  assert.equal(g.capped, false);
  assert.equal(g.tier, 1); // mean 41.6 ms > 22 ms
});

test("resumeGovernor sets warm-up to 3 so a single 500 ms gap does not move the mean", () => {
  let g = feed(warmed(2), 30, 16);
  const meanOf = (s: number[]): number => s.reduce((a, b) => a + b, 0) / s.length;
  const before = meanOf(g.samples);
  g = resumeGovernor(g);
  assert.equal(g.warmup, 3);
  g = stepGovernor(g, 500);
  assert.equal(meanOf(g.samples), before);
  assert.equal(g.tier, 2);
  g = feed(g, 2, 16);
  assert.equal(g.warmup, 0);
  g = stepGovernor(g, 16);
  assert.equal(meanOf(g.samples), 16);
});

test("resumeGovernor never shortens a warm-up that is still running", () => {
  const fresh = createGovernor(2);
  assert.equal(fresh.warmup, 10);
  assert.equal(resumeGovernor(fresh).warmup, 10, "initial warm-up of 10 survives an early resume");
  const nearlyDone = { ...fresh, warmup: 1 };
  assert.equal(resumeGovernor(nearlyDone).warmup, 3, "a short remainder is lifted to the resume warm-up");
  assert.equal(resumeGovernor({ ...fresh, warmup: 0 }).warmup, 3);
});

// --- facetSurface (ribbons sit on the drawn facets) -----------------------------------------

test("facetSurface matches the true height at grid vertices and the facet plane inside a cell", () => {
  const o = { seed: 3, cols: 6, rows: 4, width: 12, depth: 8, height: 3 };
  const t = buildTerrain(o);
  const f = facetSurface(t);
  const sx = o.width / o.cols;
  const sz = o.depth / o.rows;
  for (const [c, r] of [[0, 0], [2, 1], [6, 4], [3, 3]]) {
    const x = -o.width / 2 + c * sx;
    const z = -o.depth / 2 + r * sz;
    assert.ok(Math.abs(f.heightAt(x, z) - t.heightAt(x, z)) < 1e-6, `vertex ${c},${r}`);
  }
  // Centroid of the first triangle of cell (1,1): A, B, C = (x0,z0), (x0,z1), (x1,z0).
  const x0 = -o.width / 2 + sx;
  const z0 = -o.depth / 2 + sz;
  const mean = (t.heightAt(x0, z0) + t.heightAt(x0, z0 + sz) + t.heightAt(x0 + sx, z0)) / 3;
  assert.ok(Math.abs(f.heightAt(x0 + sx / 3, z0 + sz / 3) - mean) < 1e-6);
  // Centroid of the second triangle: C, B, D.
  const mean2 = (t.heightAt(x0 + sx, z0) + t.heightAt(x0, z0 + sz) + t.heightAt(x0 + sx, z0 + sz)) / 3;
  assert.ok(Math.abs(f.heightAt(x0 + (2 * sx) / 3, z0 + (2 * sz) / 3) - mean2) < 1e-6);
});

test("facetSurface reproduces the rendered triangle heights (positions array)", () => {
  const o = { seed: 9, cols: 5, rows: 3, width: 10, depth: 6, height: 2.5 };
  const t = buildTerrain(o);
  const f = facetSurface(t);
  // Every emitted triangle's centroid height equals the mean of its vertices' y.
  for (let i = 0; i < t.positions.length; i += 9) {
    const cx = (t.positions[i] + t.positions[i + 3] + t.positions[i + 6]) / 3;
    const cz = (t.positions[i + 2] + t.positions[i + 5] + t.positions[i + 8]) / 3;
    const cy = (t.positions[i + 1] + t.positions[i + 4] + t.positions[i + 7]) / 3;
    assert.ok(Math.abs(f.heightAt(cx, cz) - cy) < 1e-5, `triangle at ${i / 9}`);
  }
});

/** Steps a job to completion one slice at a time, counting the slices. */
function stepped<T>(job: Steps<T>): { value: T; slices: number } {
  let slices = 0;
  for (;;) {
    const r = job.next();
    if (r.done) return { value: r.value, slices };
    slices++;
  }
}

test("start-up builders run in several slices and give exactly the synchronous result", () => {
  const topts = { seed: 11, cols: 96, rows: 48, width: 34, depth: 10, height: 4 };
  const t = stepped(buildTerrainSteps(topts));
  assert.ok(t.slices >= 8, `terrain slices ${t.slices}`);
  const sync = buildTerrain(topts);
  assert.ok(bytes(t.value.positions).equals(bytes(sync.positions)));
  assert.ok(bytes(t.value.normals).equals(bytes(sync.normals)));

  const ropts = { count: 9, seed: 5, segments: 192, halfWidth: 0.06, lift: 0.05 };
  const r = stepped(buildTrailRibbonsSteps(facetSurface(sync), ropts));
  assert.ok(r.slices >= 8, `ribbon slices ${r.slices}`);
  const rSync = buildTrailRibbons(facetSurface(sync), ropts);
  assert.ok(bytes(r.value.positions).equals(bytes(rSync.positions)));
  assert.ok(bytes(r.value.along).equals(bytes(rSync.along)));
  assert.ok(bytes(r.value.line).equals(bytes(rSync.line)));

  const c = stepped(sampleCedarSteps(4000, 7));
  assert.ok(c.slices >= 8, `cedar slices ${c.slices}`);
  const cSync = sampleCedar(4000, 7);
  assert.ok(bytes(c.value.target).equals(bytes(cSync.target)));
  assert.ok(bytes(c.value.start).equals(bytes(cSync.start)));
  assert.ok(bytes(c.value.delay).equals(bytes(cSync.delay)));
});

// Frozen from commit 8fd887e, the last commit before the builders became generators (they were
// plain loops then). sha1 of every output array's bytes; the slicing test above only proves the
// sliced run equals the drained one, this pins the numbers themselves.
const FROZEN_SHA1: Record<string, string> = {
  "t2.terrain.positions": "0ce5e01509bc5298df7382141b50c86723affdd6",
  "t2.terrain.normals": "952de8429bc8f6535611fc23f2b7999a89bb3fab",
  "t2.ribbons.positions": "f04073b330709c75da7a0efc1356fc4027b65662",
  "t2.ribbons.along": "e38928ec60e4e78ad39171c817b5d9406018ea65",
  "t2.ribbons.line": "57e49742ae48e4ce115883fcd8d23573ac165214",
  "t2.cedar4000.target": "56a03a2800f0fc12ee89d17b312a514836aa1401",
  "t2.cedar4000.start": "0342254251e6b6c40652f92331cf1180f346a114",
  "t2.cedar4000.delay": "9edfe02193a4c07dd2350d99231559d9d4d87413",
  "t1.terrain.positions": "08bf6d12861d26c8e19d2350fb3735bf8ef6c5de",
  "t1.terrain.normals": "cebcd8a9d014b8d04b39abd8e9290e0c044bab33",
  "t1.ribbons.positions": "a0e5fb42627899533117e96d1a3515acf092edc2",
  "t1.ribbons.along": "44ae04e7ba64d8dd41d61bfb02cda6ecfebf9413",
  "t1.ribbons.line": "f88da72557e62edf5cfa2131c762f4d4e7f3f7cf",
  "t1.cedar1500.target": "c7df537aeccbb98c1d8806d31612e8b0af5e40ea",
  "t1.cedar1500.start": "52b56e030ced645bdb52ad7b0449708518f57b42",
  "t1.cedar1500.delay": "c5b3f1b892871d6d48d0df4945fd5322b6f2d604",
  "cedar2000.target": "ed3efed7df0e566dfc16ba2122901dd1c2db638b",
  "cedar2000.start": "90fdeae22596dce36eabe521dbeb73f2eaaff235",
  "cedar2000.delay": "ac2e6245d1506d9ef1b1c671dca10137bead379a",
};

const sha1 = (a: Float32Array): string => createHash("sha1").update(bytes(a)).digest("hex");

test("scene builders still produce the arrays the pre-generator code produced (frozen sha1, tiers 2 and 1)", () => {
  const got: Record<string, string> = {};
  for (const [tier, cols, rows, width, cedar, halfWidth] of [
    [2, 96, 48, 34, 4000, 0.06],
    [1, 48, 24, 22, 1500, 0.09],
  ] as const) {
    const t = buildTerrain({ seed: 11, cols, rows, width, depth: 10, height: 4 });
    got[`t${tier}.terrain.positions`] = sha1(t.positions);
    got[`t${tier}.terrain.normals`] = sha1(t.normals);
    const r = buildTrailRibbons(facetSurface(t), { count: 9, seed: 5, segments: cols * 2, halfWidth, lift: 0.05 });
    got[`t${tier}.ribbons.positions`] = sha1(r.positions);
    got[`t${tier}.ribbons.along`] = sha1(r.along);
    got[`t${tier}.ribbons.line`] = sha1(r.line);
    const c = sampleCedar(cedar, 7);
    got[`t${tier}.cedar${cedar}.target`] = sha1(c.target);
    got[`t${tier}.cedar${cedar}.start`] = sha1(c.start);
    got[`t${tier}.cedar${cedar}.delay`] = sha1(c.delay);
  }
  const c2 = sampleCedar(2000, 7);
  got["cedar2000.target"] = sha1(c2.target);
  got["cedar2000.start"] = sha1(c2.start);
  got["cedar2000.delay"] = sha1(c2.delay);
  assert.deepEqual(got, FROZEN_SHA1);
});

test("withCleanup frees what an abandoned or failed build had created, and nothing once it finished", () => {
  const freed: string[] = [];
  const thing = (name: string) => ({ remove: () => void freed.push(name) });
  const job = (failAt: "none" | "throw") =>
    withCleanup(function* (own) {
      own(thing("a"));
      yield;
      own(thing("b"));
      if (failAt === "throw") throw new Error("boom");
      yield;
      return "done";
    });

  const abandoned = job("none");
  abandoned.next(); // a created, paused at the first yield
  abandoned.return("x");
  assert.deepEqual(freed, ["a"]);

  freed.length = 0;
  assert.throws(() => drain(job("throw")), /boom/);
  assert.deepEqual(freed, ["a", "b"]);

  freed.length = 0;
  assert.equal(drain(job("none")), "done");
  assert.deepEqual(freed, []);
});
