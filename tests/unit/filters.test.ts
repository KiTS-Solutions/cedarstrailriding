import { test } from "node:test";
import assert from "node:assert/strict";
import { fit, levelOf, readFilters, timeOf, writeFilters } from "../../src/scripts/ride/filters.ts";

test("a ride fits when every fact it has is the wanted one", () => {
  assert.equal(fit({ time: "short", level: "beginner" }, { time: "short", level: "beginner" }), "yes");
  assert.equal(fit({ time: null, level: null }, { time: null, level: null }), "yes");
  assert.equal(fit({ time: "long", level: null }, { time: "long", level: null }), "yes");
});

test("a fact the owner has not given means ask, never a silent no", () => {
  assert.equal(fit({ time: "short", level: null }, { time: "short", level: "beginner" }), "ask");
  assert.equal(fit({ time: null, level: null }, { time: "days", level: null }), "ask");
});

test("a known fact that differs rules the ride out, whatever else is unknown", () => {
  assert.equal(fit({ time: "short", level: null }, { time: "days", level: "beginner" }), "no");
  assert.equal(fit({ time: "long", level: "scenic" }, { time: "long", level: "adventure" }), "no");
});

test("time comes from the minutes, or from being a ride of several days", () => {
  assert.equal(timeOf({ durationMinutes: 40, group: "shouf" }), "short");
  assert.equal(timeOf({ durationMinutes: 60, group: "shouf" }), "short");
  assert.equal(timeOf({ durationMinutes: 90, group: "shouf" }), "long");
  assert.equal(timeOf({ durationMinutes: null, group: "multiday" }), "days");
  assert.equal(timeOf({ durationMinutes: null, group: "private" }), null);
});

test("level comes from the owner's word for it", () => {
  assert.equal(levelOf({ difficulty: "Beginner-Friendly" }), "beginner");
  assert.equal(levelOf({ difficulty: "Scenic Ride" }), "scenic");
  assert.equal(levelOf({ difficulty: "Adventure/Challenging" }), "adventure");
  assert.equal(levelOf({ difficulty: null }), null);
});

test("filters are read from the address, and nonsense in it is ignored", () => {
  assert.deepEqual(readFilters("?time=days&level=scenic"), { time: "days", level: "scenic" });
  assert.deepEqual(readFilters("?time=forever&level=toString"), { time: null, level: null });
});

test("filters are written to the address next to whatever else is there", () => {
  assert.equal(writeFilters("?utm_source=ig&time=days", { time: "short", level: null }), "?utm_source=ig&time=short");
  assert.equal(writeFilters("?time=days", { time: null, level: null }), "");
});
