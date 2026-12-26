// Pure maths for the homepage's scroll-driven scenes, plus the one listener they share. The maths has
// no DOM access, so it runs under node --experimental-strip-types.

/** Keep `v` between `lo` and `hi`; NaN becomes `lo`. */
export function clamp(v: number, lo = 0, hi = 1): number {
  if (!(v > lo)) return lo;
  return v > hi ? hi : v;
}

/** How far a chapter taller than the screen has scrolled past it: 0 at its first screen, 1 at its last. */
export function chapterProgress(top: number, height: number, viewport: number): number {
  const travel = height - viewport;
  return travel > 0 ? clamp(-top / travel) : 0;
}

const FADE = 0.1;

/** Opacity of something shown from `from` to `to`, fading over the 0.1 on either side of the window. */
export function fadeWindow(p: number, from: number, to: number): number {
  return Math.min(clamp((p - from) / FADE + 1), clamp((to - p) / FADE + 1));
}

/** Slow at both ends. */
export function ease(t: number): number {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
}

/** Call `cb` with a chapter's progress, at most once a frame and only while it is on screen. */
export function onChapterScroll(el: HTMLElement, cb: (p: number) => void): void {
  let queued = false;
  const run = (): void => {
    queued = false;
    const r = el.getBoundingClientRect();
    cb(chapterProgress(r.top, r.height, window.innerHeight));
  };
  const queue = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(run);
  };
  new IntersectionObserver(([entry]) => {
    queue(); // once more on the way out, so a fast scroll never leaves it half way
    if (entry?.isIntersecting) window.addEventListener("scroll", queue, { passive: true });
    else window.removeEventListener("scroll", queue);
  }).observe(el);
  window.addEventListener("resize", queue, { passive: true });
  queue();
}
