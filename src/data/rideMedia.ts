// Footage for the "Ride with us" look, from CTR's own masters: the homepage's films
// (scripts/encode-ride.sh) and a picture for every ride page (scripts/encode-ride-pages.sh).
// Paths have no deploy base (use withBase). Where anything was filmed is never stated on the site.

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

/** Part of a picture: left, top, right, bottom, in shares of its width and height. */
export type Box = readonly [number, number, number, number];

/**
 * The full-screen picture of a ride page. Representative, not a claim about that trail. `riders` marks
 * the people, horses and vehicles (over the whole loop for a film): the words must stay off them, and
 * tests/ride.spec.ts checks it at every size. Update the boxes whenever a picture changes.
 */
export type RidePicture = {
  wide: string;
  /** For upright screens (UPRIGHT_MEDIA). */
  phone: string;
  /** Films from the homepage, where their bottom part stays free of riders. */
  clipWide?: string;
  clipPhone?: string;
  /** Where the words go on wide screens: never mirrored, because the picture is not. */
  side: "left" | "right";
  /** Which part of the wide picture to keep on squarer screens (0 left, 100 right). */
  focus: number;
  riders: { wide: readonly Box[]; phone: readonly Box[] };
};

/** Screens that get a ride page's upright picture: phones and tablets held upright. */
export const UPRIGHT_MEDIA = "(orientation: portrait)";

const picture = (
  id: string,
  focus: number,
  wide: readonly Box[],
  phone: readonly Box[],
  film: Partial<Omit<RidePicture, "riders">> = {},
): RidePicture => ({
  wide: `/images/rides/${id}-wide.webp`,
  phone: `/images/rides/${id}-phone.webp`,
  side: "left",
  focus,
  riders: { wide, phone },
  ...film,
});

/** By ride id (src/data/trails.ts). */
export const ridePictures: Record<string, RidePicture> = {
  "mini-trail": picture("mini-trail", 45, [[0.1, 0.34, 0.38, 0.54], [0.46, 0.38, 0.6, 0.64], [0.88, 0.36, 0.96, 0.5]], [[0.22, 0.38, 0.62, 0.62]]),
  "wild-pines": picture("wild-pines", 15, [[0.13, 0.22, 0.26, 0.65], [0.41, 0.05, 0.49, 0.3]], [[0.2, 0.4, 0.37, 0.58], [0.62, 0.28, 0.72, 0.43]]),
  "pines-wild-pines": picture("pines-wild-pines", 85, [[0.56, 0.35, 0.64, 0.62], [0.66, 0.1, 0.87, 0.5]], [[0.16, 0.17, 0.42, 0.28], [0.3, 0.31, 0.78, 0.58]]),
  "rocky-trail": picture("rocky-trail", 60, [[0.2, 0.2, 0.87, 0.66]], [[0.15, 0.4, 0.92, 0.59]]),
  "green-fields": picture("green-fields", 75, [[0.38, 0.31, 0.57, 0.6], [0.66, 0.33, 0.86, 0.61]], [[0.06, 0.36, 0.45, 0.6], [0.66, 0.38, 0.92, 0.6]]),
  "panoramic-trail": picture(
    "panoramic-trail",
    30,
    [[0, 0.5, 0.3, 0.97], [0.27, 0.42, 0.52, 0.72], [0.44, 0.33, 0.7, 0.56]],
    [[0, 0.36, 1, 0.62]],
    { wide: rideClips.ridge.posterWide, phone: rideClips.ridge.posterPhone, clipWide: rideClips.ridge.wide, clipPhone: rideClips.ridge.phone, side: "right" },
  ),
  "mir-amin-palace": picture("mir-amin-palace", 65, [[0.3, 0.18, 0.9, 0.58]], [[0.2, 0.41, 0.92, 0.56]]),
  "beiteddine-palace": picture("beiteddine-palace", 55, [[0.46, 0.32, 0.64, 0.5]], [[0.33, 0.35, 0.76, 0.51]]),
  "barouk-cedars-trail": picture(
    "barouk-cedars-trail",
    85,
    [[0.53, 0.4, 1, 0.87]],
    [[0, 0.38, 0.23, 0.5], [0.38, 0.39, 0.48, 0.52], [0.83, 0.4, 1, 0.61]],
    { wide: rideClips.open.posterWide, clipWide: rideClips.open.wide },
  ),
  "marj-bisri-trail": picture(
    "marj-bisri-trail",
    50,
    [[0, 0.36, 0.22, 0.72], [0.1, 0.36, 0.86, 0.64]],
    [[0.16, 0.39, 0.96, 0.52]],
    { wide: rideClips.river.posterWide, clipWide: rideClips.river.wide, side: "right" },
  ),
  "north-to-south": picture("north-to-south", 40, [[0.2, 0.34, 0.67, 0.58]], [[0.02, 0.42, 0.97, 0.57]]),
  "private-tours": picture("private-tours", 60, [[0.15, 0.02, 0.4, 0.41], [0.6, 0.1, 0.92, 0.7]], [[0.42, 0.3, 0.97, 0.55]]),
};
