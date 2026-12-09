import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONSENT_KEY,
  GTAG_SRC,
  META_PIXEL_SRC,
  applyConsent,
  clearTrackingCookies,
  cookieDomains,
  googleConsentState,
  loadGoogleTag,
  loadMetaPixel,
  parseConsent,
  readConsent,
  writeConsent,
  type ConsentWindow,
  type StorageLike,
} from "../../src/scripts/consent.ts";

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}

interface FakeScript {
  async: boolean;
  src: string;
}

function fakeWindow(hostname = "www.cedarstrailriding.com"): ConsentWindow & { scripts: FakeScript[]; calls: unknown[][] } {
  const scripts: FakeScript[] = [];
  const calls: unknown[][] = [];
  const win: ConsentWindow & { scripts: FakeScript[]; calls: unknown[][] } = {
    scripts,
    calls,
    location: { hostname },
    document: {
      createElement: () => ({ async: false, src: "" }),
      head: { appendChild: (node: never) => void scripts.push(node as FakeScript) },
    },
    gtag: (...args: unknown[]) => void calls.push(args),
  };
  return win;
}

test("the storage key is versioned", () => {
  assert.equal(CONSENT_KEY, "ctr-consent-v1");
});

test("Consent Mode v2 moves all four signals together", () => {
  const denied = googleConsentState("denied");
  assert.deepEqual(Object.keys(denied).sort(), ["ad_personalization", "ad_storage", "ad_user_data", "analytics_storage"]);
  assert.ok(Object.values(denied).every((v) => v === "denied"));
  assert.ok(Object.values(googleConsentState("granted")).every((v) => v === "granted"));
});

test("only granted / denied are valid stored values", () => {
  assert.equal(parseConsent("granted"), "granted");
  assert.equal(parseConsent("denied"), "denied");
  for (const bad of [null, undefined, "", "true", "GRANTED", "yes"]) assert.equal(parseConsent(bad), null);
});

test("read/write round-trips and survives blocked storage", () => {
  const storage = memoryStorage();
  assert.equal(readConsent(storage), null);
  assert.equal(writeConsent(storage, "granted"), true);
  assert.equal(storage.data.get(CONSENT_KEY), "granted");
  assert.equal(readConsent(storage), "granted");

  const blocked: StorageLike = {
    getItem: () => {
      throw new Error("denied");
    },
    setItem: () => {
      throw new Error("denied");
    },
  };
  assert.equal(readConsent(blocked), null);
  assert.equal(writeConsent(blocked, "denied"), false);
  assert.equal(readConsent(null), null);
  assert.equal(writeConsent(null, "denied"), false);
});

test("loadMetaPixel injects fbevents.js once, then inits and tracks PageView", () => {
  const win = fakeWindow();
  loadMetaPixel(win, "123");
  assert.equal(win.scripts.length, 1);
  assert.equal(win.scripts[0]?.src, META_PIXEL_SRC);
  assert.equal(win.scripts[0]?.async, true);
  const queue = (win.fbq as unknown as { queue: unknown[][] }).queue;
  assert.deepEqual(queue, [["init", "123"], ["track", "PageView"]]);

  loadMetaPixel(win, "123");
  assert.equal(win.scripts.length, 1, "second call is a no-op");
});

test("accept: Consent Mode update to granted, then the Pixel loads", () => {
  const win = fakeWindow();
  applyConsent(win, "granted", { pixelId: "123" });
  assert.deepEqual(win.calls, [["consent", "update", googleConsentState("granted")]]);
  assert.equal(win.scripts.length, 1);
});

test("loadGoogleTag requests gtag.js once, with the ID URL-encoded", () => {
  const win = fakeWindow();
  loadGoogleTag(win, "G-ABC 123");
  loadGoogleTag(win, "G-ABC 123");
  assert.deepEqual(win.scripts, [{ async: true, src: `${GTAG_SRC}G-ABC%20123` }]);
});

test("loadGoogleTag does nothing when the head script already loaded gtag.js", () => {
  const win = fakeWindow();
  win.ctrGtagLoaded = true;
  loadGoogleTag(win, "G-ABC123");
  assert.equal(win.scripts.length, 0);
});

test("accept with a GA4 ID loads gtag.js after the Consent Mode update; decline never does", () => {
  const granted = fakeWindow();
  applyConsent(granted, "granted", { ga4Id: "G-ABC123" });
  assert.deepEqual(granted.calls, [["consent", "update", googleConsentState("granted")]]);
  assert.deepEqual(granted.scripts.map((s) => s.src), [`${GTAG_SRC}G-ABC123`]);
  const denied = fakeWindow();
  applyConsent(denied, "denied", { ga4Id: "G-ABC123" });
  assert.equal(denied.scripts.length, 0);
});

test("accept without a Pixel ID only updates Consent Mode", () => {
  const win = fakeWindow();
  applyConsent(win, "granted");
  assert.equal(win.scripts.length, 0);
  assert.equal(win.fbq, undefined);
});

test("accept with gtag absent (Pixel-only site) still loads the Pixel", () => {
  const win = fakeWindow();
  delete win.gtag;
  applyConsent(win, "granted", { pixelId: "123" });
  assert.equal(win.scripts.length, 1);
});

test("decline loads nothing and never creates the Pixel", () => {
  const win = fakeWindow();
  applyConsent(win, "denied", { pixelId: "123" });
  assert.deepEqual(win.calls, [["consent", "update", googleConsentState("denied")]]);
  assert.equal(win.scripts.length, 0);
  assert.equal(win.fbq, undefined);
});

test("withdrawing after accept revokes the Pixel and clears tracking cookies only", () => {
  const win = fakeWindow("www.example.com");
  loadMetaPixel(win, "123");
  const written: string[] = [];
  const jar = {
    get cookie() {
      return "_ga=GA1.1.1; _ga_ABC123=x; _fbp=fb; session=keep; theme=dark";
    },
    set cookie(value: string) {
      written.push(value);
    },
  };
  applyConsent(win, "denied", { pixelId: "123", jar });
  const queue = (win.fbq as unknown as { queue: unknown[][] }).queue;
  assert.deepEqual(queue.at(-1), ["consent", "revoke"]);
  const cleared = new Set(written.map((w) => w.split("=")[0]));
  assert.deepEqual([...cleared].sort(), ["_fbp", "_ga", "_ga_ABC123"]);
  assert.ok(written.every((w) => w.includes("Max-Age=0")));
  assert.ok(written.some((w) => w.includes("domain=.example.com")));
});

test("cookieDomains walks up to the registrable domain and leaves IPs alone", () => {
  assert.deepEqual(cookieDomains("www.cedarstrailriding.com"), ["www.cedarstrailriding.com", ".cedarstrailriding.com"]);
  assert.deepEqual(cookieDomains("a.b.example.com"), ["a.b.example.com", ".b.example.com", ".example.com"]);
  assert.deepEqual(cookieDomains("localhost"), ["localhost"]);
  assert.deepEqual(cookieDomains("127.0.0.1"), ["127.0.0.1"]);
});

test("clearTrackingCookies does nothing when there are no tracking cookies", () => {
  const written: string[] = [];
  clearTrackingCookies(
    {
      get cookie() {
        return "session=1";
      },
      set cookie(v: string) {
        written.push(v);
      },
    },
    "localhost",
  );
  assert.deepEqual(written, []);
});
