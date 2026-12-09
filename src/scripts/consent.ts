// Analytics consent: Google Consent Mode v2 for GA4, a consent-gated Meta Pixel, and the banner
// that drives both. Rendered only when PUBLIC_GA4_ID and/or PUBLIC_META_PIXEL_ID is set
// (src/components/ConsentBanner.astro); with neither set this module is never loaded.
//
// Flow
//   - head (BaseLayout): defines gtag() and queues Consent Mode defaults (all "denied") plus the
//     GA4 config, but does NOT load gtag.js. Nothing is sent to Google before a choice ("basic"
//     Consent Mode). A stored "granted" choice is replayed and gtag.js loaded straight away, so a
//     returning visitor's first page view is counted.
//   - Accept: Consent Mode update -> granted, load gtag.js (which then drains the queue), load the
//     Meta Pixel, fire PageView.
//   - Decline: nothing is loaded. If the visitor had accepted earlier, the update flips back to
//     denied, the Pixel (if already loaded this page) is revoked and the tracking cookies cleared.
//   - The choice lives in localStorage under CONSENT_KEY; the banner stays hidden once it exists
//     and the footer's "Cookie settings" button ([data-consent-open]) reopens it.
//
// Everything that touches the page takes its environment as an argument so tests/unit can drive
// it in plain node; only initConsent() is DOM-bound, and nothing runs on import.

export const CONSENT_KEY = "ctr-consent-v1";
export const META_PIXEL_SRC = "https://connect.facebook.net/en_US/fbevents.js";
export const GTAG_SRC = "https://www.googletagmanager.com/gtag/js?id=";

export type ConsentChoice = "granted" | "denied";

const GOOGLE_SIGNALS = ["ad_storage", "ad_user_data", "ad_personalization", "analytics_storage"] as const;
export type GoogleConsentState = Record<(typeof GOOGLE_SIGNALS)[number], ConsentChoice>;

/** The Consent Mode v2 state for a choice: all four signals move together. */
export function googleConsentState(choice: ConsentChoice): GoogleConsentState {
  return {
    ad_storage: choice,
    ad_user_data: choice,
    ad_personalization: choice,
    analytics_storage: choice,
  };
}

export function parseConsent(raw: string | null | undefined): ConsentChoice | null {
  return raw === "granted" || raw === "denied" ? raw : null;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Storage can throw (blocked cookies, some private modes): treat that as "no choice yet". */
export function readConsent(storage: StorageLike | null): ConsentChoice | null {
  if (!storage) return null;
  try {
    return parseConsent(storage.getItem(CONSENT_KEY));
  } catch {
    return null;
  }
}

export function writeConsent(storage: StorageLike | null, choice: ConsentChoice): boolean {
  if (!storage) return false;
  try {
    storage.setItem(CONSENT_KEY, choice);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------------------------
// Meta Pixel

type FbqFn = (...args: unknown[]) => void;
interface FbqStub extends FbqFn {
  callMethod?: (...args: unknown[]) => void;
  push: FbqFn;
  loaded: boolean;
  version: string;
  queue: unknown[];
}

export interface PixelDocument {
  createElement(tag: "script"): { async: boolean; src: string };
  head: { appendChild(node: never): unknown };
}

export interface PixelWindow {
  fbq?: FbqFn;
  _fbq?: FbqFn;
  document: PixelDocument;
}

/**
 * Meta's standard loader (same queue-then-script mechanics as their snippet), run only after
 * consent. Idempotent: a second call while fbq exists does nothing.
 */
export function loadMetaPixel(win: PixelWindow, pixelId: string): void {
  if (win.fbq) return;
  const fbq = function (...args: unknown[]): void {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as FbqStub;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  win.fbq = fbq;
  if (!win._fbq) win._fbq = fbq;

  const script = win.document.createElement("script");
  script.async = true;
  script.src = META_PIXEL_SRC;
  win.document.head.appendChild(script as never);

  fbq("init", pixelId);
  fbq("track", "PageView");
}

// ---------------------------------------------------------------------------------------------
// Applying a choice

export interface ConsentWindow extends PixelWindow {
  gtag?: (...args: unknown[]) => void;
  /** Set once gtag.js has been requested (by the head script or loadGoogleTag). */
  ctrGtagLoaded?: boolean;
  location: { hostname: string };
}

export interface CookieJar {
  cookie: string;
}

/** Cookie names the two tools set; matched exactly, never a blanket cookie wipe. */
const TRACKING_COOKIE = /^(_ga|_ga_[A-Za-z0-9]+|_gid|_gat(_[A-Za-z0-9_]+)?|_gcl_[a-z]+|_fbp|_fbc)$/;

/** Domains a cookie may have been set on: the host and every parent down to two labels. */
export function cookieDomains(hostname: string): string[] {
  const labels = hostname.split(".");
  if (labels.length < 2 || /^[\d.]+$/.test(hostname)) return [hostname];
  const domains: string[] = [hostname];
  for (let i = 1; i <= labels.length - 2; i++) domains.push(`.${labels.slice(i).join(".")}`);
  return domains;
}

/** Best-effort removal of GA/Meta cookies once consent is withdrawn. */
export function clearTrackingCookies(jar: CookieJar, hostname: string): void {
  const names = jar.cookie
    .split(";")
    .map((pair) => pair.split("=")[0]?.trim() ?? "")
    .filter((name) => TRACKING_COOKIE.test(name));
  for (const name of names) {
    jar.cookie = `${name}=; Max-Age=0; path=/`;
    for (const domain of cookieDomains(hostname)) jar.cookie = `${name}=; Max-Age=0; path=/; domain=${domain}`;
  }
}

/**
 * Load gtag.js after consent. The head script has already defined gtag() and queued the defaults
 * and config, so the library drains that queue when it arrives. Idempotent.
 */
export function loadGoogleTag(win: ConsentWindow, ga4Id: string): void {
  if (win.ctrGtagLoaded) return;
  win.ctrGtagLoaded = true;
  const script = win.document.createElement("script");
  script.async = true;
  script.src = GTAG_SRC + encodeURIComponent(ga4Id);
  win.document.head.appendChild(script as never);
}

export interface ApplyOptions {
  ga4Id?: string;
  pixelId?: string;
  /** Document whose cookies are cleared on withdrawal. */
  jar?: CookieJar;
}

/** Push a choice into Consent Mode and the Pixel. Safe to call with either tool absent. */
export function applyConsent(win: ConsentWindow, choice: ConsentChoice, options: ApplyOptions = {}): void {
  win.gtag?.("consent", "update", googleConsentState(choice));
  if (choice === "granted") {
    if (options.ga4Id) loadGoogleTag(win, options.ga4Id);
    if (options.pixelId) loadMetaPixel(win, options.pixelId);
    return;
  }
  win.fbq?.("consent", "revoke");
  if (options.jar) clearTrackingCookies(options.jar, win.location.hostname);
}

// ---------------------------------------------------------------------------------------------
// Banner (DOM-bound)

function browserStorage(win: Window): StorageLike | null {
  try {
    return win.localStorage;
  } catch {
    return null;
  }
}

export function initConsent(doc: Document, win: Window & typeof globalThis): void {
  const banner = doc.getElementById("consent-banner");
  if (!banner) return;

  const pixelId = banner.dataset.metaPixelId || undefined;
  const ga4Id = banner.dataset.ga4Id || undefined;
  const status = doc.querySelector<HTMLElement>("[data-consent-status]");
  const storage = browserStorage(win);
  const consentWindow = win as unknown as ConsentWindow;
  const options: ApplyOptions = { ga4Id, pixelId, jar: doc };

  let opener: HTMLElement | null = null;

  const show = (focusBanner: boolean): void => {
    banner.hidden = false;
    if (focusBanner) doc.getElementById("consent-title")?.focus();
  };

  const hide = (): void => {
    banner.hidden = true;
    // Reopened from the footer: hand focus back to where the visitor was.
    if (opener) {
      opener.focus();
      opener = null;
    }
  };

  const choose = (choice: ConsentChoice): void => {
    writeConsent(storage, choice);
    applyConsent(consentWindow, choice, options);
    if (status) status.textContent = (choice === "granted" ? status.dataset.granted : status.dataset.denied) ?? "";
    hide();
  };

  const stored = readConsent(storage);
  if (stored === "granted") {
    // Returning visitor: the head script already replayed the Consent Mode update and loaded
    // gtag.js (both repeat harmlessly); this loads the Pixel.
    applyConsent(consentWindow, "granted", options);
  } else if (stored === null) {
    show(false);
  }

  banner.querySelectorAll<HTMLButtonElement>("[data-consent-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      const choice = parseConsent(button.dataset.consentChoice);
      if (choice) choose(choice);
    });
  });

  doc.querySelectorAll<HTMLElement>("[data-consent-open]").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      opener = trigger;
      show(true);
    });
  });
}
