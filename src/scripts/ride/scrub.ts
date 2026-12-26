// The crew scene on wide screens with a mouse or trackpad: the scene is pinned (Crew.astro's CSS) and
// scrolling moves the film, pulling the camera away from the rider. Elsewhere film.ts loops the clip.
import { SCRUB_MEDIA } from "../../data/rideMedia";
import { afterFirstScroll, motionAllowed } from "./film";
import { clamp, fadeWindow, onChapterScroll } from "./scroll-math";

const HOLD = 0.12; // share of the scene before the film starts moving
const MOVE = 0.8; // share it moves for
const FOLLOW = 0.25; // how much of the gap to the wanted frame each step closes (smooths wheel steps)
const FRAME = 1 / 24;

export function initScrub(scene: HTMLElement): void {
  const media = matchMedia(SCRUB_MEDIA);
  const video = scene.querySelector<HTMLVideoElement>("video");
  const lines = [...scene.querySelectorAll<HTMLElement>("[data-line]")].map((el) => {
    const [from = 0, to = 1] = (el.dataset.line ?? "").split(" ").map(Number);
    return { el, from, to };
  });
  let progress = 0;
  let ready = false;

  // The file runs backwards (scripts/encode-ride.sh), so scrolling down counts down.
  const wanted = (v: HTMLVideoElement): number => (1 - clamp((progress - HOLD) / MOVE)) * (v.duration - FRAME);
  // WebKit can report the first frame before the length: a wrong target then would seek for ever.
  const lengthKnown = (v: HTMLVideoElement): boolean => Number.isFinite(v.duration) && v.duration > FRAME;
  // One seek at a time: asking again before `seeked` makes browsers drop frames.
  const step = (): void => {
    if (!video || !ready || video.seeking) return;
    const gap = wanted(video) - video.currentTime;
    if (Math.abs(gap) < FRAME) return;
    video.currentTime += Math.abs(gap) < FRAME * 3 ? gap : gap * FOLLOW;
  };

  onChapterScroll(scene, (p) => {
    progress = p;
    for (const { el, from, to } of lines) el.style.opacity = media.matches ? String(fadeWindow(p, from, to)) : "";
    step();
  });

  if (!video || !media.matches || !motionAllowed()) return;
  const settle = (): void => {
    // `seeked` can arrive while the video still calls itself seeking (WebKit): look again next frame.
    if (video.seeking) requestAnimationFrame(settle);
    else step();
  };
  video.addEventListener("seeked", () => {
    if (!ready) return;
    video.dataset.playing = "true"; // frame 0 is the far end of the shot, so only show it from here
    settle();
  });
  const start = (): void => {
    if (ready || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !lengthKnown(video)) return;
    ready = true;
    video.currentTime = wanted(video);
  };
  video.addEventListener("loadeddata", start);
  video.addEventListener("durationchange", start);
  // Fetched whole, so every frame is at hand: seeking a streamed clip waits on the network.
  const load = async (): Promise<void> => {
    try {
      const res = await fetch(video.dataset.wide ?? "");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      video.loop = false;
      video.preload = "auto";
      video.src = URL.createObjectURL(await res.blob());
    } catch (err) {
      console.debug("[ride] crew film unavailable, keeping the picture:", err);
    }
  };
  afterFirstScroll(() => {
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        near.disconnect();
        void load();
      },
      { rootMargin: "100% 0px" },
    );
    near.observe(scene);
  });
}
