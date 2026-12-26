// Footage for the "Ride with us" homepage, cut by scripts/encode-ride.sh from CTR's own masters.
// Paths have no deploy base (use withBase). Where a clip was filmed is never stated on the site.

export type RideClip = { wide: string; phone: string; posterWide: string; posterPhone: string };

const clip = (name: string): RideClip => ({
  wide: `/images/ride/${name}-wide.mp4`,
  phone: `/images/ride/${name}-phone.mp4`,
  posterWide: `/images/ride/${name}-wide.webp`,
  posterPhone: `/images/ride/${name}-phone.webp`,
});

export const rideClips = {
  open: clip("open"),
  crew: clip("crew"),
  canter: clip("canter"),
  pines: clip("pines"),
  river: clip("river"),
  ridge: clip("ridge"),
  snow: clip("snow"),
  sunset: clip("sunset"),
} as const satisfies Record<string, RideClip>;

/** Screens that get the vertical cut (Film.astro, film.ts and the poster preloads must agree). */
export const PHONE_MEDIA = "(max-width: 767px) and (orientation: portrait)";

/** Where scrolling moves the crew film (scrub.ts); everywhere else it plays by itself. Crew.astro's CSS
    pins the scene under the same condition. */
export const SCRUB_MEDIA = "(min-width: 768px) and (pointer: fine) and (scripting: enabled)";

/** Head preloads for the opening poster, the home page's LCP image. */
export const openingPosterPreloads = [
  { href: rideClips.open.posterPhone, media: PHONE_MEDIA },
  { href: rideClips.open.posterWide, media: `not all and ${PHONE_MEDIA}` },
];
