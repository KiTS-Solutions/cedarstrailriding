// Hero footage variants. Flip HERO_VARIANT to switch.
// - "v3" (live): CTR's landscape drone footage (2026-12 media drop, scripts/encode-footage.sh) as a
//   full-bleed 13 s loop on wide screens; phones in portrait keep the vertical v2 loop, which
//   follows the same act timing, so the copy hand-offs line up on both.
// - "v2": CTR's vertical (9:16) footage in a portrait panel (scripts/encode-hero-v2.sh).
// - "v1": the previous AI-generated landscape clip (scripts/encode-hero.sh), kept as a fallback.

export type HeroVariant = "v1" | "v2" | "v3";
export const HERO_VARIANT: HeroVariant = "v3";

export interface HeroMedia {
  /** "bleed" = full-screen video everywhere; "panel" = portrait video panel on wide screens. */
  layout: "bleed" | "panel";
  /** Public directory (no base prefix) holding the files below. A file name starting with "/" is
   *  a public path of its own (v3 borrows the v2 portrait loop for phones). */
  dir: string;
  /** desktop = wide screens; mobile = phones in portrait; compact = small landscape phones;
   *  lite = wide screens on a "3g" estimate (falls back to mobile when unset). */
  video: { desktop: string; mobile: string; compact: string; lite?: string };
  poster: {
    desktop: { src: string; width: number; height: number };
    mobile: string;
  };
  /** i18n keys for the copy that describes the footage itself. */
  copy: { chapter2: string; act2Body: string };
  /** Decorative particle style drawn over the footage. */
  fx: "splash" | "dust";
}

export const HERO_MEDIA: Record<HeroVariant, HeroMedia> = {
  v1: {
    layout: "bleed",
    dir: "/images/hero/v1",
    video: {
      desktop: "ride-desktop.mp4",
      mobile: "ride-mobile.mp4",
      compact: "ride-compact.mp4",
    },
    poster: {
      desktop: { src: "poster-desktop.webp", width: 1600, height: 900 },
      mobile: "poster-mobile.webp",
    },
    copy: { chapter2: "hero.chapter2", act2Body: "hero.act2.body" },
    fx: "splash",
  },
  v2: {
    layout: "panel",
    dir: "/images/hero/v2",
    video: {
      desktop: "play-hd.mp4",
      mobile: "play-mobile.mp4",
      compact: "play-compact.mp4",
    },
    poster: {
      desktop: { src: "poster-hd.webp", width: 720, height: 1280 },
      mobile: "poster-mobile.webp",
    },
    copy: { chapter2: "hero.v2.chapter2", act2Body: "hero.v2.act2.body" },
    fx: "dust",
  },
  v3: {
    layout: "bleed",
    dir: "/images/hero/v3",
    video: {
      desktop: "play-hd.mp4",
      mobile: "/images/hero/v2/play-mobile.mp4",
      compact: "play-lite.mp4",
      lite: "play-lite.mp4",
    },
    poster: {
      desktop: { src: "poster-hd.webp", width: 1280, height: 720 },
      mobile: "/images/hero/v2/poster-mobile.webp",
    },
    copy: { chapter2: "hero.v2.chapter2", act2Body: "hero.v3.act2.body" },
    fx: "dust",
  },
};

export const heroMedia = HERO_MEDIA[HERO_VARIANT];

/** Public path (no base prefix) of a hero file: relative names live in `heroMedia.dir`. */
export function heroAsset(name: string): string {
  return name.startsWith("/") ? name : `${heroMedia.dir}/${name}`;
}

/** Media query under which ScrollHero serves the mobile poster (keep the two in sync). */
export const HERO_MOBILE_MEDIA = "(max-width: 767px) and (orientation: portrait)";

/**
 * Head preloads for the hero poster (the home page's LCP image). The <picture> alone was
 * fetched at Low priority behind CSS and below-fold posters on mobile.
 */
export const heroPosterPreloads = [
  { href: heroAsset(heroMedia.poster.mobile), media: HERO_MOBILE_MEDIA },
  {
    href: heroAsset(heroMedia.poster.desktop.src),
    media: `not all and ${HERO_MOBILE_MEDIA}`,
  },
];

/** v2-only ambient section loops, same encode script. */
export const v2Clips = {
  flag: {
    video: "/images/hero/v2/ambient-flag.mp4",
    poster: "/images/hero/v2/ambient-flag.webp",
  },
  group: {
    video: "/images/hero/v2/ambient-group.mp4",
    poster: "/images/hero/v2/ambient-group.webp",
  },
  ridge: {
    video: "/images/hero/v2/ambient-ridge.mp4",
    poster: "/images/hero/v2/ambient-ridge.webp",
  },
  gallop: {
    video: "/images/hero/v2/ambient-gallop.mp4",
    poster: "/images/hero/v2/ambient-gallop.webp",
  },
} as const;

/**
 * Loops and stills from the 2026-12 media drop (scripts/encode-footage.sh): 9:16 page-band loops
 * and 16:9 gallery stills. Where they were filmed is deliberately not stated anywhere.
 */
export const footageClips = {
  vineyard: {
    video: "/images/footage/ambient-vineyard.mp4",
    poster: "/images/footage/ambient-vineyard.webp",
  },
  snow: {
    video: "/images/footage/ambient-snow.mp4",
    poster: "/images/footage/ambient-snow.webp",
  },
  river: {
    video: "/images/footage/ambient-river.mp4",
    poster: "/images/footage/ambient-river.webp",
  },
} as const;

/** CTR's own photos (2026-12 media drop), WebP at 1600 and 800 px wide. */
export const photos = {
  flagJeep: { src: "/images/photos/9P5A8051", width: 1600, height: 1066 },
  groupLine: { src: "/images/photos/9P5A8037", width: 1600, height: 1066 },
  threeRiders: { src: "/images/photos/9P5A7938", width: 1600, height: 1066 },
  rockyClimb: { src: "/images/photos/9P5A7956", width: 1600, height: 1066 },
} as const;
