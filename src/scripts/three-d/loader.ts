// Gated lazy loader for the 3D engine (spec § 5 "Loading"). Nothing 3D is fetched unless the
// device allows it, the hero clip has started (or 4 s after load), and a mount's section is
// within half a viewport of the screen. Otherwise the server-rendered SVG fallbacks stay.
import { can3D, initialTier, type Tier } from "./quality.ts";
import { readSessionOff, rememberSessionOff } from "./session-off.ts";

const HERO_FALLBACK_MS = 4000;
const ROOT_MARGIN = "50% 0px";
/** Tailwind `md`: below this the phone tier applies. */
const NARROW_QUERY = "(max-width: 767px)";

type NavigatorWithHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

/** Throwaway context, released straight away so it never counts against the page's GL budget. */
function hasWebgl(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** Calls `go` once: when the hero reaches data-mode="play", or 4 s after `load`, whichever is first. */
function whenHeroPlays(go: () => void): void {
  let done = false;
  let observer: MutationObserver | undefined;
  let timer: number | undefined;

  const fire = (): void => {
    if (done) return;
    done = true;
    observer?.disconnect();
    if (timer !== undefined) window.clearTimeout(timer);
    go();
  };

  const hero = document.querySelector<HTMLElement>("[data-hero]");
  if (hero?.dataset.mode === "play") {
    fire();
    return;
  }
  if (hero) {
    observer = new MutationObserver(() => {
      if (hero.dataset.mode === "play") fire();
    });
    observer.observe(hero, { attributes: true, attributeFilter: ["data-mode"] });
  }

  const armTimer = (): void => {
    if (!done) timer = window.setTimeout(fire, HERO_FALLBACK_MS);
  };
  if (document.readyState === "complete") armTimer();
  else window.addEventListener("load", armTimer, { once: true });
}

function setTier(mounts: HTMLElement[], tier: Tier): void {
  for (const mount of mounts) mount.dataset.tier = String(tier);
}

export function initScene3D(): void {
  const mounts = Array.from(document.querySelectorAll<HTMLElement>("[data-scene3d]"));
  if (mounts.length === 0) return;

  const nav = navigator as NavigatorWithHints;
  const cheapEnv = {
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    saveData: nav.connection?.saveData === true,
    deviceMemory: nav.deviceMemory,
    sessionOff: readSessionOff(),
  };
  // Cheap checks first, synchronously: no GL context is created while the hero is still starting.
  if (!can3D({ ...cheapEnv, webgl: true })) {
    setTier(mounts, 0);
    return;
  }

  whenHeroPlays(() => {
    // The WebGL probe (a throwaway context) waits until the hero clip has started, so it never
    // competes with LCP or the clip start. The tier is assigned here, before observing.
    if (!can3D({ ...cheapEnv, webgl: hasWebgl() })) {
      setTier(mounts, 0);
      return;
    }
    const tier = initialTier({
      coarse: matchMedia("(pointer: coarse)").matches,
      narrow: matchMedia(NARROW_QUERY).matches,
    });
    setTier(mounts, tier);

    // Observe each mount's section, not the mount: #about and #trails are content-visibility:auto
    // (.defer-render), which makes descendants' intersections unreliable until they render.
    const targets = new Set<Element>(mounts.map((m) => m.closest("section") ?? m));
    let loading = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (loading || !entries.some((e) => e.isIntersecting)) return;
        loading = true;
        io.disconnect();
        import("./scene3d-engine.ts")
          .then((engine) => engine.start(mounts, tier))
          .catch((err: unknown) => {
            // The chunk failed to load (network, a deploy swapping hashed files) or start() threw:
            // same outcome as any other bail, fallbacks for the rest of the visit.
            setTier(mounts, 0);
            for (const mount of mounts) mount.removeAttribute("data-ready");
            rememberSessionOff();
            console.warn(err instanceof Error ? err.message : err);
          });
      },
      { rootMargin: ROOT_MARGIN },
    );
    targets.forEach((el) => io.observe(el));
  });
}
