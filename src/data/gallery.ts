export type GalleryImage = {
  id: string;
  src: string;
  /** i18n key for the alt text (gallery.alt.<id>). */
  altKey: string;
  width: number;
  height: number;
};

// CTR's own photos and footage stills (2026-12 media drop, scripts/encode-footage.sh: CTR owns
// it all and it is free to use), the v2 footage stills (scripts/encode-hero-v2.sh) and the three
// TripAdvisor photos (brief/07_image_assets.md section A). Alt text never names a place.
// Order is the masonry reading order: landscape and portrait items alternate.
export const galleryImages: GalleryImage[] = [
  { id: "still-crest", src: "/images/footage/still-crest.webp", altKey: "gallery.alt.still-crest", width: 1024, height: 576 },
  { id: "flag-sunset", src: "/images/hero/v2/ambient-flag.webp", altKey: "gallery.alt.flag-sunset", width: 540, height: 960 },
  { id: "photo-flag-jeep", src: "/images/photos/9P5A8051-800.webp", altKey: "gallery.alt.photo-flag-jeep", width: 800, height: 534 },
  { id: "tripadvisor-01", src: "/images/gallery/tripadvisor_01_1440x960.jpg", altKey: "gallery.alt.tripadvisor-01", width: 1440, height: 960 },
  { id: "still-caravan", src: "/images/footage/still-caravan.webp", altKey: "gallery.alt.still-caravan", width: 1024, height: 576 },
  { id: "ridge", src: "/images/hero/v2/ambient-ridge.webp", altKey: "gallery.alt.ridge", width: 540, height: 960 },
  { id: "photo-group-line", src: "/images/photos/9P5A8037-800.webp", altKey: "gallery.alt.photo-group-line", width: 800, height: 534 },
  { id: "still-stream", src: "/images/footage/still-stream.webp", altKey: "gallery.alt.still-stream", width: 1024, height: 576 },
  { id: "gallop", src: "/images/hero/v2/ambient-gallop.webp", altKey: "gallery.alt.gallop", width: 540, height: 960 },
  { id: "photo-three-riders", src: "/images/photos/9P5A7938-800.webp", altKey: "gallery.alt.photo-three-riders", width: 800, height: 534 },
  { id: "tripadvisor-02", src: "/images/gallery/tripadvisor_02_1440x960.jpg", altKey: "gallery.alt.tripadvisor-02", width: 1440, height: 960 },
  { id: "still-descent", src: "/images/footage/still-descent.webp", altKey: "gallery.alt.still-descent", width: 1024, height: 576 },
  { id: "aerial", src: "/images/hero/v2/poster-hd.webp", altKey: "gallery.alt.aerial", width: 720, height: 1280 },
  { id: "photo-rocky-climb", src: "/images/photos/9P5A7956-800.webp", altKey: "gallery.alt.photo-rocky-climb", width: 800, height: 534 },
  { id: "tripadvisor-03", src: "/images/gallery/tripadvisor_03_761x507.jpg", altKey: "gallery.alt.tripadvisor-03", width: 761, height: 507 },
  { id: "group", src: "/images/hero/v2/ambient-group.webp", altKey: "gallery.alt.group", width: 540, height: 960 },
];

// Shots still requested from the client (brief/07_image_assets.md section D /
// brief/15_media_asset_list.md: per-trail photos, horse portraits, team, groups). Until they
// arrive the grid ends with one designed "more this season" tile rather than labelled empty slots.
