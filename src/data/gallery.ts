export type GalleryImage = {
  id: string;
  /** Full screen: up to 1600 px on the longest side. */
  src: string;
  /** On the page: about 800 px across. */
  thumb: string;
  /** i18n key for the alt text (gallery.alt.<id>). */
  altKey: string;
  /** Of the full-screen file. */
  width: number;
  height: number;
};

const photo = (id: string, width: number, height: number): GalleryImage => ({
  id,
  src: `/images/gallery/${id}.webp`,
  thumb: `/images/gallery/${id}-800.webp`,
  altKey: `gallery.alt.${id}`,
  width,
  height,
});

// CTR's own photos and film stills (CTR owns them all and they are free to use) and the three TripAdvisor
// photos (brief/07_image_assets.md section A), all cut by scripts/encode-pages.sh. Alt text never names
// where a picture was taken. `npm run check:media` fails when two of them look alike.
// The order keeps the columns of the page about equally long, with two and with three of them.
export const galleryImages: GalleryImage[] = [
  photo("still-crest", 1600, 900),
  photo("flag-sunset", 900, 1600),
  photo("photo-flag-jeep", 1600, 1066),
  photo("tripadvisor-01", 1440, 960),
  photo("still-caravan", 1600, 900),
  photo("still-descent", 1600, 900),
  photo("snow", 900, 1600),
  photo("still-stream", 1333, 750),
  photo("photo-three-riders", 1600, 1066),
  photo("aerial", 900, 1600),
  photo("tripadvisor-02", 1440, 960),
  photo("photo-group-line", 1600, 1066),
  photo("photo-rocky-climb", 1600, 1066),
  photo("tripadvisor-03", 760, 506),
  photo("group", 900, 1600),
];
