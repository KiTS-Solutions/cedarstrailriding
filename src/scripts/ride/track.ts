// Analytics events for the homepage and the ride pages. gtag / fbq exist only after consent (src/scripts/consent.ts).

type AnalyticsWindow = Window & {
  gtag?: (...args: unknown[]) => void;
  fbq?: (...args: unknown[]) => void;
};

export function track(name: string, params: Record<string, string | number> = {}): void {
  try {
    const w = window as AnalyticsWindow;
    w.gtag?.("event", name, params);
    w.fbq?.("trackCustom", name, params);
  } catch (err) {
    // Analytics must never break the page, whatever a third-party script throws.
    console.debug("[ride] analytics call failed:", err);
  }
}

/** Report clicks on [data-hero-cta] links by name, with the ride when the link is about one. */
export function trackCtas(root: ParentNode): void {
  root.querySelectorAll<HTMLAnchorElement>("[data-hero-cta]").forEach((a) => {
    a.addEventListener("click", () => {
      const { heroCta = "unknown", ride } = a.dataset;
      track("hero_cta_click", { cta: heroCta, ...(ride && { ride }) });
    });
  });
}
