import { test } from "node:test";
import assert from "node:assert/strict";
import { tiltAngles } from "../../src/scripts/motion-math.ts";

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
