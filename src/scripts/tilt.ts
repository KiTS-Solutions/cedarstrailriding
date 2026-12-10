// Pointer-driven 3D tilt for [data-tilt] cards (CSS in src/styles/depth.css). Attributes/custom
// properties only — all visuals live in the CSS:
//   --rx / --ry  tilt angles in deg (physical: the card leans toward the pointer, never mirrored
//                by dir="rtl"; max from data-tilt-max, default 6)
//   --nx / --ny  the same as unitless -1..1, for the depth layer's 2D counter-shift
//   --mx / --my  pointer position in % for the highlight
// Fine pointers only, and not under reduced motion; elsewhere this does nothing.
import { tiltAngles } from "./motion-math";

const DEFAULT_MAX_DEG = 6;
const BOUND = "tiltBound";

export function initTilt(root: ParentNode = document): void {
  try {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    root.querySelectorAll<HTMLElement>("[data-tilt]").forEach((el) => {
      if (el.dataset[BOUND]) return;
      el.dataset[BOUND] = "1";

      const parsed = Number.parseFloat(el.dataset.tiltMax ?? "");
      const maxDeg = Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MAX_DEG;

      let frame = 0;
      let px = 0;
      let py = 0;

      const apply = (): void => {
        frame = 0;
        const rect = el.getBoundingClientRect();
        const { rx, ry } = tiltAngles(px, py, rect, maxDeg);
        el.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
        el.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
        el.style.setProperty("--nx", (ry / maxDeg).toFixed(3));
        el.style.setProperty("--ny", (-rx / maxDeg).toFixed(3));
        if (rect.width > 0 && rect.height > 0) {
          el.style.setProperty("--mx", `${(((px - rect.left) / rect.width) * 100).toFixed(1)}%`);
          el.style.setProperty("--my", `${(((py - rect.top) / rect.height) * 100).toFixed(1)}%`);
        }
      };

      el.addEventListener(
        "pointermove",
        (e: PointerEvent) => {
          if (e.pointerType === "touch") return;
          px = e.clientX;
          py = e.clientY;
          if (!frame) frame = requestAnimationFrame(apply);
        },
        { passive: true },
      );

      el.addEventListener("pointerleave", () => {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        for (const prop of ["--rx", "--ry", "--nx", "--ny", "--mx", "--my"]) {
          el.style.removeProperty(prop);
        }
      });
    });
  } catch {
    // Decorative: never let a failure here break the page.
  }
}
