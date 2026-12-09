/**
 * Per-page <title> and meta description keys, by route. BaseLayout looks the page up here, so
 * no page can silently share the home description again: a route missing from this map, or a key
 * missing from the page's own locale file, fails the build.
 *
 * `title` is the page's own part; BaseLayout appends " — {meta.brand}". The home page uses
 * `meta.title` whole (`fullTitle`). Keep the rendered EN title at 60 characters or fewer
 * (tests/smoke.spec.ts checks it).
 */
export type PageMeta = { title: string; desc: string; fullTitle?: boolean };

export const PAGE_META: Record<string, PageMeta> = {
  "/": { title: "meta.title", desc: "meta.desc", fullTitle: true },
  "/trails/": { title: "meta.trails.title", desc: "meta.trails.desc" },
  "/treks/": { title: "meta.treks.title", desc: "meta.treks.desc" },
  "/groups/": { title: "meta.groups.title", desc: "meta.groups.desc" },
  "/horses/": { title: "meta.horses.title", desc: "meta.horses.desc" },
  "/about/": { title: "meta.about.title", desc: "meta.about.desc" },
  "/gallery/": { title: "meta.gallery.title", desc: "meta.gallery.desc" },
  "/faq/": { title: "meta.faq.title", desc: "meta.faq.desc" },
  "/contact/": { title: "meta.contact.title", desc: "meta.contact.desc" },
  "/privacy/": { title: "privacy.title", desc: "privacy.meta" },
  "/404/": { title: "meta.notFound.title", desc: "meta.notFound.desc" },
};

/** Open Graph locale per site locale (Facebook's list uses ar_AR for Arabic). */
export const OG_LOCALE = { en: "en_US", ar: "ar_AR", fr: "fr_FR" } as const;

/** public/og-image.jpg's real size; update both if the image changes. */
export const OG_IMAGE = { src: "/og-image.jpg", width: 1200, height: 630, type: "image/jpeg" } as const;
