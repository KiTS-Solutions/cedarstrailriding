// The lazy WebGL engine (Phase 10, spec § 5). Loaded by loader.ts once a scene nears the viewport.
// One OGL Renderer, so one WebGL context and one canvas; the canvas is parented into whichever
// mount is most visible. Scenes (ridge, cedar) are created lazily and kept. rAF runs only while a
// mount is on screen, and a frame-time governor steps the quality tier down, then bails out to the
// build-time SVG fallbacks for the rest of the session. Purely decorative: everything here fails
// soft into the illustrations the server already rendered.
//
// Start-up work is spread out, not paid in one frame: from start() each scene is built in slices
// (CPU geometry, then each buffer upload and shader compile/link on their own) a few milliseconds
// per idle callback, nearest mount first. A mount only gets its canvas (and data-ready) once its
// scene is fully built; until then its fallback stays, and the frame loop adds a small slice per
// frame, so a scene that was not ready in time still builds without a long frame.
import { Renderer } from "ogl";
import { clamp01, sectionProgress } from "../motion-math.ts";
import { rememberSessionOff } from "./session-off.ts";
import { createGovernor, resumeGovernor, stepGovernor, TIERS } from "./quality.ts";
import type { Governor, Tier } from "./quality.ts";
import { buildCedarScene } from "./cedar-scene.ts";
import { buildRidgeScene } from "./ridge-scene.ts";
import type { SceneImpl } from "./scene-types.ts";
import { drain } from "./steps.ts";
import type { Steps } from "./steps.ts";

/** A frame interval longer than this is a pause (hidden tab, bfcache, scroll-away), not slowness. */
const GAP_MS = 250;
const POINTER_EASE = 0.1;
const DRAW_EPSILON = 0.0002;
/** Build time spent per idle callback / per frame while a scene is still being prepared. */
const IDLE_SLICE_MS = 6;
const FRAME_SLICE_MS = 5;
/** An idle callback that never finds idle time still runs after this long (with a small slice). */
const IDLE_TIMEOUT_MS = 400;
/** Where requestIdleCallback is missing (Safari). */
const IDLE_FALLBACK_MS = 50;

type Kind = "ridge" | "cedar";

/**
 * What each scene's progress is measured on. The brief says "the mount's closest section", but
 * both sections are far taller than their mount: #trails is the ridge band PLUS nine cards (about
 * 2,300 px at 1440), so by section progress the band is on screen for 0 to ~0.48 and the lines
 * (progress * 1.6 - line * 0.08) never get past ~77% drawn before it scrolls away; #about on a
 * phone is ~1,230 px, so the cedar panel is only ~60% assembled when it is centred and has left
 * before progress 0.5. Measured on the mount itself, "0.5" is the scene centred on screen: the
 * cedar is whole then and the lines draw in as the band passes. One-word flip to "section" per scene.
 */
const PROGRESS_BOX: Record<Kind, "section" | "mount"> = { ridge: "mount", cedar: "mount" };

type MountState = {
  el: HTMLElement;
  kind: Kind;
  /** The box whose passage through the viewport drives the scene (see PROGRESS_BOX). */
  box: Element;
  /** Last reported visible ratio (0 = off screen). */
  ratio: number;
  w: number;
  h: number;
  /** Frames drawn since the canvas was parented here (data-ready follows the first one). */
  drawn: number;
};

let started = false;

export function start(mounts: HTMLElement[], tier: Tier): void {
  if (started || tier === 0) return;
  started = true;

  const rtl = document.documentElement.dir === "rtl";
  const governorOff = document.documentElement.dataset.scene3dGovernor === "off";
  const finePointer = matchMedia("(pointer: fine)").matches;

  let currentTier: 1 | 2 = tier;
  let renderer: Renderer;
  try {
    renderer = new Renderer({
      dpr: Math.min(window.devicePixelRatio || 1, TIERS[currentTier].dpr),
      alpha: true,
      // Premultiplied output (the shaders write premultiplied colour) keeps antialiased edges
      // against the transparent sky free of a dark fringe.
      premultipliedAlpha: true,
      antialias: currentTier === 2,
    });
  } catch (err) {
    bail(mounts);
    console.warn(err instanceof Error ? err.message : err);
    return;
  }
  const gl = renderer.gl;
  const canvas = gl.canvas;
  canvas.dataset.scene3dCanvas = "";
  canvas.setAttribute("aria-hidden", "true");

  const states: MountState[] = mounts.map((el) => ({
    el,
    kind: el.dataset.scene3d === "cedar" ? "cedar" : "ridge",
    box: PROGRESS_BOX[el.dataset.scene3d === "cedar" ? "cedar" : "ridge"] === "mount" ? el : (el.closest("section") ?? el),
    ratio: 0,
    w: 0,
    h: 0,
    drawn: 0,
  }));
  const scenes = new Map<Kind, SceneImpl>();
  /** Scenes still being built, in the order they will be advanced. */
  const builds = new Map<Kind, Steps<SceneImpl>>();
  /** Built scenes that have not yet had a warm-up draw (see warmUp). */
  const unwarmed = new Set<Kind>();
  let idleHandle = 0;
  let idleIsCallback = false;

  let active: MountState | null = null;
  let off = false;
  let paused = false;
  let raf = 0;
  let lastT = 0;
  let dirty = true;
  /** Frames to skip drawing after a reparent + resize (see attach). */
  let settle = 0;
  let governor: Governor = createGovernor(currentTier);
  let lastProgress = -1;
  const pointerTarget: [number, number] = [0, 0];
  const pointer: [number, number] = [0, 0];
  let lastPointer: [number, number] = [NaN, NaN];

  const beginBuild = (m: MountState): void => {
    if (scenes.has(m.kind) || builds.has(m.kind)) return;
    builds.set(
      m.kind,
      m.kind === "ridge"
        ? buildRidgeScene(gl, { tier: currentTier, lines: Number(m.el.dataset.lines) || 0, rtl })
        : buildCedarScene(gl, { tier: currentTier, rtl }),
    );
  };

  const finishBuild = (kind: Kind, scene: SceneImpl): void => {
    builds.delete(kind);
    scenes.set(kind, scene);
    unwarmed.add(kind);
    // The canvas may already be sized for this kind's mount; a scene built later learns its size here.
    if (active && active.kind === kind && active.w > 0 && active.h > 0) scene.resize(active.w, active.h);
    dirty = true;
  };

  /** Advance the pending builds for about `budgetMs` (at least one slice), `first` before the rest. */
  const pump = (budgetMs: number, first?: Kind): void => {
    const t0 = performance.now();
    const order = [...builds.keys()].sort((a, b) => Number(b === first) - Number(a === first));
    try {
      for (const kind of order) {
        const job = builds.get(kind);
        if (!job) continue;
        for (;;) {
          const r = job.next();
          if (r.done) {
            finishBuild(kind, r.value);
            break;
          }
          if (performance.now() - t0 >= budgetMs) return;
        }
      }
    } catch (err) {
      // A build that throws (a context that died mid-build): static fallbacks for the rest of the visit.
      shutdown(true);
      console.warn(err instanceof Error ? err.message : err);
    }
  };

  /** A warm-up overwrites the canvas, so it needs the canvas off screen and not parked on a mount
   *  whose last frame is still the one a scroll-back would show. */
  const canWarm = (): boolean => !off && !anyVisible() && !active?.el.hasAttribute("data-ready");

  /**
   * The first draw of a scene is where the GPU driver finishes compiling and linking its shaders and
   * takes its first buffer upload, which can stall a frame. So draw each built scene once while no
   * mount is on screen: the canvas is hidden, scissored to one pixel so the fill is free, and marked
   * dirty so the next visible frame redraws it properly. Returns whether it drew.
   */
  const warmUp = (): boolean => {
    if (!canWarm()) return false;
    for (const kind of unwarmed) {
      const scene = scenes.get(kind);
      unwarmed.delete(kind);
      if (!scene) continue;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, 1, 1);
      try {
        scene.draw(0, [0, 0]);
      } finally {
        gl.disable(gl.SCISSOR_TEST);
      }
      dirty = true;
      lastProgress = -1;
      return true;
    }
    return false;
  };

  /** Build `m`'s scene right now, in this call (a tier change redraws at once, as it always did). */
  const buildNow = (m: MountState): void => {
    beginBuild(m);
    const job = builds.get(m.kind);
    if (!job) return;
    builds.delete(m.kind);
    scenes.set(m.kind, drain(job));
  };

  /** Drop every pending build; return() runs each job's cleanup, freeing what a half-built scene created. */
  const abandonBuilds = (): void => {
    for (const job of builds.values()) job.return(undefined as unknown as SceneImpl);
    builds.clear();
  };

  const cancelIdle = (): void => {
    if (idleHandle === 0) return;
    if (idleIsCallback) cancelIdleCallback(idleHandle);
    else window.clearTimeout(idleHandle);
    idleHandle = 0;
  };

  /** Keep building while the page is idle, so scenes are ready before their mount scrolls in. */
  const scheduleIdle = (): void => {
    if (off || idleHandle !== 0) return;
    if (builds.size === 0 && (unwarmed.size === 0 || !canWarm())) return; // a warm-up waits for the canvas to be off screen
    const run = (deadline?: IdleDeadline): void => {
      idleHandle = 0;
      if (off) return;
      let slice = IDLE_SLICE_MS;
      if (deadline) slice = Math.min(slice, deadline.didTimeout ? Math.max(deadline.timeRemaining(), 2) : deadline.timeRemaining());
      if (builds.size > 0) pump(slice, active?.kind);
      else warmUp(); // one warm-up per callback, never in the same task as a build slice
      scheduleIdle();
    };
    idleIsCallback = typeof requestIdleCallback === "function";
    idleHandle = idleIsCallback
      ? requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS })
      : window.setTimeout(run, IDLE_FALLBACK_MS);
  };

  /** setSize writes inline px that would beat the stylesheet's 100%; hand sizing back to CSS. */
  const sizeCanvas = (m: MountState): void => {
    renderer.setSize(m.w, m.h);
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    scenes.get(m.kind)?.resize(m.w, m.h);
    dirty = true;
  };

  /** Move the canvas into `m`. The mount it leaves loses data-ready (its fallback returns); a mount
   *  that merely scrolls off screen keeps the canvas and its data-ready, so re-entering it does not
   *  flash the fallback back in. */
  const attach = (m: MountState): void => {
    if (m === active) return;
    if (active) active.el.removeAttribute("data-ready");
    active = m;
    m.drawn = 0;
    m.el.appendChild(canvas);
    sizeCanvas(m);
    // Reparenting and resizing makes the browser reallocate the drawing buffer at the new mount's
    // size; drawing in the same frame piles that and the first full-size draw into one long frame.
    // Flush the resize now and draw on the next frame. The mount is not data-ready yet, so its
    // fallback is still showing and nothing visible changes.
    gl.flush();
    settle = 1;
    lastProgress = -1;
  };

  const pick = (): MountState | null => {
    let best: MountState | null = null;
    for (const m of states) {
      if (m.ratio > 0 && m.w > 0 && m.h > 0 && (!best || m.ratio > best.ratio)) best = m;
    }
    return best;
  };

  const anyVisible = (): boolean => states.some((m) => m.ratio > 0);

  const shutdown = (releaseContext: boolean): void => {
    if (off) return;
    off = true;
    loopId++;
    cancelAnimationFrame(raf);
    io.disconnect();
    ro.disconnect();
    window.removeEventListener("pagehide", onPageHide);
    window.removeEventListener("pageshow", onPageShow);
    window.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    cancelIdle();
    abandonBuilds();
    canvas.remove();
    for (const m of states) m.el.removeAttribute("data-ready");
    bail(mounts);
    for (const s of scenes.values()) {
      try {
        s.dispose();
      } catch {
        /* a lost context has nothing left to free */
      }
    }
    scenes.clear();
    if (releaseContext) gl.getExtension("WEBGL_lose_context")?.loseContext();
  };

  const setTier = (next: 1 | 2): void => {
    currentTier = next;
    renderer.dpr = Math.min(window.devicePixelRatio || 1, TIERS[next].dpr);
    for (const s of scenes.values()) s.dispose();
    scenes.clear(); // rebuilt at the new tier's mesh and point counts
    unwarmed.clear();
    abandonBuilds();
    for (const m of states) m.el.dataset.tier = String(next);
    if (active) buildNow(active);
    for (const m of states) beginBuild(m);
    scheduleIdle();
    if (active) sizeCanvas(active);
  };

  /** Bumped on every run/halt so a callback still queued by a stopped loop can never revive it. */
  let loopId = 0;

  const frame = (t: number): void => {
    if (off) return;

    const gap = lastT === 0 ? 0 : t - lastT;
    lastT = t;
    if (gap > GAP_MS) governor = resumeGovernor(governor);
    else if (gap > 0 && !governorOff) {
      governor = stepGovernor(governor, gap);
      if (governor.tier !== currentTier) {
        if (governor.tier === 0) {
          shutdown(true);
          return;
        }
        setTier(governor.tier);
        governor = resumeGovernor(governor);
      }
    }

    const m = active;
    if (!m) return;
    if (settle > 0) {
      settle--;
      return;
    }

    // data-ready trails the first drawn frame by one frame so the canvas's opacity transition
    // (0 -> 1 over the fallback) always has a computed 0 to start from.
    if (m.drawn > 0 && !m.el.hasAttribute("data-ready")) m.el.setAttribute("data-ready", "");

    // Not built yet (scrolled in faster than the idle slices got there): build a slice, draw nothing,
    // leave the fallback showing. Nothing is drawn or marked ready before the scene is complete.
    const scene = scenes.get(m.kind);
    if (!scene) {
      pump(FRAME_SLICE_MS, m.kind);
      return;
    }

    pointer[0] += (pointerTarget[0] - pointer[0]) * POINTER_EASE;
    pointer[1] += (pointerTarget[1] - pointer[1]) * POINTER_EASE;
    const rect = m.box.getBoundingClientRect();
    const progress = clamp01(sectionProgress(rect.top, rect.height, window.innerHeight));
    const moved =
      dirty ||
      Math.abs(progress - lastProgress) > DRAW_EPSILON ||
      Math.abs(pointer[0] - lastPointer[0]) > DRAW_EPSILON ||
      Math.abs(pointer[1] - lastPointer[1]) > DRAW_EPSILON;
    if (!moved) return;
    dirty = false;
    lastProgress = progress;
    lastPointer = [pointer[0], pointer[1]];
    scene.draw(progress, [pointer[0], pointer[1]]);
    unwarmed.delete(m.kind); // a real draw has done the warm-up's job
    m.drawn++;
  };

  const run = (): void => {
    if (off || paused || raf !== 0 || !anyVisible()) return;
    lastT = 0;
    governor = resumeGovernor(governor);
    const id = ++loopId;
    const loop = (t: number): void => {
      if (id !== loopId) return;
      raf = requestAnimationFrame(loop);
      frame(t);
    };
    raf = requestAnimationFrame(loop);
  };

  const halt = (): void => {
    loopId++;
    cancelAnimationFrame(raf);
    raf = 0;
  };

  const sync = (): void => {
    const next = pick();
    if (next) attach(next);
    if (anyVisible()) run();
    else {
      halt();
      scheduleIdle(); // nothing on screen: the moment to warm up any scene not yet drawn
    }
  };

  const onPageHide = (): void => {
    paused = true;
    halt();
  };
  const onPageShow = (): void => {
    paused = false;
    sync();
  };
  const onContextLost = (): void => shutdown(false);
  const onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType === "touch") return;
    pointerTarget[0] = (e.clientX / window.innerWidth) * 2 - 1;
    pointerTarget[1] = (e.clientY / window.innerHeight) * 2 - 1;
  };

  const byEl = new Map<Element, MountState>(states.map((m) => [m.el, m]));
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const m = byEl.get(e.target);
        if (m) m.ratio = e.isIntersecting ? Math.max(e.intersectionRatio, 0.001) : 0;
      }
      sync();
    },
    { threshold: [0, 0.25, 0.5, 0.75, 1] },
  );
  const ro = new ResizeObserver((entries) => {
    for (const e of entries) {
      const m = byEl.get(e.target);
      if (!m) continue;
      m.w = e.contentRect.width;
      m.h = e.contentRect.height;
      if (m === active) {
        if (m.w > 0 && m.h > 0) sizeCanvas(m);
      }
    }
    sync();
  });

  canvas.addEventListener("webglcontextlost", onContextLost);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);
  if (finePointer) window.addEventListener("pointermove", onPointerMove, { passive: true });
  for (const m of states) {
    io.observe(m.el);
    ro.observe(m.el);
  }

  // Start building now, nearest mount first (the loader started us because one is close).
  const vh = window.innerHeight;
  const gap = (el: HTMLElement): number => {
    const r = el.getBoundingClientRect();
    return r.top > vh ? r.top - vh : r.bottom < 0 ? -r.bottom : 0;
  };
  for (const m of [...states].sort((a, b) => gap(a.el) - gap(b.el))) beginBuild(m);
  scheduleIdle();
}

/** Static fallback for the rest of the visit: tier 0 on every mount, remembered for the session. */
function bail(mounts: HTMLElement[]): void {
  for (const mount of mounts) {
    mount.dataset.tier = "0";
    mount.removeAttribute("data-ready");
  }
  rememberSessionOff();
}
