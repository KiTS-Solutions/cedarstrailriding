// One-shot count-up for [data-stat][data-count-to] (markup: src/components/CountUp.astro). The
// HTML always holds the final value; here the visible number ([data-count-value], aria-hidden)
// is reset to 0 and eased up to it once, when 60% of the stat is in view. The screen-reader text
// is a separate sr-only span that is never touched. Skipped under reduced motion.
import { countValue, formatCount } from "./motion-math";

const DURATION_MS = 1200;
const VISIBLE_RATIO = 0.6;

export function initCountUps(root: ParentNode = document): void {
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;

    const stats = Array.from(root.querySelectorAll<HTMLElement>("[data-stat][data-count-to]")).filter(
      (el) => el.dataset.countBound !== "1",
    );
    if (stats.length === 0) return;

    const run = (el: HTMLElement, out: HTMLElement, target: number, decimals: number): void => {
      const start = performance.now();
      const step = (now: number): void => {
        const t = Math.min(1, (now - start) / DURATION_MS);
        out.textContent = t >= 1 ? formatCount(target, decimals) : formatCount(countValue(target, t), decimals);
        if (t < 1) requestAnimationFrame(step);
        else el.dataset.countDone = "1";
      };
      requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          observer.unobserve(el);
          const out = el.querySelector<HTMLElement>("[data-count-value]");
          const target = Number.parseFloat(el.dataset.countTo ?? "");
          const decimals = Number.parseInt(el.dataset.countDecimals ?? "0", 10) || 0;
          if (out && Number.isFinite(target)) run(el, out, target, decimals);
        }
      },
      { threshold: VISIBLE_RATIO },
    );

    for (const el of stats) {
      const out = el.querySelector<HTMLElement>("[data-count-value]");
      const target = Number.parseFloat(el.dataset.countTo ?? "");
      if (!out || !Number.isFinite(target)) continue;
      el.dataset.countBound = "1";
      out.textContent = formatCount(0, Number.parseInt(el.dataset.countDecimals ?? "0", 10) || 0);
      observer.observe(el);
    }
  } catch {
    // Decorative: the HTML already holds the final value.
  }
}
