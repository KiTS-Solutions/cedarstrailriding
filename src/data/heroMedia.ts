// Loops, stills and photos used by the inner pages (the homepage's own films: rideMedia.ts).

/** Loops cut from the vertical master (scripts/encode-hero-v2.sh). */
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
