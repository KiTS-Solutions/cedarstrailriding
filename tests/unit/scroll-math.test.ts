import { test } from "node:test";
import assert from "node:assert/strict";
import { chapterProgress, clamp, fadeWindow } from "../../src/scripts/ride/scroll-math.ts";

test("clamp keeps a value between its bounds, 0 and 1 by default", () => {
  assert.equal(clamp(-1), 0);
  assert.equal(clamp(2), 1);
  assert.equal(clamp(7, 2, 5), 5);
  assert.equal(clamp(Number.NaN), 0);
});

test("chapterProgress runs 0 to 1 while a tall chapter passes the screen", () => {
  assert.equal(chapterProgress(0, 3000, 1000), 0);
  assert.equal(chapterProgress(-1000, 3000, 1000), 0.5);
  assert.equal(chapterProgress(-5000, 3000, 1000), 1);
  assert.equal(chapterProgress(500, 3000, 1000), 0);
});

test("chapterProgress is 0 for a chapter no taller than the screen", () => {
  assert.equal(chapterProgress(-10, 800, 1000), 0);
  assert.equal(chapterProgress(-10, 1000, 1000), 0);
});

test("fadeWindow is 1 inside the window and 0 well outside it", () => {
  assert.equal(fadeWindow(0.5, 0.2, 0.8), 1);
  assert.equal(fadeWindow(0.05, 0.2, 0.8), 0);
  assert.equal(fadeWindow(0.95, 0.2, 0.8), 0);
  assert.equal(fadeWindow(0, 0, 0.4), 1); // a window that opens at the start is already open
  assert.equal(fadeWindow(1, 0.5, 1), 1); // and one that closes at the end stays open
});
