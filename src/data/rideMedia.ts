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
  /** Closer in, for the ride list: 800 px, and 704 px for phones. */
  card: string;
  cardSmall: string;
  /** Films from the homepage, where their bottom part stays free of riders. */
  clipWide?: string;
  clipPhone?: string;
  /** Where the words go on wide screens: never mirrored, because the picture is not. */
  side: "left" | "right";
  /** How much of a wide screen's width the words may use, from that side (1 = all of it). */
  room: number;
  /** On upright screens: how far to move the picture up, as a share of the screen (it grows as much). */
  lift?: number;
  /** Which part of the wide picture to keep on squarer screens (0 left, 100 right). */
  focus: number;
  riders: { wide: readonly Box[]; phone: readonly Box[] };
};

/** Screens that get a ride page's upright picture: phones and tablets held upright. */
export const UPRIGHT_MEDIA = "(orientation: portrait)";

/** Head preloads for such a picture, the page's LCP image. */
export const picturePreloads = (p: Pick<RidePicture, "wide" | "phone">, upright = UPRIGHT_MEDIA) => [
  { href: p.phone, media: upright },
  { href: p.wide, media: `not all and ${upright}` },
];

const picture = (
  id: string,
  focus: number,
  wide: readonly Box[],
  phone: readonly Box[],
  film: Partial<Omit<RidePicture, "riders">> = {},
): RidePicture => ({
  wide: `/images/rides/${id}-wide.webp`,
  phone: `/images/rides/${id}-phone.webp`,
  card: `/images/rides/${id}-card.webp`,
  cardSmall: `/images/rides/${id}-card-s.webp`,
  side: "left",
  room: 1,
  focus,
  riders: { wide, phone },
  ...film,
});

/** By ride id (src/data/trails.ts). */
export const ridePictures: Record<string, RidePicture> = {
  "mini-trail": picture("mini-trail", 45, [[0.1, 0.34, 0.38, 0.54], [0.46, 0.38, 0.6, 0.64], [0.88, 0.36, 0.96, 0.5]], [[0.27, 0.3, 0.73, 0.57]]),
  "wild-pines": picture("wild-pines", 15, [[0.13, 0.22, 0.26, 0.63], [0.41, 0.05, 0.49, 0.3]], [[0.22, 0.3, 0.43, 0.53], [0.71, 0.16, 0.84, 0.36]]),
  "pines-wild-pines": picture("pines-wild-pines", 85, [[0.56, 0.35, 0.64, 0.62], [0.66, 0.1, 0.87, 0.5]], [[0.14, 0.08, 0.43, 0.21], [0.3, 0.23, 0.84, 0.55]]),
  "rocky-trail": picture("rocky-trail", 60, [[0.22, 0.28, 0.47, 0.51], [0.51, 0.14, 0.6, 0.34], [0.5, 0.43, 0.64, 0.65], [0.65, 0.3, 0.82, 0.61], [0.78, 0.18, 0.88, 0.38]], [[0.04, 0.35, 0.4, 0.47], [0.44, 0.3, 0.58, 0.4], [0.46, 0.42, 0.62, 0.53], [0.62, 0.35, 0.82, 0.51], [0.8, 0.31, 0.96, 0.42]]),
  "green-fields": picture("green-fields", 75, [[0.38, 0.31, 0.57, 0.6], [0.66, 0.33, 0.86, 0.61]], [[0.02, 0.29, 0.46, 0.57], [0.66, 0.31, 0.98, 0.57]]),
  "panoramic-trail": picture(
    "panoramic-trail",
    75,
    [[0, 0.58, 0.21, 0.97], [0.2, 0.47, 0.4, 0.76], [0.39, 0.44, 0.52, 0.65], [0.52, 0.34, 0.7, 0.53]],
    [[0, 0.42, 0.22, 0.62], [0.2, 0.41, 0.56, 0.59], [0.5, 0.36, 0.9, 0.53]],
    { wide: rideClips.ridge.posterWide, phone: rideClips.ridge.posterPhone, clipWide: rideClips.ridge.wide, clipPhone: rideClips.ridge.phone, side: "right", room: 0.5, lift: 0.2 },
  ),
  "mir-amin-palace": picture("mir-amin-palace", 65, [[0.3, 0.18, 0.9, 0.58]], [[0.2, 0.41, 0.92, 0.56]]),
  "beiteddine-palace": picture("beiteddine-palace", 55, [[0.46, 0.32, 0.64, 0.5]], [[0.33, 0.35, 0.76, 0.51]]),
  "barouk-cedars-trail": picture(
    "barouk-cedars-trail",
    50,
    [[0.53, 0.4, 1, 0.87]],
    [[0, 0.38, 0.23, 0.5], [0.38, 0.39, 0.48, 0.52], [0.83, 0.4, 1, 0.61]],
    { wide: rideClips.open.posterWide, clipWide: rideClips.open.wide, room: 0.5 },
  ),
  "marj-bisri-trail": picture(
    "marj-bisri-trail",
    50,
    [[0, 0.36, 0.22, 0.72], [0.1, 0.38, 0.86, 0.61]],
    [[0.16, 0.39, 0.96, 0.52]],
    { wide: rideClips.river.posterWide, clipWide: rideClips.river.wide, side: "right", room: 0.8 },
  ),
  "north-to-south": picture("north-to-south", 40, [[0.2, 0.34, 0.67, 0.58]], [[0.02, 0.42, 0.97, 0.57]]),
  "private-tours": picture("private-tours", 60, [[0.15, 0.13, 0.4, 0.53], [0.6, 0.21, 0.92, 0.82]], [[0.42, 0.3, 0.97, 0.55]], { room: 0.55 }),
};

export type PageId = "trails" | "treks" | "groups" | "horses" | "about" | "gallery" | "faq" | "contact" | "privacy" | "404";

/** The picture on top of a page (PageTop.astro). Its upright cut is 4:5: that top is not a full screen. */
export type PagePicture = Omit<RidePicture, "card" | "cardSmall" | "clipWide" | "clipPhone" | "lift"> & {
  /** Which part of the wide picture to keep on low, wide screens (0 top, 100 bottom). */
  focusY: number;
  /** Where the title goes: over the ground at the bottom, or in the sky at the top. */
  place: "top" | "bottom";
  /** The most lines the title may take on wide screens, where the words get only part of the width. */
  lines: number;
};

/** Where the upright cut is used: it is a small file for phones, too small for a tablet. */
export const PAGE_UPRIGHT_MEDIA = "(orientation: portrait) and (max-width: 767px)";

const top = (id: PageId, wide: readonly Box[], phone: readonly Box[], more: Partial<PagePicture> = {}): PagePicture => ({
  wide: `/images/pages/${id}-wide.webp`,
  phone: `/images/pages/${id}-phone.webp`,
  side: "left",
  room: 1,
  focus: 50,
  focusY: 100,
  place: "bottom",
  lines: 1,
  riders: { wide, phone },
  ...more,
});

/** Cut by scripts/encode-pages.sh. Representative, like the ride pictures; `riders` works the same way. */
export const pagePictures: Record<PageId, PagePicture> = {
  trails: top(
    "trails",
    [[0.03, 0.34, 0.19, 0.74], [0.3, 0.31, 0.41, 0.66], [0.44, 0.27, 0.54, 0.58], [0.54, 0.26, 0.63, 0.56], [0.6, 0.22, 0.68, 0.5], [0.69, 0.24, 0.77, 0.5], [0.85, 0.17, 0.92, 0.42]],
    [[0.02, 0.18, 0.28, 0.59], [0.35, 0.14, 0.6, 0.5], [0.61, 0.13, 0.79, 0.48], [0.76, 0.09, 0.95, 0.4]],
    { side: "right", room: 0.78, focus: 0, focusY: 62 },
  ),
  treks: top(
    "treks",
    [[0.49, 0.13, 0.55, 0.44], [0.45, 0.36, 0.52, 0.68], [0.43, 0.62, 0.49, 1]],
    [[0.49, 0.12, 0.56, 0.29], [0.44, 0.25, 0.52, 0.43], [0.41, 0.39, 0.49, 0.6]],
    { side: "right", room: 0.43, focusY: 40, lines: 3 },
  ),
  groups: top(
    "groups",
    [[0.12, 0.43, 0.24, 0.71], [0.26, 0.39, 0.36, 0.64], [0.34, 0.38, 0.44, 0.61], [0.44, 0.36, 0.53, 0.58], [0.53, 0.34, 0.58, 0.54], [0.58, 0.33, 0.68, 0.54], [0.84, 0.31, 0.91, 0.47]],
    [[0.03, 0.34, 0.26, 0.61], [0.23, 0.33, 0.45, 0.58], [0.47, 0.31, 0.68, 0.54], [0.66, 0.29, 0.8, 0.5], [0.8, 0.27, 1, 0.5]],
    { focus: 40 },
  ),
  horses: top(
    "horses",
    [[0.05, 0.37, 0.39, 0.96], [0.35, 0.32, 0.59, 0.96], [0.8, 0.25, 0.94, 1]],
    [[0, 0.33, 0.38, 0.83], [0.31, 0.29, 0.77, 0.83]],
    { room: 0.8, focus: 20, focusY: 0, place: "top" },
  ),
  about: top(
    "about",
    [[0.03, 0.48, 0.07, 0.67], [0.18, 0.49, 0.27, 0.69], [0.36, 0.46, 0.45, 0.69], [0.49, 0.47, 0.6, 0.73], [0.76, 0.47, 0.9, 0.74]],
    [[0.07, 0.17, 0.36, 0.53], [0.51, 0.19, 0.89, 0.58]],
  ),
  gallery: top(
    "gallery",
    [[0.65, 0, 0.72, 0.34], [0.65, 0.32, 0.72, 0.8], [0.5, 0.61, 0.61, 1]],
    [[0.35, 0, 0.5, 0.32], [0.09, 0.17, 0.3, 0.62]],
    { room: 0.48, focusY: 60 },
  ),
  faq: top("faq", [[0.41, 0.28, 0.62, 0.66], [0.65, 0.16, 0.67, 0.28], [0.7, 0.18, 0.8, 0.35]], [[0.19, 0.17, 0.73, 0.61], [0.81, 0.03, 0.86, 0.17], [0.94, 0.06, 1, 0.25]]),
  contact: top("contact", [[0.49, 0.57, 0.63, 1], [0.16, 0.36, 0.23, 0.53], [0.47, 0.36, 0.5, 0.45]], [[0.23, 0.25, 0.39, 0.44]], { room: 0.47, focusY: 75 }),
  privacy: top(
    "privacy",
    [[0.27, 0.46, 0.33, 0.76], [0.49, 0.04, 0.51, 0.18], [0.52, 0, 0.53, 0.05]],
    [[0.36, 0.33, 0.41, 0.43], [0.45, 0.27, 0.48, 0.34], [0.47, 0.21, 0.51, 0.28]],
    { side: "right", room: 0.64, focus: 40 },
  ),
  "404": top("404", [], []),
};

/** CTR's photo of three riders, WebP at 1600 and 800 px wide (the homepage's crew chapter). */
export const threeRiders = { src: "/images/pages/three-riders", width: 1600, height: 1066 } as const;
