// Plays the homepage's looping films (Film.astro) and keeps every pause button (FilmToggle.astro)
// in step. Posters are enough on their own: nothing here runs without motion, on Save-Data or 2G.
import { PHONE_MEDIA, SCRUB_MEDIA } from "../../data/rideMedia";
import { track } from "./track";

interface NetworkInfo {
  effectiveType?: string;
  saveData?: boolean;
}

const LOAD_MARGIN = "300px 0px";
const STAY = 200; // ms a film must stay near before it downloads, so flinging past costs nothing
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
  const scrubbed = matchMedia(SCRUB_MEDIA).matches; // then scrub.ts drives those films
  const films = [...root.querySelectorAll<HTMLVideoElement>("video[data-film]")].filter(
    (v) => !(scrubbed && v.dataset.film === "scrub"),
  );
  if (films.length === 0) return;
  started = true; // Astro runs a component script once per page, but be safe on re-entry.

  const toggles = [...root.querySelectorAll<HTMLButtonElement>("[data-film-toggle]")];
  const phone = matchMedia(PHONE_MEDIA);
  const visible = new Set<HTMLVideoElement>();
  let paused = false;

  const attach = (v: HTMLVideoElement): void => {
    const src = phone.matches ? v.dataset.phone : v.dataset.wide;
    if (!src || v.getAttribute("src") === src) return;
    delete v.dataset.playing; // back to the poster until the new cut has frames
    v.preload = "auto";
    v.src = src;
  };

  const play = (v: HTMLVideoElement): void => {
    if (paused || document.hidden) return;
    attach(v);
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
    if (next) films.forEach((v) => v.pause());
    else visible.forEach(play);
  }

  for (const b of toggles) {
    b.hidden = false;
    b.addEventListener("click", () => {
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
        if (v.dataset.film === "eager") load();
        else waiting.set(v, window.setTimeout(load, STAY));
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
      v.pause();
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
    visible.forEach((v) => (document.hidden ? v.pause() : play(v)));
  });
  // Turning a phone swaps the vertical cut for the wide one, and back.
  phone.addEventListener("change", () => {
    films.filter((v) => v.getAttribute("src")).forEach((v) => {
      attach(v);
      if (visible.has(v)) play(v);
    });
  });
}
