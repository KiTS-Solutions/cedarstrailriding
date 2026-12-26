// A chapter that is covered by the next one keeps its place on screen (.ride-cover, ride.css), so the
// browser thinks a button on it is in view. When the keyboard reaches one, go to where it shows.
export function initCoveredFocus(root: ParentNode): void {
  for (const cover of root.querySelectorAll<HTMLElement>(".ride-cover")) {
    cover.addEventListener("focusin", (event) => {
      const el = event.target as HTMLElement;
      // After the browser's own scrolling for the focus change.
      requestAnimationFrame(() => {
        if (document.activeElement !== el) return;
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (!top || !el.contains(top)) cover.scrollIntoView({ block: "start", behavior: "instant" });
      });
    });
  }
}
