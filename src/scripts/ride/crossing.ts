// Brings the crossing map to life: while its screen is pinned, scrolling rides the route. Without this
// script, or with reduced motion, Crossing.astro's finished map stays as it is.
import { camera, planAt, pointAt, pulledBack, routeLength, routeProgress, splitRoute, stopShare } from "./route-math";
import { fadeWindow, onChapterScroll } from "./scroll-math";

const RIDER_GAP = 17; // pixels between riders
const FADE = 0.04; // share of the scene a caption fades over

export function initCrossing(section: HTMLElement): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // The tall section behind the ride sits in a `scripting` media query (Crossing.astro). Browsers that
  // don't know it (Safari 16) have nothing to scroll through, so they keep the finished map.
  if (!matchMedia("(scripting: enabled)").matches) return;
  const svg = section.querySelector<SVGSVGElement>("svg");
  const [confirmed, planned] = section.querySelectorAll<SVGPathElement>("[data-route]");
  const km = section.querySelector<HTMLElement>("[data-km]");
  const day = section.querySelector<HTMLElement>("[data-day]");
  if (!svg || !confirmed || !planned || !km || !day) return;

  const riders = [...section.querySelectorAll<SVGGElement>("[data-rider]")];
  const stops = [...section.querySelectorAll<SVGGElement>("[data-stop]")].map((el) => ({
    el,
    share: stopShare(Number(el.dataset.index)),
  }));
  const captions = [...section.querySelectorAll<HTMLElement>("[data-cap]")].map((el) => {
    const [from = 0, to = 1] = (el.dataset.cap ?? "").split(" ").map(Number);
    return { el, from, to };
  });
  const rtl = document.documentElement.dir === "rtl";
  const dayText = day.dataset.day ?? "";
  section.dataset.live = "";

  // The free space between the closing words and the plan, where the whole country goes on phones.
  const end = section.querySelector<HTMLElement>(".end");
  const count = section.querySelector<HTMLElement>(".count");
  const planLine = count?.querySelector<HTMLElement>("p");
  let room: { top: number; bottom: number } | undefined;
  let size = "";
  const measure = (w: number, h: number): void => {
    if (size === `${w} ${h}` || !end || !count || !planLine) return;
    size = `${w} ${h}`;
    room = { top: end.offsetTop + end.offsetHeight + 16, bottom: count.offsetTop + planLine.offsetTop - 8 };
  };
  void document.fonts.ready.then(() => (size = ""));

  onChapterScroll(section, (p) => {
    measure(svg.clientWidth, svg.clientHeight);
    const view = camera(p, svg.clientWidth, svg.clientHeight, rtl, room);
    const unit = view.w / svg.clientWidth; // map units per pixel
    const t = routeProgress(p);
    const back = pulledBack(p);
    svg.setAttribute("viewBox", `${view.x} ${view.y} ${view.w} ${view.h}`);
    svg.style.setProperty("--u", String(unit));
    svg.toggleAttribute("data-far", back > 0.4);

    const line = splitRoute(t);
    confirmed.setAttribute("d", line.confirmed);
    planned.setAttribute("d", line.planned);
    riders.forEach((el, i) => {
      const at = pointAt(t - (i * RIDER_GAP * unit) / routeLength);
      el.setAttribute("transform", `translate(${at.x} ${at.y})`);
    });
    for (const { el, share } of stops) el.toggleAttribute("data-reached", t >= share - 0.012);

    const plan = planAt(t);
    km.textContent = String(plan.km);
    day.textContent = dayText.replace("{day}", String(plan.day));
    for (const { el, from, to } of captions) {
      const o = fadeWindow(p, from, to, FADE);
      el.style.opacity = String(o);
      el.toggleAttribute("data-off", o < 0.5);
    }
  });

  // Tabbing to the button at the end rides there: it is on the pinned screen, so the browser itself
  // would not scroll.
  section.querySelector("a")?.addEventListener("focus", () => {
    const r = section.getBoundingClientRect();
    if (r.bottom > window.innerHeight * 1.2) window.scrollBy({ top: r.bottom - window.innerHeight, behavior: "instant" });
  });
}
