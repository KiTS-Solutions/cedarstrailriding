// Opens the gallery's photos full screen in one <dialog> (src/components/PhotoViewer.astro). Without this
// script a photo is a link to its own file.
const SWIPE = 40; // px sideways before a finger counts as turning the page

export function initViewer(dialog: HTMLDialogElement, photos: HTMLAnchorElement[]): void {
  const stage = dialog.querySelector<HTMLElement>("[data-stage]");
  const count = dialog.querySelector<HTMLElement>("[data-count]");
  const caption = dialog.querySelector<HTMLElement>("[data-caption]");
  if (!stage || !count || !caption || photos.length === 0) return;
  const rtl = document.dir === "rtl";
  let current = 0;

  const wrap = (index: number): number => (index + photos.length) % photos.length;

  function show(index: number): void {
    current = wrap(index);
    const link = photos[current]!;
    const thumb = link.querySelector("img")!;
    // A new element each time, so an earlier photo can never stand under this one's number. Until the
    // large file arrives, the small one from the page fills its place.
    const photo = new Image(thumb.width, thumb.height);
    const [width, height] = [thumb.getAttribute("width") ?? "", thumb.getAttribute("height") ?? ""];
    photo.style.setProperty("--w", width);
    photo.style.setProperty("--h", height);
    photo.style.backgroundImage = `url("${thumb.currentSrc || thumb.src}")`;
    photo.alt = "";
    photo.draggable = false;
    photo.addEventListener("load", () => {
      photo.style.backgroundImage = "";
      if (photo.isConnected) for (const step of [1, -1]) new Image().src = photos[wrap(current + step)]!.href;
    });
    photo.src = link.getAttribute("href")!;
    stage!.replaceChildren(photo);
    count!.textContent = `${current + 1} / ${photos.length}`;
    caption!.textContent = thumb.alt;
  }

  photos.forEach((link, index) =>
    link.addEventListener("click", (event) => {
      // A new tab or a download was asked for.
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(index);
      dialog.showModal();
    }),
  );

  dialog.addEventListener("click", (event) => {
    const action = (event.target as Element).closest<HTMLElement>("[data-go]")?.dataset.go;
    if (action === "close") dialog.close();
    else if (action) show(current + (action === "next" ? 1 : -1));
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || !/^Arrow(Left|Right)$/.test(event.key)) return;
    event.preventDefault();
    show(current + ((event.key === "ArrowRight") !== rtl ? 1 : -1));
  });
  // Also after Escape or a phone's back button.
  dialog.addEventListener("close", () => {
    stage.replaceChildren();
    photos[current]!.focus();
  });

  let start: Touch | null = null;
  stage.addEventListener(
    "touchstart",
    (event) => {
      // Two fingers zoom; on a zoomed photo one finger moves it.
      start = event.touches.length === 1 && (visualViewport?.scale ?? 1) < 1.05 ? event.touches[0]! : null;
    },
    { passive: true },
  );
  stage.addEventListener("touchend", (event) => {
    const end = event.changedTouches[0];
    if (!start || !end) return;
    const [dx, dy] = [end.clientX - start.clientX, end.clientY - start.clientY];
    start = null;
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) show(current + (dx < 0 !== rtl ? 1 : -1));
  });
}
