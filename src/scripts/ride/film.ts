// Plays the looping films of the homepage and the ride pages (Film.astro) and keeps
// every pause button (FilmToggle.astro) in step. Posters are enough on their own: nothing here runs without motion, on Save-Data or 2G.
import { PHONE_MEDIA, SCRUB_MEDIA } from "../../data/rideMedia";
import { track } from "./track";

interface NetworkInfo {
  effectiveType?: string;
  saveData?: boolean;
}

const LOAD_MARGIN = "300px 0px";
const STAY = 200; // ms a film must stay near before it downloads, so flinging past costs nothing
const FAST = 1; // screens scrolled in that time: still flinging (a busy phone may be late to notice), wait again
const PLAY_THRESHOLD = 0.25;

export function motionAllowed(): boolean {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const c = (navigator as Navigator & { connection?: NetworkInfo }).connection;
  return !(c?.saveData || /2g/.test(c?.effectiveType ?? ""));
}

/** After `load`, so the poster (LCP), fonts and styles never share bandwidth with a film. */
export function afterLoad(run: () => void): void {
  if (document.readyState === "complete") run();
  else window.addEventListener("load", run, { once: true });
}

/** Once loaded and the visitor has moved: `load` alone would pull in the chapter under the fold. */
export function afterFirstScroll(run: () => void): void {
  afterLoad(() => {
    if (window.scrollY > 0) run();
    else window.addEventListener("scroll", run, { once: true, passive: true });
  });
}

let started = false;

export function initFilms(root: ParentNode): void {
  if (started || !motionAllowed() || !("IntersectionObserver" in window)) return;
  const films = [...root.querySelectorAll<HTMLVideoElement>("video[data-film]")];
  if (films.length === 0) return;
  started = true; // Astro runs a component script once per page, but be safe on re-entry.

  const toggles = [...root.querySelectorAll<HTMLButtonElement>("[data-film-toggle]")];
  const phoneMedia = (v: HTMLVideoElement): MediaQueryList => matchMedia(v.dataset.phoneMedia ?? PHONE_MEDIA);
  /** The cut for this screen; some ride pages have a film for one of the two only. */
  const sourceOf = (v: HTMLVideoElement): string | undefined => (phoneMedia(v).matches ? v.dataset.phone : v.dataset.wide) || undefined;
  /** Films that scroll with the page belong to scrub.ts for as long as the screen is wide enough. */
  const scrub = matchMedia(SCRUB_MEDIA);
  const lent = (v: HTMLVideoElement): boolean => scrub.matches && v.dataset.film === "scrub";
  const mine = (): HTMLVideoElement[] => films.filter((v) => !lent(v));
  const visible = new Set<HTMLVideoElement>();
  let paused = false;

  const attach = (v: HTMLVideoElement): void => {
    if (lent(v)) return;
    const src = sourceOf(v);
    if (v.getAttribute("src") === (src ?? null)) return;
    delete v.dataset.playing; // back to the poster until the new cut has frames
    if (!src) {
      v.removeAttribute("src");
      v.load(); // drops the other screen's cut
      return;
    }
    v.preload = "auto";
    v.loop = true;
    v.src = src;
  };

  const play = (v: HTMLVideoElement): void => {
    if (paused || document.hidden || lent(v)) return;
    attach(v);
    if (!v.getAttribute("src")) return;
    v.play().catch((err: unknown) => {
      // Low-power mode and strict autoplay policies refuse: offer the play button instead. Anything
      // else (interrupted by a pause, failed download) just leaves the poster up.
      if (err instanceof DOMException && err.name === "NotAllowedError") setPaused(true);
    });
  };

  function setPaused(next: boolean): void {
    paused = next;
    for (const b of toggles) {
      b.toggleAttribute("data-paused", next);
      b.setAttribute("aria-label", (next ? b.dataset.labelPlay : b.dataset.labelPause) ?? "");
    }
    if (next) mine().forEach((v) => v.pause());
    else visible.forEach(play);
  }

  /** Nothing to pause on a screen that only has a picture. */
  const showToggles = (): void => toggles.forEach((b) => (b.hidden = !mine().some(sourceOf)));
  showToggles();
  /** Phones in low-power mode let a video play only after a tap that touched it. One press of play counts
   *  for all of them: load() on a film without a file downloads nothing. */
  const unlock = (): void => {
    for (const v of mine()) {
      if (visible.has(v)) continue; // about to play
      if (v.getAttribute("src")) {
        v.play().catch(() => {});
        v.pause();
      } else v.load();
    }
  };
  for (const b of toggles) {
    b.addEventListener("click", () => {
      if (paused) unlock();
      setPaused(!paused);
      track("hero_video_toggle", { state: paused ? "paused" : "playing" });
    });
  }

  const waiting = new Map<HTMLVideoElement, number>();
  const loader = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const v = e.target as HTMLVideoElement;
        window.clearTimeout(waiting.get(v));
        if (!e.isIntersecting) continue;
        const load = (): void => {
          loader.unobserve(v);
          if (paused) return; // the play button attaches it
          attach(v);
          if (visible.has(v)) play(v);
        };
        const settle = (from: number): void => {
          const next = (): void => (Math.abs(window.scrollY - from) > FAST * innerHeight ? settle(window.scrollY) : load());
          waiting.set(v, window.setTimeout(next, STAY));
        };
        if (v.dataset.film === "eager") load();
        else settle(window.scrollY);
      }
    },
    { rootMargin: LOAD_MARGIN },
  );
  const seen = (v: HTMLVideoElement, onScreen: boolean): void => {
    if (onScreen) {
      visible.add(v);
      if (v.getAttribute("src")) play(v); // otherwise the loader starts it
    } else {
      visible.delete(v);
      if (!lent(v)) v.pause();
    }
  };
  const player = new IntersectionObserver(
    (entries) => entries.forEach((e) => seen(e.target as HTMLVideoElement, e.isIntersecting)),
    { threshold: PLAY_THRESHOLD },
  );
  // A pinned screen (.ride-cover) stays in place under the chapter sliding over it, so "on screen" is
  // no test for "seen". Its track crosses the bottom edge of the window exactly until it is covered.
  const coverPlayer = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        const v = e.target.querySelector<HTMLVideoElement>("video[data-film]");
        if (v) seen(v, e.isIntersecting);
      }),
    { rootMargin: "-99% 0px 0px 0px" },
  );
  const watch = (v: HTMLVideoElement): void => {
    v.addEventListener("playing", () => (v.dataset.playing = "true"));
    loader.observe(v);
    const cover = v.closest(".ride-cover");
    if (cover) coverPlayer.observe(cover);
    else player.observe(v);
  };

  afterLoad(() => films.filter((v) => v.dataset.film === "eager").forEach(watch));
  afterFirstScroll(() => films.filter((v) => v.dataset.film !== "eager").forEach(watch));

  document.addEventListener("visibilitychange", () => {
    visible.forEach((v) => (document.hidden && !lent(v) ? v.pause() : play(v)));
  });
  // Turning a phone swaps the vertical cut for the wide one, and back.
  films.forEach((v) => {
    phoneMedia(v).addEventListener("change", () => {
      showToggles();
      if (!v.getAttribute("src") && !visible.has(v)) return;
      attach(v);
      if (visible.has(v)) play(v);
    });
  });
  // A window made narrower or wider: take the crew film back, or lend it out.
  scrub.addEventListener("change", () => {
    showToggles();
    for (const v of films.filter((film) => film.dataset.film === "scrub")) {
      if (lent(v)) v.pause();
      else if (visible.has(v)) play(v);
      else if (v.getAttribute("src")) attach(v);
    }
  });
}
