import { test } from "node:test";
import assert from "node:assert/strict";
import { crossing } from "../../src/data/crossing.ts";
import { camera, planAt, pointAt, routePath, routeProgress, sampleRoute, splitRoute } from "../../src/scripts/ride/route-math.ts";

test("planAt counts the plan's kilometres and days", () => {
  assert.deepEqual(planAt(0), { km: 0, day: 1 });
  assert.deepEqual(planAt(1), { km: 320, day: 41 });
  assert.deepEqual(planAt(7), { km: 320, day: 41 });
});

test("camera pulls back at the end and always keeps the screen's shape", () => {
  assert.ok(camera(1, 1440, 900).w > camera(0.5, 1440, 900).w);
  for (const [w, h] of [[390, 844], [1440, 900], [900, 1200]] as const) {
    for (const p of [0, 0.5, 1]) {
      const c = camera(p, w, h);
      assert.ok(Math.abs(c.w / c.h - w / h) < 0.01);
    }
  }
});

test("at the end the camera shows the whole route", () => {
  for (const [w, h] of [[390, 844], [1440, 900]] as const) {
    const c = camera(1, w, h);
    for (const s of crossing.stops) {
      assert.ok(s.x > c.x && s.x < c.x + c.w, `x of ${s.key} on ${w}`);
      assert.ok(s.y > c.y && s.y < c.y + c.h, `y of ${s.key} on ${w}`);
    }
  }
});

test("the lead rider stays on screen all the way", () => {
  for (const rtl of [false, true]) {
    for (let p = 0; p <= 1.0001; p += 0.02) {
      const c = camera(p, 390, 844, rtl);
      const q = pointAt(routeProgress(p));
      assert.ok(q.x > c.x && q.x < c.x + c.w && q.y > c.y && q.y < c.y + c.h, `p=${p}`);
    }
  }
});

test("the sampled route starts and ends at its stops and passes the Cedars", () => {
  const pts = sampleRoute(crossing.stops);
  const first = crossing.stops[0]!;
  const last = crossing.stops.at(-1)!;
  assert.deepEqual([pts[0]!.x, pts[0]!.y], [first.x, first.y]);
  assert.deepEqual([pts.at(-1)!.x, pts.at(-1)!.y], [last.x, last.y]);
  assert.ok(routePath(crossing.stops).startsWith(`M${first.x} ${first.y}C`));
});

test("only the part up to the last confirmed stop is a solid line", () => {
  const cedars = crossing.stops.find((s) => s.key === "cedars")!;
  const early = splitRoute(0.1);
  assert.equal(early.planned, "");
  const { confirmed, planned } = splitRoute(1);
  assert.ok(confirmed.endsWith(`${cedars.x} ${cedars.y}`));
  assert.ok(planned.startsWith(`M${cedars.x} ${cedars.y}`));
});
