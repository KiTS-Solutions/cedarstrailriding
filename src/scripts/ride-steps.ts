// "Your ride, step by step" (src/components/home/RideSteps.astro). Marks the step nearest the
// viewport centre: `data-active="N"` on the section (drives the sticky visual's cross-fade in the
// component's CSS) and aria-current="step" on that <li>. State only, no motion, so it also runs
// under reduced motion. The server HTML is the finished state (step 0 active, every step readable).
import { activeStep } from "./motion-math";

/** A thin band across the middle of the viewport: a step is "current" while it crosses it. */
const ROOT_MARGIN = "-45% 0px -45% 0px";

export function initRideSteps(root: HTMLElement): void {
  try {
    const list = root.querySelector<HTMLElement>("[data-ride-steps]");
    if (!list || !("IntersectionObserver" in window)) return;
    const steps = Array.from(list.querySelectorAll<HTMLElement>(":scope > li"));
    if (steps.length === 0) return;

    const crossing = new Set<number>();
    let current = -1;

    const setActive = (index: number): void => {
      if (index === current) return;
      current = index;
      root.dataset.active = String(index);
      steps.forEach((step, i) => {
        if (i === index) step.setAttribute("aria-current", "step");
        else step.removeAttribute("aria-current");
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const index = steps.indexOf(entry.target as HTMLElement);
          if (index < 0) continue;
          if (entry.isIntersecting) crossing.add(index);
          else crossing.delete(index);
        }
        if (crossing.size === 0) return; // between two steps: keep the last one
        const indices = Array.from(crossing);
        const centers = indices.map((i) => {
          const r = steps[i].getBoundingClientRect();
          return r.top + r.height / 2;
        });
        setActive(indices[activeStep(centers, window.innerHeight / 2)]);
      },
      { rootMargin: ROOT_MARGIN },
    );
    steps.forEach((step) => observer.observe(step));
  } catch {
    // Decorative state: never let a failure here break the page.
  }
}
