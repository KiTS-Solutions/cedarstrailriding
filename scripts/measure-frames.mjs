// Scroll-smoothness measurement (PR #35's method, extended for the Phase 10 3D scenes).
//
//   node scripts/measure-frames.mjs --url http://localhost:4400/ --viewport 1440x900 --runs 3
//   node scripts/measure-frames.mjs --url http://localhost:4400/ --viewport 375x812 --cpu 4
//   node scripts/measure-frames.mjs --url ... --governor off      (3D quality governor disabled)
//   node scripts/measure-frames.mjs --url ... --expect-3d off     (baseline build with no 3D mounts; the default requires 3D)
//   node scripts/measure-frames.mjs --url ... --force-3d-off      (3D disabled via sessionStorage: isolates page cost)
//
// Serve dist/ first (`PORT=4400 npm run preview:static`). The page is scrolled end to end at
// 1 200 px/s with one window.scrollTo per requestAnimationFrame while the rAF intervals are
// recorded. An interval over 25 ms is a dropped frame; frames over 50 ms are counted separately.
//
// 3D guard: per run the script records every [data-scene3d] mount's final data-tier, whether
// data-ready was ever set, and sessionStorage["ctr-3d-off"]. A run on a page that has 3D mounts
// FAILS (exit code 2) when no mount ever drew, so the numbers can never be a vacuous pass measured
// on the static SVG fallback. `--governor off` sets the engine's test hook so a software-rendered
// WebGL context cannot make the governor bail.
import { chromium } from "@playwright/test";
import { loadavg } from "node:os";
import { writeFileSync } from "node:fs";

const SCROLL_SPEED = 1200; // px per second
const DROP_MS = 25;
const SLOW_MS = 50;
const HERO_WAIT_MS = 12_000;
const SETTLE_MS = 1_500; // after the hero plays: lets the loader probe and the engine chunk arrive

function parseArgs(argv) {
  const args = {
    url: "http://localhost:4399/",
    viewport: "1440x900",
    cpu: 1,
    runs: 3,
    governor: "on",
    expect3d: "on",
    force3dOff: false,
    dpr: 1,
    out: "",
    headless: true,
  };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    const take = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${key} needs a value`);
      return v;
    };
    if (key === "--url") args.url = take();
    else if (key === "--viewport") args.viewport = take();
    else if (key === "--cpu") args.cpu = Number(take());
    else if (key === "--runs") args.runs = Number(take());
    else if (key === "--governor") args.governor = take();
    else if (key === "--expect-3d") args.expect3d = take();
    else if (key === "--force-3d-off") args.force3dOff = true;
    else if (key === "--dpr") args.dpr = Number(take());
    else if (key === "--out") args.out = take();
    else throw new Error(`unknown flag ${key}`);
  }
  if (args.expect3d !== "on" && args.expect3d !== "off") throw new Error("--expect-3d must be on or off");
  if (args.governor !== "on" && args.governor !== "off") throw new Error("--governor must be on or off");
  const m = /^(\d+)x(\d+)$/.exec(args.viewport);
  if (!m) throw new Error("--viewport must look like 1440x900");
  args.width = Number(m[1]);
  args.height = Number(m[2]);
  if (!(args.cpu >= 1) || !(args.runs >= 1)) throw new Error("--cpu and --runs must be >= 1");
  return args;
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length / 2;
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[Math.floor(mid)];
}

function percentile(values, q) {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))];
}

/** Runs inside the page: scrolls to the bottom at a fixed speed and returns the rAF intervals. */
function scrollAndRecord({ speed }) {
  return new Promise((resolve) => {
    const intervals = [];
    const stamps = []; // rAF timestamp at the END of each interval (same clock as performance.now)
    let last = 0;
    let y = window.scrollY;
    const frame = (t) => {
      if (last !== 0) {
        const dt = t - last;
        intervals.push(dt);
        stamps.push(t);
        y += (speed * dt) / 1000;
      }
      last = t;
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      if (y >= maxY) {
        window.scrollTo({ top: maxY, behavior: "instant" });
        resolve({ intervals, stamps, distance: maxY });
        return;
      }
      window.scrollTo({ top: y, behavior: "instant" });
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

/** Installed before any page script: remembers every mount's data-ready / data-tier history. */
function installProbe() {
  const log = { ready: new Set(), tiers: new Map(), events: [] };
  window.__scene3dProbe = log;
  const note = (el) => {
    if (!(el instanceof Element) || !el.hasAttribute("data-scene3d")) return;
    const kind = el.getAttribute("data-scene3d");
    if (el.hasAttribute("data-ready") && !log.ready.has(kind)) {
      log.ready.add(kind);
      log.events.push({ t: performance.now(), kind, what: "ready" });
    }
    const tier = el.getAttribute("data-tier");
    if (tier !== null) {
      const seen = log.tiers.get(kind) ?? [];
      if (seen[seen.length - 1] !== tier) {
        seen.push(tier);
        log.events.push({ t: performance.now(), kind, what: `tier${tier}` });
      }
      log.tiers.set(kind, seen);
    }
  };
  const start = () => {
    const mo = new MutationObserver((records) => {
      for (const r of records) note(r.target);
    });
    mo.observe(document, { subtree: true, attributes: true, attributeFilter: ["data-ready", "data-tier"] });
    document.querySelectorAll("[data-scene3d]").forEach(note);
  };
  if (document.documentElement) start();
  else document.addEventListener("readystatechange", start, { once: true });
}

async function oneRun(browser, args, runIndex) {
  const context = await browser.newContext({
    viewport: { width: args.width, height: args.height },
    deviceScaleFactor: args.dpr,
    isMobile: args.width < 768,
    hasTouch: args.width < 768,
  });
  try {
    return await oneRunIn(context, args, runIndex);
  } finally {
    await context.close().catch(() => {});
  }
}

async function oneRunIn(context, args, runIndex) {
  const page = await context.newPage();
  if (args.governor === "off") {
    // Init scripts run before <html> exists, so set the flag once the root element is there.
    await page.addInitScript(() => {
      const set = () => {
        if (!document.documentElement) return false;
        document.documentElement.dataset.scene3dGovernor = "off";
        return true;
      };
      if (!set()) {
        const mo = new MutationObserver(() => {
          if (set()) mo.disconnect();
        });
        mo.observe(document, { childList: true });
      }
    });
  }
  if (args.force3dOff) {
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem("ctr-3d-off", "1");
      } catch {
        /* storage unavailable */
      }
    });
  }
  await page.addInitScript(installProbe);

  const loadStart = loadavg()[0];
  await page.goto(args.url, { waitUntil: "load" });
  const session = await context.newCDPSession(page);
  if (args.cpu > 1) await session.send("Emulation.setCPUThrottlingRate", { rate: args.cpu });

  // The 3D loader only probes/imports once the hero reaches data-mode="play" (or 4 s after load).
  // Starting the scroll earlier would measure the static fallback.
  const heroState = await page
    .waitForFunction(() => document.querySelector("[data-hero]")?.getAttribute("data-mode") === "play", null, {
      timeout: HERO_WAIT_MS,
    })
    .then(() => "play")
    .catch(() => "timeout");
  await page.waitForTimeout(SETTLE_MS);
  if (heroState === "timeout") await page.waitForTimeout(4_000);

  const mountCount = await page.evaluate(() => document.querySelectorAll("[data-scene3d]").length);
  const { intervals, stamps, distance } = await page.evaluate(scrollAndRecord, { speed: SCROLL_SPEED });

  // Let a last frame land, then read the 3D state.
  await page.waitForTimeout(300);
  const scene = await page.evaluate(() => {
    const probe = window.__scene3dProbe;
    const mounts = Array.from(document.querySelectorAll("[data-scene3d]")).map((el) => {
      const kind = el.getAttribute("data-scene3d");
      return {
        kind,
        finalTier: el.getAttribute("data-tier"),
        tierHistory: probe?.tiers.get(kind) ?? [],
        everReady: probe?.ready.has(kind) ?? false,
        readyNow: el.hasAttribute("data-ready"),
        hasCanvas: el.querySelector("canvas") !== null,
      };
    });
    let sessionOff = null;
    try {
      sessionOff = sessionStorage.getItem("ctr-3d-off");
    } catch {
      sessionOff = "unreadable";
    }
    return { mounts, events: probe?.events ?? [], sessionOff, governorHook: document.documentElement.dataset.scene3dGovernor ?? null };
  });
  if (args.governor === "off" && scene.governorHook !== "off") {
    throw new Error("governor hook was not applied (data-scene3d-governor missing on <html>)");
  }
  const loadEnd = loadavg()[0];

  // Long frames (> 50 ms) with the 3D events (tier change / first ready) that landed in or just
  // before them; a tier change inside a long frame means the rebuild is the hitch.
  const longFrames = [];
  intervals.forEach((dt, i) => {
    if (dt <= SLOW_MS) return;
    const end = stamps[i];
    const near = scene.events.filter((e) => e.t >= end - dt - 50 && e.t <= end + 50).map((e) => `${e.kind}:${e.what}`);
    longFrames.push({ endMs: Math.round(end), dtMs: Math.round(dt), scrollPct: Math.round((i / intervals.length) * 100), near3d: near });
  });
  const dropped = intervals.filter((d) => d > DROP_MS).length;
  const slow = intervals.filter((d) => d > SLOW_MS).length;
  const anyDrew = scene.mounts.some((m) => m.everReady);
  return {
    run: runIndex + 1,
    heroState,
    mountCount,
    distancePx: Math.round(distance),
    frames: intervals.length,
    droppedFrames: dropped,
    droppedPct: Number(((dropped / intervals.length) * 100).toFixed(2)),
    over50ms: slow,
    p50ms: Number(percentile(intervals, 0.5).toFixed(1)),
    p95ms: Number(percentile(intervals, 0.95).toFixed(1)),
    maxMs: Number(Math.max(...intervals).toFixed(1)),
    scene3d: scene.mounts,
    events3d: scene.events.map((e) => ({ ...e, t: Math.round(e.t) })),
    longFrames,
    sessionOff: scene.sessionOff,
    governorHook: scene.governorHook,
    governorBailed: scene.sessionOff === "1",
    anyDrew,
    loadAvg1m: { start: Number(loadStart.toFixed(2)), end: Number(loadEnd.toFixed(2)) },
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const browser = await chromium.launch({ headless: args.headless });
  const runs = [];
  try {
    for (let i = 0; i < args.runs; i++) {
      const r = await oneRun(browser, args, i);
      runs.push(r);
      const draws = r.scene3d.map((m) => `${m.kind}:${m.everReady ? "drew" : "static"}/tier${m.finalTier}`).join(" ");
      console.error(
        `run ${r.run}: ${r.frames} frames, dropped ${r.droppedPct}% (${r.droppedFrames}), >50ms ${r.over50ms}, p95 ${r.p95ms}ms, max ${r.maxMs}ms | ${draws || "no 3D mounts"} | bailed=${r.governorBailed} | load ${r.loadAvg1m.start}->${r.loadAvg1m.end}`,
      );
    }
  } finally {
    await browser.close();
  }

  // 3D is required unless the run is a baseline (--expect-3d off) or 3D is forced off: a URL with
  // zero mounts, or mounts that never drew, is a vacuous measurement of the static page and fails.
  const expect3d = !args.force3dOff && args.expect3d === "on";
  const vacuousRuns = expect3d ? runs.filter((r) => !r.anyDrew).map((r) => r.run) : [];
  const vacuous = vacuousRuns.length > 0;
  const summary = {
    url: args.url,
    viewport: args.viewport,
    cpuThrottle: args.cpu,
    dpr: args.dpr,
    governor: args.governor,
    force3dOff: args.force3dOff,
    scrollSpeedPxPerSec: SCROLL_SPEED,
    dropThresholdMs: DROP_MS,
    runs,
    median: {
      droppedPct: Number(median(runs.map((r) => r.droppedPct)).toFixed(2)),
      over50ms: median(runs.map((r) => r.over50ms)),
      p95ms: Number(median(runs.map((r) => r.p95ms)).toFixed(1)),
    },
    worst: {
      droppedPct: Math.max(...runs.map((r) => r.droppedPct)),
      over50ms: Math.max(...runs.map((r) => r.over50ms)),
    },
    expected3d: expect3d,
    vacuous,
    vacuousRuns,
    loadAvg1mAtFinish: Number(loadavg()[0].toFixed(2)),
  };
  if (args.out) writeFileSync(args.out, `${JSON.stringify(summary, null, 2)}\n`);
  console.log(JSON.stringify({ ...summary, runs: undefined, runSummaries: runs.map((r) => ({ run: r.run, droppedPct: r.droppedPct, over50ms: r.over50ms })) }));
  if (vacuous) {
    console.error(`FAIL: run(s) ${vacuousRuns.join(", ")} never drew a 3D scene (no mount ever got data-ready, or the page has no 3D mounts); numbers are not valid. Pass --expect-3d off for a baseline build.`);
    process.exit(2);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.stack : err);
  process.exit(1);
});
