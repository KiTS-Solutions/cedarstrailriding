// The time and level filters of the ride list (src/sections/TrailsSection.astro). The page is complete
// without this script: it only hides rides, and moves those we cannot place into the "ask us" list, so a
// ride whose length or level the owner has not given never disappears without a word.
import type { Trail } from "../../data/trails";

export type Time = "short" | "long" | "days";
export type Level = "beginner" | "scenic" | "adventure";
export type Filters = { time: Time | null; level: Level | null };

const TIMES: readonly string[] = ["short", "long", "days"] satisfies Time[];
const LEVELS: readonly string[] = ["beginner", "scenic", "adventure"] satisfies Level[];
const asTime = (v: string | null | undefined): Time | null => (v && TIMES.includes(v) ? (v as Time) : null);
const asLevel = (v: string | null | undefined): Level | null => (v && LEVELS.includes(v) ? (v as Level) : null);

export function timeOf(trail: Pick<Trail, "durationMinutes" | "group">): Time | null {
  if (trail.durationMinutes !== null) return trail.durationMinutes <= 60 ? "short" : "long";
  return trail.group === "multiday" ? "days" : null;
}

const levels: Record<NonNullable<Trail["difficulty"]>, Level> = {
  "Beginner-Friendly": "beginner",
  "Scenic Ride": "scenic",
  "Adventure/Challenging": "adventure",
};
export function levelOf(trail: Pick<Trail, "difficulty">): Level | null {
  return trail.difficulty && levels[trail.difficulty];
}

/** "no" when a known fact differs, otherwise "ask" when a wanted fact is unknown, otherwise "yes". */
export function fit(ride: Filters, want: Filters): "yes" | "ask" | "no" {
  const pairs = [[ride.time, want.time], [ride.level, want.level]].filter(([, wanted]) => wanted !== null);
  if (pairs.some(([has, wanted]) => has !== null && has !== wanted)) return "no";
  return pairs.some(([has]) => has === null) ? "ask" : "yes";
}

export function readFilters(search: string): Filters {
  const params = new URLSearchParams(search);
  return { time: asTime(params.get("time")), level: asLevel(params.get("level")) };
}

export function writeFilters(search: string, filters: Filters): string {
  const params = new URLSearchParams(search);
  for (const name of ["time", "level"] as const) {
    const value = filters[name];
    if (value) params.set(name, value);
    else params.delete(name);
  }
  const query = params.toString();
  return query && `?${query}`;
}

export function initFilters(form: HTMLFormElement): void {
  const page = document;
  const ask = page.querySelector<HTMLElement>("[data-ask]");
  const askList = ask?.querySelector("ul");
  const count = page.querySelector<HTMLElement>("[data-count]");
  const clear = page.querySelector<HTMLButtonElement>("[data-clear]");
  if (!ask || !askList || !count || !clear) return;

  const groups = [...page.querySelectorAll<HTMLElement>("[data-trail-group]")];
  const rides = groups.flatMap((group) => {
    const list = group.querySelector("ul");
    return list ? [...list.querySelectorAll<HTMLElement>("[data-ride]")].map((el) => ({ el, list })) : [];
  });

  const wanted = (): Filters => {
    const data = new FormData(form);
    return { time: asTime(String(data.get("time"))), level: asLevel(String(data.get("level"))) };
  };
  const show = (want: Filters): void => {
    let shown = 0;
    // In the owner's order, so the lists keep it however often rides move between them.
    for (const { el, list } of rides) {
      const answer = fit({ time: asTime(el.dataset.time), level: asLevel(el.dataset.level) }, want);
      el.hidden = answer === "no";
      (answer === "ask" ? askList : list).append(el);
      if (answer === "yes") shown += 1;
    }
    const filtered = want.time !== null || want.level !== null;
    for (const group of groups) group.hidden = filtered && !group.querySelector("[data-ride]:not([hidden])");
    ask.hidden = askList.children.length === 0;
    clear.hidden = !filtered;
    const text = shown === 0 ? count.dataset.none : count.dataset.some?.replace("{n}", String(shown));
    if (text && count.textContent !== text) count.textContent = text;
  };
  const choose = (filters: Filters): void => {
    for (const name of ["time", "level"] as const) {
      const box = form.querySelector<HTMLInputElement>(`input[name="${name}"][value="${filters[name] ?? ""}"]`);
      if (box) box.checked = true;
    }
    show(filters);
  };

  form.addEventListener("change", () => {
    const want = wanted();
    show(want);
    history.replaceState(history.state, "", location.pathname + writeFilters(location.search, want) + location.hash);
  });
  clear.addEventListener("click", () => {
    const none: Filters = { time: null, level: null };
    choose(none);
    history.replaceState(history.state, "", location.pathname + writeFilters(location.search, none));
    form.querySelector<HTMLInputElement>("input")?.focus(); // the button has just gone
  });
  form.addEventListener("submit", (event) => event.preventDefault());

  // The address decides, not the boxes a browser ticks again by itself on reload or Back.
  const start = (): void => {
    const filters = readFilters(location.search);
    if (filters.time || filters.level || wanted().time || wanted().level) choose(filters);
  };
  start();
  window.addEventListener("pageshow", start);
}
