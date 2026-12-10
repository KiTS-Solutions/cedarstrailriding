import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activeStep,
  clamp01,
  countValue,
  easeOutCubic,
  formatCount,
  sectionProgress,
  tiltAngles,
} from "../../src/scripts/motion-math.ts";

test("clamp01 bounds values and treats NaN as 0", () => {
  assert.equal(clamp01(-1), 0);
  assert.equal(clamp01(0.4), 0.4);
  assert.equal(clamp01(3), 1);
  assert.equal(clamp01(Number.NaN), 0);
});

test("sectionProgress is 0 at viewport bottom, 1 at viewport top, monotonic between", () => {
  assert.equal(sectionProgress(800, 400, 800), 0);
  assert.equal(sectionProgress(-400, 400, 800), 1);
  let prev = -1;
  for (let top = 800; top >= -400; top -= 50) {
    const p = sectionProgress(top, 400, 800);
    assert.ok(p >= prev, `monotonic at top=${top}`);
    prev = p;
  }
  assert.equal(sectionProgress(2000, 400, 800), 0);
  assert.equal(sectionProgress(-2000, 400, 800), 1);
});

const rect = { left: 100, top: 200, width: 300, height: 200 };

test("tiltAngles is zero at the centre and maxDeg at the right and top edges", () => {
  assert.deepEqual(tiltAngles(250, 300, rect, 8), { rx: 0, ry: 0 });
  assert.equal(tiltAngles(400, 300, rect, 8).ry, 8);
  assert.equal(tiltAngles(100, 300, rect, 8).ry, -8);
  assert.equal(tiltAngles(250, 200, rect, 8).rx, 8);
  assert.equal(tiltAngles(250, 400, rect, 8).rx, -8);
});

test("tiltAngles is physical (never depends on direction) and clamps outside the rect", () => {
  assert.equal(tiltAngles(9999, 300, rect, 8).ry, 8);
  assert.equal(tiltAngles(-9999, -9999, rect, 8).rx, 8);
  assert.deepEqual(tiltAngles(5, 5, { left: 0, top: 0, width: 0, height: 0 }, 8), { rx: 0, ry: 0 });
});

test("easeOutCubic runs 0 to 1", () => {
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.ok(easeOutCubic(0.5) > 0.5);
});

test("countValue goes 0 to target and is monotonic", () => {
  assert.equal(countValue(4.9, 0), 0);
  assert.equal(countValue(4.9, 1), 4.9);
  let prev = -1;
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const v = countValue(4.9, t);
    assert.ok(v >= prev);
    prev = v;
  }
});

test("formatCount fixes decimals", () => {
  assert.equal(formatCount(4.9, 1), "4.9");
  assert.equal(formatCount(8, 0), "8");
  assert.equal(formatCount(4.94, 1), "4.9");
});

test("activeStep picks the step nearest the viewport centre", () => {
  assert.equal(activeStep([100, 400, 700, 1000], 450), 1);
  assert.equal(activeStep([100, 400, 700, 1000], -50), 0);
  assert.equal(activeStep([100, 400, 700, 1000], 5000), 3);
  assert.equal(activeStep([], 100), 0);
});
