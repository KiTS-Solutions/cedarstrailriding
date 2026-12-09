// Analytics configuration, read once at build time. Both IDs are optional and public by design
// (they ship in the HTML). Neither set = no banner, no scripts, no "Cookie settings" link: the
// state of the preview builds. See src/scripts/consent.ts for the consent flow.

function clean(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

export const ga4Id = clean(import.meta.env.PUBLIC_GA4_ID);
export const metaPixelId = clean(import.meta.env.PUBLIC_META_PIXEL_ID);

/** True when at least one analytics ID is set, i.e. the consent banner must be rendered. */
export const analyticsEnabled = Boolean(ga4Id || metaPixelId);
