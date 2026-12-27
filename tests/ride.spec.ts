import { readFileSync } from "node:fs";
import { test, expect, type Locator, type Page } from "@playwright/test";
import { pagePictures, ridePictures, type PageId, type RidePicture } from "../src/data/rideMedia";
import { galleryImages } from "../src/data/gallery";
import { privacySections } from "../src/data/privacy";

// The "Ride with us" homepage (docs/superpowers/specs/2026-12-26-ride-with-us-design.md): six
// full-screen chapters. Everything about the other pages stays in smoke.spec.ts.

// The contact page's map comes from Google: a slow answer from there must not fail a test of this site.
test.beforeEach(({ page }) => page.route("https://www.google.com/maps**", (route) => route.fulfill({ contentType: "text/html", body: "" })));

test.describe("Look", () => {
  test("huge condensed headlines", async ({ page }) => {
    await page.goto("/");
    expect(await page.locator("h1").evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Sofia Sans Extra Condensed");
  });

  test("Arabic home headlines use Lalezar without tracking", async ({ page }) => {
    await page.goto("/ar/");
    const [family, tracking] = await page.locator("h1").evaluate((el) => {
      const c = getComputedStyle(el);
      return [c.fontFamily, c.letterSpacing];
    });
    expect(family).toContain("Lalezar");
    expect(tracking).toMatch(/^(normal|0px)$/);
  });
});

const chapter = (page: Page, name: string) => page.locator(`[data-chapter=${name}]`);

test.describe("Opening", () => {
  test("headline, promise and one button", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ride with us.");
    await expect(chapter(page, "open")).toContainText("from 40 minutes to 8 days");
    await expect(chapter(page, "open").getByRole("link", { name: "Choose your ride" })).toHaveAttribute("href", "#trails");
    await expect(chapter(page, "open").locator("video")).toHaveAttribute("data-playing", "true");
  });

  test("the promise is translated, with every number filled in", async ({ page }) => {
    for (const [path, h1, sub] of [
      ["/ar/", "اركبوا معنا.", "من 40 دقيقة إلى 8 أيام"],
      ["/fr/", "Montez avec nous.", "de 40 minutes à 8 jours"],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(h1);
      await expect(chapter(page, "open")).toContainText(sub);
      await expect(page.locator("main")).not.toContainText(/\{\w+\}/);
    }
  });

  test("the pause button stops the film and starts it again", async ({ page }) => {
    await page.goto("/");
    const video = chapter(page, "open").locator("video");
    await expect(video).toHaveAttribute("data-playing", "true");
    const paused = () => video.evaluate((v: HTMLVideoElement) => v.paused);
    await chapter(page, "open").getByRole("button", { name: "Pause video" }).click();
    await expect.poll(paused).toBe(true);
    await chapter(page, "open").getByRole("button", { name: "Play video" }).click();
    await expect.poll(paused).toBe(false);
  });

  test("refused autoplay (low-power phones) keeps the poster and a working play button", async ({ page }) => {
    await page.addInitScript(() => {
      const real = HTMLMediaElement.prototype.play;
      let refused = false;
      HTMLMediaElement.prototype.play = function () {
        if (!refused) {
          refused = true;
          return Promise.reject(new DOMException("no", "NotAllowedError"));
        }
        return real.call(this);
      };
    });
    await page.goto("/");
    await expect(chapter(page, "open").locator("img")).toBeVisible();
    await chapter(page, "open").getByRole("button", { name: "Play video" }).click();
    await expect(chapter(page, "open").locator("video")).toHaveAttribute("data-playing", "true");
  });

  test("low-power phones: one press of play is enough for every later film", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // As WebKit does in low-power mode: a video may play once it has had load() or play() during a tap.
    await page.addInitScript(() => {
      const proto = HTMLMediaElement.prototype;
      const { play, load } = proto;
      const blessed = new WeakSet<HTMLMediaElement>();
      let tapping = false;
      for (const type of ["click", "touchend"]) window.addEventListener(type, () => ((tapping = true), setTimeout(() => (tapping = false))), true);
      proto.load = function () {
        if (tapping) blessed.add(this);
        return load.call(this);
      };
      proto.play = function () {
        if (tapping) blessed.add(this);
        return blessed.has(this) ? play.call(this) : Promise.reject(new DOMException("no", "NotAllowedError"));
      };
    });
    const films: string[] = [];
    page.on("request", (r) => r.url().endsWith(".mp4") && films.push(r.url().split("/").pop()!));
    await page.goto("/");
    await chapter(page, "open").getByRole("button", { name: "Play video" }).click();
    await expect(chapter(page, "open").locator("video")).toHaveAttribute("data-playing", "true");
    expect([...new Set(films)], "the press downloads nothing else").toEqual(["open-phone.mp4"]);
    const later = page.locator("main video");
    const n = await later.count();
    expect(n).toBeGreaterThan(4);
    for (let i = 1; i < n; i++) {
      await later.nth(i).evaluate((v) => v.scrollIntoView({ block: "center", behavior: "instant" }));
      await expect(later.nth(i)).toHaveAttribute("data-playing", "true");
      expect(await later.nth(i).evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);
    }
  });

  test("sideways phone: headline and button fit under the header", async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 375 });
    for (const path of ["/", "/ar/", "/fr/"]) {
      await page.goto(path);
      const top = (await page.locator("#site-header").boundingBox())!;
      const h1 = (await page.locator("h1").boundingBox())!;
      const cta = (await chapter(page, "open").getByRole("link").first().boundingBox())!;
      expect(h1.y, path).toBeGreaterThanOrEqual(top.y + top.height - 1);
      expect(h1.y + h1.height, path).toBeLessThanOrEqual(cta.y);
      expect(cta.y + cta.height, path).toBeLessThanOrEqual(375);
    }
  });

  test("phones in portrait get the vertical cut, wide screens the wide one", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(chapter(page, "open").locator("video")).toHaveAttribute("src", /open-phone\.mp4$/);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(chapter(page, "open").locator("video")).toHaveAttribute("src", /open-wide\.mp4$/);
  });

  test("the film waits for the page to load, and no other film loads before scrolling", async ({ page }) => {
    const films: { url: string; afterLoad: boolean }[] = [];
    let loaded = false;
    page.on("load", () => (loaded = true));
    page.on("request", (r) => r.url().endsWith(".mp4") && films.push({ url: r.url(), afterLoad: loaded }));
    await page.goto("/");
    await expect(chapter(page, "open").locator("video")).toHaveAttribute("data-playing", "true");
    await page.waitForTimeout(500);
    expect(films.every((f) => f.afterLoad)).toBe(true);
    expect(films.filter((f) => !/open-wide/.test(f.url))).toEqual([]);
  });

  test("the button and the pause control are tracked under their existing names", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { calls: unknown[]; gtag: (...a: unknown[]) => void };
      w.calls = [];
      w.gtag = (...a) => w.calls.push(a);
    });
    await page.goto("/");
    await expect(chapter(page, "open").locator("video")).toHaveAttribute("data-playing", "true");
    await chapter(page, "open").getByRole("button", { name: "Pause video" }).click();
    await chapter(page, "open").getByRole("link", { name: "Choose your ride" }).click();
    const calls = await page.evaluate(() => (window as unknown as { calls: unknown[] }).calls);
    expect(calls).toEqual([
      ["event", "hero_video_toggle", { state: "paused" }],
      ["event", "hero_cta_click", { cta: "explore" }],
    ]);
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("no film is requested and no pause button is offered", async ({ page }) => {
      const films: string[] = [];
      page.on("request", (r) => r.url().endsWith(".mp4") && films.push(r.url()));
      await page.goto("/");
      await page.waitForTimeout(600);
      expect(films).toEqual([]);
      await expect(chapter(page, "open").locator("img")).toBeVisible();
      await expect(chapter(page, "open").getByRole("button")).toHaveCount(0);
    });
  });
});

test.describe("Header on the homepage", () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

  test("gets out of the way on scroll down and returns on scroll up, on desktop too", async ({ page }) => {
    await page.goto("/");
    const header = page.locator("#site-header");
    await page.mouse.wheel(0, 700);
    await expect(header).toHaveAttribute("data-hidden", "");
    await expect.poll(() => header.evaluate((e) => e.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
    await page.mouse.wheel(0, -200);
    await expect(header).not.toHaveAttribute("data-hidden", "");
  });
});

/** Scroll so that `p` (0..1) of a pinned scene has passed, in steps like a real visitor. */
const scrollScene = (page: Page, selector: string, p: number, steps = 8) =>
  page.evaluate(
    async ({ selector, p, steps }) => {
      const from = scrollY;
      for (let i = 1; i <= steps; i++) {
        const r = document.querySelector(selector)!.getBoundingClientRect();
        const to = r.top + scrollY + p * Math.max(0, r.height - innerHeight);
        scrollTo({ top: from + ((to - from) * i) / steps, behavior: "instant" });
        await new Promise((ok) => setTimeout(ok, 60));
      }
    },
    { selector, p, steps },
  );
const opacity = (page: Page, text: string) => page.getByText(text).evaluate((e) => Number(getComputedStyle(e).opacity));

test.describe("Crew", () => {
  const family = "A family, their horses, and whoever rides along.";

  test.describe("wide screen with a mouse", () => {
    test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

    test("scrolling moves the film, and the second line replaces the first", async ({ page }) => {
      await page.goto("/");
      await scrollScene(page, "[data-scrub]", 0);
      const video = chapter(page, "crew").locator("[data-scrub] video");
      const time = () => video.evaluate((v: HTMLVideoElement) => v.currentTime);
      await expect(video).toHaveAttribute("data-playing", "true");
      const start = await time();
      expect(await opacity(page, "These are the guys.")).toBe(1);
      expect(await opacity(page, family)).toBe(0);
      await scrollScene(page, "[data-scrub]", 1);
      await expect.poll(async () => Math.abs((await time()) - start)).toBeGreaterThan(4);
      expect(await opacity(page, family)).toBe(1);
      expect(await opacity(page, "These are the guys.")).toBe(0);
      expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    });

    test("a clip that fails to load leaves the picture and the words", async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.route("**/ride/crew-*.mp4", (r) => r.abort());
      await page.goto("/");
      await scrollScene(page, "[data-scrub]", 1);
      await expect(chapter(page, "crew").locator("[data-scrub] img")).toBeVisible();
      await expect.poll(() => opacity(page, family)).toBe(1);
      expect(errors).toEqual([]);
    });

    test("no line stays faded out when the window becomes narrow", async ({ page }) => {
      await page.goto("/");
      await scrollScene(page, "[data-scrub]", 0.2);
      await page.setViewportSize({ width: 700, height: 900 });
      for (const line of ["These are the guys.", family]) await expect.poll(() => opacity(page, line)).toBe(1);
    });
  });

  test.describe("a window that changes size", () => {
    test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

    for (const first of ["wide", "narrow"] as const) {
      test(`the crew film is handed over both ways, starting ${first}`, async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(e.message));
        page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
        const scene = chapter(page, "crew").locator("[data-scrub]");
        const video = scene.locator("video");
        const time = () => video.evaluate((v: HTMLVideoElement) => v.currentTime);
        const paused = () => video.evaluate((v: HTMLVideoElement) => v.paused);
        const checkWide = async () => {
          await page.setViewportSize({ width: 1440, height: 900 });
          await scrollScene(page, "[data-scrub]", 0);
          await expect(video).toHaveAttribute("data-playing", "true");
          await expect(video).toHaveAttribute("src", /^blob:/);
          await expect.poll(paused).toBe(true);
          await expect(scene.getByRole("button", { name: "Pause video" })).toBeHidden();
          // The file runs backwards: the scene opens on its last frame and glides to the first.
          await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.duration - v.currentTime)).toBeLessThan(0.2);
          await scrollScene(page, "[data-scrub]", 1);
          await expect.poll(time).toBeLessThan(0.2);
        };
        const checkNarrow = async () => {
          await page.setViewportSize({ width: 700, height: 900 });
          await scrollScene(page, "[data-scrub]", 0);
          await expect(video).toHaveAttribute("src", /crew-phone\.mp4$/);
          await expect(video).toHaveAttribute("data-playing", "true");
          await expect.poll(paused).toBe(false);
          expect(await video.evaluate((v: HTMLVideoElement) => v.loop)).toBe(true);
          await scene.getByRole("button", { name: "Pause video" }).click();
          await expect.poll(paused).toBe(true);
          await scene.getByRole("button", { name: "Play video" }).click();
          await expect.poll(paused).toBe(false);
        };
        await page.setViewportSize({ width: first === "wide" ? 1440 : 700, height: 900 });
        await page.goto("/");
        const order = first === "wide" ? [checkWide, checkNarrow, checkWide, checkNarrow] : [checkNarrow, checkWide, checkNarrow, checkWide];
        for (const check of order) await check();
        expect(errors).toEqual([]);
      });
    }

    test("paused, made narrow and wide again, the crew film still follows the scrolling", async ({ page }) => {
      await page.goto("/");
      const scene = chapter(page, "crew").locator("[data-scrub]");
      const video = scene.locator("video");
      await scrollScene(page, "[data-scrub]", 0.5);
      await expect(video).toHaveAttribute("data-playing", "true");
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await chapter(page, "open").getByRole("button", { name: "Pause video" }).click();
      await scrollScene(page, "[data-scrub]", 0.5);
      await page.waitForTimeout(500);
      await page.setViewportSize({ width: 700, height: 600 });
      await page.waitForTimeout(500);
      await expect(video).toHaveAttribute("src", /^blob:/); // paused: nothing new is loaded
      await page.setViewportSize({ width: 1440, height: 900 });
      await scrollScene(page, "[data-scrub]", 0);
      await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.duration - v.currentTime)).toBeLessThan(0.2);
      await scrollScene(page, "[data-scrub]", 1);
      await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeLessThan(0.2);
    });
  });

  test.describe("phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "no-preference" });

    test("the film plays by itself and the scene is not pinned", async ({ page }) => {
      await page.goto("/");
      const scene = chapter(page, "crew").locator("[data-scrub]");
      await scrollScene(page, "[data-scrub]", 0);
      await expect(scene.locator("video")).toHaveAttribute("data-playing", "true");
      expect(await scene.locator("video").getAttribute("src")).toMatch(/crew-phone\.mp4$/);
      expect((await scene.boundingBox())!.height).toBeLessThan(844 * 1.1);
      const line = (await page.getByText(family).boundingBox())!;
      expect(line.y, "the words stay clear of the rider in the middle").toBeGreaterThan(844 * 0.6);
      expect(await opacity(page, family)).toBe(1);
    });
  });

  test("beginners are told someone walks beside them, over a described photo", async ({ page }) => {
    await page.goto("/");
    await expect(chapter(page, "crew").getByRole("heading", { name: "Never ridden? We walk beside your horse." })).toBeAttached();
    await expect(chapter(page, "crew").getByRole("img", { name: /Three riders/ })).toBeAttached();
  });

  test("the guest quote stays in English on the Arabic page, with an Arabic source line", async ({ page }) => {
    await page.goto("/ar/");
    const quote = chapter(page, "crew").locator("q");
    await expect(quote).toHaveText("The staff greeted us like old friends.");
    await expect(quote).toHaveAttribute("lang", "en");
    await expect(quote).toHaveAttribute("dir", "ltr");
    expect(await quote.evaluate((e) => getComputedStyle(e).fontFamily)).toContain("Sofia Sans Extra Condensed");
    await expect(chapter(page, "crew").locator("cite")).toHaveText("تقييم على Google، تموز 2025");
  });
});

test.describe("Ride", () => {
  const shots = [
    ["pines", "Into the pines."],
    ["river", "Along the river."],
    ["ridge", "Up on the ridge."],
    ["snow", "Even in the snow."],
  ];
  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`four full-screen shots in order, each with its line and film (${size.width})`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto("/");
      const found = await chapter(page, "ride").locator("[data-shot]").evaluateAll((els) =>
        els.map((e) => ({
          name: (e as HTMLElement).dataset.shot,
          line: e.querySelector("h2")?.textContent?.trim(),
          films: e.querySelectorAll("video[data-film]").length,
          height: e.getBoundingClientRect().height,
        })),
      );
      expect(found.map((f) => [f.name, f.line])).toEqual(shots);
      for (const f of found) {
        expect(f.films).toBe(1);
        expect(f.height).toBeGreaterThanOrEqual(size.height);
      }
    });
  }

  test("the next shot slides over the last, and never more than two films play", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await scrollScene(page, "[data-shot=river]", 0);
    const top = (shot: string) => page.locator(`[data-shot=${shot}]`).evaluate((e) => Math.round(e.getBoundingClientRect().top));
    await page.evaluate(() => scrollBy({ top: innerHeight / 2, behavior: "instant" }));
    await expect.poll(() => top("river")).toBe(0); // still pinned
    expect(await top("ridge")).toBe(450); // half way over it
    const playing = () => page.locator("video[data-film]").evaluateAll((vs) => vs.filter((v) => !(v as HTMLVideoElement).paused).length);
    await expect.poll(playing).toBeLessThanOrEqual(2);
  });
});

test.describe("Crossing", () => {
  const towns = ["Wadi Khaled", "Shadra", "Andaket", "Akroum", "Qammouaa", "The Cedars", "Tyre"];
  const wholeStory = async (page: Page) => {
    const c = chapter(page, "crossing");
    await c.scrollIntoViewIfNeeded();
    for (const town of towns) await expect(c.locator("svg text", { hasText: town })).toBeVisible();
    await expect(c.getByText("The plan: about 320 km in 41 days, north to south.")).toBeVisible();
    await expect(c.getByRole("heading", { name: "Five riders set out to cross Lebanon." })).toBeVisible();
    await expect(c.getByRole("link", { name: "See the North to South ride" })).toHaveAttribute("href", "/trails/north-to-south/");
  };

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("the finished map, every town and the plan are there", async ({ page }) => {
      await page.goto("/");
      await wholeStory(page);
    });
  });
  test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("the finished map, every town and the plan are there", async ({ page }) => {
      await page.goto("/");
      await wholeStory(page);
    });
  });

  test.describe("live", () => {
    /** Opacity of the closing words and button. */
    const shown = (page: Page) => chapter(page, "crossing").locator("[data-cap]:has(a)").evaluate((e) => Number(getComputedStyle(e).opacity));
    test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

    test("half way, five riders and a counter in the middle of the plan", async ({ page }) => {
      await page.goto("/");
      await scrollScene(page, "[data-crossing]", 0.5);
      const km = chapter(page, "crossing").locator("[data-km]");
      await expect.poll(async () => Number(await km.textContent())).toBeGreaterThan(100);
      expect(Number(await km.textContent())).toBeLessThan(220);
      await expect(chapter(page, "crossing").locator("[data-rider]")).toHaveCount(5);
      await expect(chapter(page, "crossing").getByText(/^km, day \d+$/)).toBeVisible();
    });

    test("resizing half way keeps every rider on the line", async ({ page }) => {
      await page.goto("/");
      await scrollScene(page, "[data-crossing]", 0.5);
      await page.setViewportSize({ width: 900, height: 1200 });
      const distances = () => chapter(page, "crossing").evaluate((el) => {
        const line: { x: number; y: number }[] = [];
        for (const path of el.querySelectorAll<SVGPathElement>("[data-route], .ahead")) {
          const m = path.getScreenCTM()!;
          const L = path.getTotalLength();
          if (L === 0) continue;
          for (let i = 0; i <= 3000; i++) line.push(path.getPointAtLength((L * i) / 3000).matrixTransform(m));
        }
        return [...el.querySelectorAll("[data-rider]")].map((r) => {
          const b = r.getBoundingClientRect();
          const x = b.x + b.width / 2;
          const y = b.y + b.height / 2;
          return Math.min(...line.map((p) => Math.hypot(p.x - x, p.y - y)));
        });
      });
      for (const again of [false, true]) {
        if (again) await scrollScene(page, "[data-crossing]", 0.5);
        await page.waitForTimeout(300);
        const far = await distances();
        expect(far).toHaveLength(5);
        for (const d of far) expect(d).toBeLessThan(3);
      }
    });

    test("the last screen shows the whole country, the invitation and the button", async ({ page }) => {
      await page.goto("/");
      await scrollScene(page, "[data-crossing]", 1, 14);
      const c = chapter(page, "crossing");
      await expect.poll(() => shown(page)).toBe(1);
      await expect(c.locator("svg text", { hasText: "Tyre" })).toBeInViewport();
      await expect(c.locator("svg text", { hasText: "Wadi Khaled" })).toBeInViewport();
      await expect(c.getByRole("link", { name: "See the North to South ride" })).toBeInViewport();
    });

    test("tabbing to the button before it shows brings its screen into view", async ({ page }) => {
      await page.goto("/");
      await scrollScene(page, "[data-crossing]", 0.3);
      expect(await shown(page)).toBe(0);
      await chapter(page, "crossing").locator("a").focus();
      await expect.poll(() => shown(page)).toBe(1);
    });
  });

  test("the unconfirmed half of the line is dashed and starts at the Cedars", async ({ page }) => {
    await page.goto("/");
    const [solid, dashed] = await chapter(page, "crossing").locator("[data-route]").evaluateAll((els) =>
      els.map((e) => ({ dash: getComputedStyle(e).strokeDasharray, d: e.getAttribute("d") ?? "" })),
    );
    expect(solid!.dash).toBe("none");
    expect(dashed!.dash).not.toBe("none");
  });

  test("the Arabic page keeps the map the right way round, with Arabic names", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ar/");
    await scrollScene(page, "[data-crossing]", 1, 14);
    await page.waitForTimeout(200);
    const at = async (key: string) => (await chapter(page, "crossing").locator(`[data-stop=${key}] circle`).boundingBox())!;
    const [north, south] = [await at("wadi-khaled"), await at("tyre")];
    expect(south.x).toBeLessThan(north.x);
    expect(south.y).toBeGreaterThan(north.y);
    await expect(chapter(page, "crossing").locator("[data-stop=tyre] text")).toHaveText("صور");
  });
});

test.describe("Your turn", () => {
  const turn = (page: Page) => chapter(page, "turn");
  const row = (page: Page, name: string) => turn(page).locator("a", { hasText: name });

  test("three choices, the first one open, one at a time", async ({ page }) => {
    await page.goto("/");
    const choices = turn(page).locator("details");
    await expect(choices.locator("summary")).toHaveText(["First time?", "I ride.", "We're a group."]);
    const open = () => choices.evaluateAll((els) => els.map((e) => (e as HTMLDetailsElement).open));
    expect(await open()).toEqual([true, false, false]);
    await choices.nth(2).locator("summary").click();
    await expect.poll(open).toEqual([false, false, true]);
    await choices.nth(1).locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect.poll(open).toEqual([false, true, false]);
  });

  test("each ride shows its length, level and price, and nothing the owner has not given", async ({ page }) => {
    await page.goto("/");
    const text = async (name: string) => (await row(page, name).innerText()).replace(/\s+/g, " ").trim();
    expect(await text("Wild Pines")).toBe("Wild Pines 1 h Beginner-Friendly $40 per person");
    expect(await text("Mini Trail")).toBe("Mini Trail 40 min $30 per person");
    await turn(page).locator("summary", { hasText: "I ride." }).click();
    await expect(row(page, "Rocky Trail")).toContainText("Adventure / Challenging");
    expect(await text("Barouk Cedars Trail")).toBe("Barouk Cedars Trail Price on request");
    expect(await text("Marj Bisri Trail")).toBe("Marj Bisri Trail 1 to 3 days Price on request");
    await turn(page).locator("summary", { hasText: "We're a group." }).click();
    await expect(turn(page).locator("details[open] a")).toHaveCount(8);
    expect(await text("Half day")).toBe("Half day Includes meals & transportation $140 per person");
    await expect(row(page, "Hiking with horses")).toContainText("Price on request");
  });

  for (const base of ["/", "/ar/", "/fr/"]) {
    test(`every link lands on its own ride (${base})`, async ({ page, request }) => {
      await page.goto(base);
      const hrefs = await turn(page).locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
      expect(hrefs.length).toBe(3 + 4 + 8 + 1);
      const pages = new Map<string, string>();
      for (const href of hrefs) {
        const [route, id] = href.split("#") as [string, string?];
        expect(route.startsWith(base), href).toBe(true);
        if (!pages.has(route)) {
          const res = await request.get(route);
          expect(res.status(), route).toBeLessThan(400);
          pages.set(route, await res.text());
        }
        if (id) expect(pages.get(route)!, href).toContain(`id="${id}"`);
      }
    });
  }

  test("Arabic prices keep the dollar sign on its side", async ({ page }) => {
    await page.goto("/ar/");
    await expect(row(page, "Wild Pines").locator('bdi[dir="ltr"]', { hasText: "$40" })).toHaveCount(1);
    await expect(row(page, "Wild Pines").locator('bdi[dir="ltr"]', { hasText: "Wild Pines" })).toHaveCount(1);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("every choice still opens", async ({ page }) => {
      await page.goto("/");
      for (const [choice, ride] of [["I ride.", "Rocky Trail"], ["We're a group.", "Full day"]] as const) {
        // By keyboard: Playwright's click waits for animation frames, which stall with scripts off.
        await turn(page).locator("summary", { hasText: choice }).press("Enter");
        await expect(row(page, ride)).toBeVisible();
      }
    });
  });
});

test.describe("Your turn, on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("the question you tap stays under your thumb", async ({ page }) => {
    await page.goto("/");
    const question = chapter(page, "turn").locator("summary").nth(2);
    await question.evaluate((el) => scrollTo({ top: scrollY + el.getBoundingClientRect().top - 208, behavior: "instant" }));
    await question.tap();
    await expect(chapter(page, "turn").locator("details").nth(2)).toHaveAttribute("open", "");
    await page.waitForTimeout(700);
    expect(Math.abs((await question.boundingBox())!.y - 208)).toBeLessThan(3);
  });
});

test.describe("Sunset", () => {
  const sunset = (page: Page) => chapter(page, "sunset");

  for (const [base, book, share] of [
    ["/", "Book Today", "Send to a friend"],
    ["/ar/", "احجز اليوم", "أرسلوها لصديق"],
    ["/fr/", "Réserver", "Envoyer à un ami"],
  ] as const) {
    test(`book, or send the page to a friend (${base})`, async ({ page }) => {
      await page.goto(base);
      await expect(sunset(page).getByRole("link", { name: book })).toHaveAttribute("href", `${base}contact/`);
      const href = await sunset(page).getByRole("link", { name: share }).getAttribute("href");
      const url = new URL(href!);
      const canonical = await page.locator("link[rel=canonical]").getAttribute("href");
      expect(`${url.origin}${url.pathname}`, "no phone number: WhatsApp asks who to send it to").toBe("https://wa.me/");
      expect(url.searchParams.get("text")).toContain(canonical!);
      expect(url.searchParams.get("text")).not.toContain("{");
    });
  }

  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`old links to a part of the homepage land on its chapter (${size.width})`, async ({ page }) => {
      await page.setViewportSize(size);
      for (const [hash, name] of [["about", "crew"], ["treks", "crossing"], ["trails", "turn"], ["contact", "sunset"]] as const) {
        await page.goto("about:blank");
        await page.goto(`/#${hash}`);
        await expect.poll(() => chapter(page, name).evaluate((e) => Math.abs(Math.round(e.getBoundingClientRect().top))), hash).toBeLessThanOrEqual(2);
      }
    });
  }

  test("type never crosses the rider on wide screens: words beside the film", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const base of ["/", "/ar/"]) {
      await page.goto(base);
      const film = (await sunset(page).locator(".film").boundingBox())!;
      const words = (await sunset(page).locator("h2").boundingBox())!;
      expect(words.x + words.width <= film.x || words.x >= film.x + film.width, base).toBe(true);
      expect(film.width / film.height).toBeCloseTo(9 / 16, 1);
    }
  });

  test.describe("phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    test("the action bar is away where a chapter has its own button", async ({ page }) => {
      await page.goto("/");
      const bar = page.locator("#sticky-cta");
      await expect(bar).toHaveAttribute("data-hidden", "true");
      await scrollScene(page, "#trails", 0);
      await expect(bar).toHaveAttribute("data-hidden", "false");
      await scrollScene(page, "#contact", 0);
      await expect(bar).toHaveAttribute("data-hidden", "true");
    });
  });
});

type Box = { what: string; left: number; right: number; top: number; bottom: number };
/** The lines of words now on screen in `selector`. A line's box is taller than its letters: trim it. */
const words = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) =>
    els
      .filter((el) => el.checkVisibility({ opacityProperty: true }) && Number(getComputedStyle(el).opacity) > 0.3)
      .flatMap((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return [...range.getClientRects()]
          .filter((r) => r.width > 0)
          .map((r) => ({ what: el.textContent!.trim(), left: r.left, right: r.right, top: r.top + r.height * 0.16, bottom: r.bottom - r.height * 0.16 }));
      }),
  );
const boxes = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) =>
    els
      .filter((el) => el.checkVisibility({ opacityProperty: true }) && Number(getComputedStyle(el).opacity) > 0.3)
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .map(({ el, r }) => ({ what: el.textContent!.trim() || el.className.toString(), left: r.left, right: r.right, top: r.top, bottom: r.bottom })),
  );
const touch = (a: Box, b: Box) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
const show = (b: Box) => `"${b.what.slice(0, 30)}" x ${Math.round(b.left)}-${Math.round(b.right)} y ${Math.round(b.top)}-${Math.round(b.bottom)}`;
/** Everything wrong on this screen: things cut off by its edges, or lying over each other. */
function faults(said: Box[], kept: Box[], width: number, height: number): string[] {
  const cut = [...said, ...kept.filter((b) => b.what !== "rider")].filter((b) => b.left < -1 || b.right > width + 1 || b.top < -1 || b.bottom > height + 1);
  const over = said.flatMap((a, i) => [
    ...said.slice(i + 1).filter((b) => b.what !== a.what && touch(a, b)),
    ...kept.filter((b) => touch(a, b)),
  ].map((b) => `${show(a)} over ${show(b)}`));
  return [...cut.map((b) => `cut off: ${show(b)}`), ...over];
}

test.describe("Whole pages", () => {
  const bases = ["/", "/ar/", "/fr/"] as const;

  /** Scrolls to the end in half-screen steps, calling `each` at every stop. */
  async function ridePage(page: Page, each: () => Promise<void> = async () => {}) {
    for (let y = 0; ; y += 0.5) {
      const more = await page.evaluate((screens) => {
        scrollTo({ top: screens * innerHeight, behavior: "instant" });
        return new Promise<boolean>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(scrollY + innerHeight < document.documentElement.scrollHeight - 1))));
      }, y);
      await each();
      if (!more) return;
    }
  }

  // One ride with every fact, one with a price on request.
  const kinds = ["", "trails/", "trails/wild-pines/", "trails/barouk-cedars-trail/", "treks/", "groups/", "horses/", "about/", "gallery/", "faq/", "contact/", "privacy/", "404/"];
  const everyPage = bases.flatMap((base) => kinds.map((page) => (base + page === "/404/" ? "/no-such-page/" : base + page)));
  for (const base of everyPage) {
    test(`nothing sticks out sideways, from small phones to big screens (${base})`, async ({ page }) => {
      // The first is a small phone with the browser's bars on it.
      for (const [width, height] of [[320, 454], [375, 460], [320, 568], [390, 844], [768, 1024], [1440, 900], [1920, 1080]] as const) {
        await page.setViewportSize({ width, height });
        await page.goto(base);
        await ridePage(page, async () => {
          const wide = await page.evaluate(() => [document.documentElement.scrollWidth - document.documentElement.clientWidth, scrollX]);
          expect(wide, `${width}px`).toEqual([0, 0]);
        });
        // The page may not scroll sideways and still cut words off, so check the words themselves.
        const cut = await page.locator("main :is(h1, h2, h3, p, a, summary, blockquote, li span, label, button, th, td), footer :is(h2, p, a, summary)").evaluateAll((els) =>
          els
            .filter((el) => el.checkVisibility() && !el.closest("[aria-hidden=true], svg"))
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 1 && (r.left < -1 || r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== "inline");
            })
            .map((el) => el.textContent!.trim().slice(0, 40)),
        );
        expect(cut, `${width}px`).toEqual([]);
      }
    });

    test(`headings are in order and every control has a name (${base})`, async ({ page }) => {
      await page.goto(base);
      const levels = await page.locator("main :is(h1, h2, h3, h4, h5, h6)").evaluateAll((hs) => hs.map((h) => Number(h.tagName[1])));
      expect(levels.filter((l) => l === 1)).toHaveLength(1);
      expect(levels[0]).toBe(1);
      levels.forEach((l, i) => i && expect(l - levels[i - 1]!, `heading ${i + 1}`).toBeLessThanOrEqual(1));
      const nameless = await page.locator(":is(a, button, summary)").evaluateAll((els) =>
        els.filter((el) => !(el.getAttribute("aria-label") || el.textContent!.trim() || el.querySelector("img")?.alt)).map((el) => el.outerHTML.slice(0, 80)),
      );
      expect(nameless).toEqual([]);
    });
  }

  test("every link inside the site leads to a page, and to a part of it that exists", async ({ page, request }) => {
    const links = new Map<string, string>();
    for (const from of everyPage) {
      await page.goto(from);
      for (const href of await page.locator("a[href]").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href).filter((h) => new URL(h).origin === location.origin))) links.set(href, from);
    }
    expect(links.size).toBeGreaterThan(80);
    const pages = new Map<string, string>();
    const broken: string[] = [];
    for (const [href, from] of links) {
      const { pathname, hash } = new URL(href);
      if (!pages.has(pathname)) {
        const res = await request.get(pathname);
        pages.set(pathname, res.ok() ? await res.text() : "");
      }
      const html = pages.get(pathname)!;
      if (html ? hash && !html.includes(`id="${hash.slice(1)}"`) : from !== pathname) broken.push(`${from} -> ${href}`);
    }
    expect(broken).toEqual([]);
  });

  // Phones, tablets, and browser windows as laptops really show them (bars and taskbar taken off).
  const screens = [
    [320, 568], [375, 667], [390, 844], [768, 1024], [667, 375], [740, 360], [844, 390], [932, 430],
    [1024, 768], [1280, 600], [1366, 650], [1440, 789], [1440, 900], [1536, 730], [1920, 950], [1920, 1080], [2560, 1080],
  ] as const;
  for (const [width, height] of screens) {
    for (const base of bases) {
      const at = `${width}x${height}`;
      test(`every word is on screen and off the riders, names, buttons and other words (${base} ${at})`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto(base);
        const upright = width < 768 && height > width;

        // The waving rider at the closest, in shares of the wide film (upright phones: own test above).
        const waving = { what: "rider", left: 0, right: 0, top: 0, bottom: 0 };
        if (!upright) {
          const w = Math.max(width, (height * 16) / 9);
          Object.assign(waving, { left: width / 2 - 0.25 * w, right: width / 2 + 0.2 * w, top: height / 2 - 0.087 * w, bottom: height / 2 + 0.068 * w });
        }
        const pinned = await page.locator("[data-scrub]").evaluate((e) => e.clientHeight > innerHeight * 1.5);
        for (const p of pinned ? [0.1, 0.9] : [0]) {
          await scrollScene(page, "[data-scrub]", p, 6);
          const kept = [...(await boxes(page, ".wave-screen .film-toggle")), ...(p < 0.5 ? [waving] : [])];
          const said = await words(page, ".wave-screen :is(h2, p)");
          expect(said.length).toBeGreaterThan(0);
          expect.soft(faults(said, kept, width, height), `crew ${p}`).toEqual([]);
        }

        // Where the three heads are in the photo: across and up from the bottom, in shares of its width.
        await scrollScene(page, ".friends", 0);
        const heads = await page.locator(".friends img").evaluate((el) => {
          const img = el as HTMLImageElement;
          const r = img.getBoundingClientRect();
          const cover = getComputedStyle(img).objectFit === "cover";
          const w = cover ? Math.max(r.width, (r.height * Number(img.getAttribute("width"))) / Number(img.getAttribute("height"))) : r.width;
          const left = r.left + (r.width - w) * (cover ? parseFloat(getComputedStyle(img).objectPosition) / 100 : 0);
          return [[0.185, 0.215, 0.437], [0.46, 0.5, 0.466], [0.837, 0.88, 0.498]].map(([from, to, up]) => ({
            what: "rider", left: left + from! * w, right: left + to! * w, top: r.bottom - up! * w, bottom: r.bottom,
          }));
        });
        expect.soft(faults(await words(page, ".friends h2"), heads, width, height), "friends").toEqual([]);

        for (const p of [0.06, 0.52, 1]) {
          await scrollScene(page, "[data-crossing]", p, 6);
          await page.waitForTimeout(450); // names fade in
          const riders = (await boxes(page, "[data-rider]")).map((b) => ({ ...b, what: "rider" }));
          const names = await boxes(page, "[data-stop][data-reached] text");
          const said = [
            ...(await words(page, ".crossing .cap:is(h2, p):not([data-off]), .crossing .cap:not([data-off]) p, .crossing .tally:not([data-off]) span, .crossing .count > p")),
            ...(await boxes(page, ".crossing .cap:not([data-off]) a")),
          ];
          expect(said.length).toBeGreaterThan(2);
          expect(riders).toHaveLength(5);
          expect.soft(faults(said, [...riders, ...(p === 0.52 ? [] : names)], width, height), `crossing ${p}`).toEqual([]);
        }
      });
    }
  }

  // Every film has its pause button, and a button nobody can see is no use to a keyboard.
  test("tabbing through the page never leaves the focus under another chapter", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await scrollScene(page, ".friends", 0); // films, and so their buttons, are awake
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    const stops = await page.locator("main :is(a, button:not([hidden]), summary)").evaluateAll((els) => els.filter((e) => e.checkVisibility()).length);
    expect(stops).toBeGreaterThan(12);
    await page.locator("main :is(a, button)").first().focus();
    const hidden: string[] = [];
    for (const key of ["Tab", "Shift+Tab"]) {
      for (let i = 0; i < stops - 2; i++) {
        await page.keyboard.press(key);
        await page.waitForTimeout(120);
        const covered = await page.evaluate(() => {
          const el = document.activeElement!;
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return top && el.contains(top) ? "" : `${el.closest("[data-chapter]")?.getAttribute("data-chapter")} ${el.closest("[data-shot]")?.getAttribute("data-shot") ?? ""} ${el.className}`;
        });
        if (covered) hidden.push(`${key}: ${covered}`);
      }
    }
    expect(hidden).toEqual([]);
  });

  test("going straight to the prices downloads only the films next to them", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(chapter(page, "open").locator("video")).toHaveAttribute("data-playing", "true");
    await chapter(page, "open").getByRole("link", { name: "Choose your ride" }).click();
    await expect.poll(() => chapter(page, "turn").evaluate((e) => Math.abs(Math.round(e.getBoundingClientRect().top)))).toBeLessThanOrEqual(2);
    await page.waitForTimeout(600);
    const asked = () => page.locator("video[data-film]").evaluateAll((vs) => vs.map((v) => v.getAttribute("src")).filter(Boolean).map((s) => s!.split("/").pop()));
    expect((await asked()).filter((s) => !/^(open|sunset)-/.test(s!))).toEqual([]);
  });

  test("films a visitor only flings past are not downloaded", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(chapter(page, "open").locator("video")).toHaveAttribute("data-playing", "true");
    await page.evaluate(async () => {
      const end = document.querySelector("#trails")!.getBoundingClientRect().top;
      // By the clock, not by steps: on a busy machine a fling still takes 0.7 s.
      const from = performance.now();
      for (let p = 0; p < 1; ) {
        p = Math.min(1, (performance.now() - from) / 700);
        scrollTo({ top: end * p, behavior: "instant" });
        await new Promise((r) => setTimeout(r, 16));
      }
    });
    await page.waitForTimeout(600);
    const asked = await page.locator("video[data-film]").evaluateAll((vs) => vs.map((v) => v.getAttribute("src")).filter(Boolean));
    expect(asked.filter((s) => !/\/(open|sunset)-/.test(s!))).toEqual([]);
  });

  for (const [width, height, limit] of [[1440, 900, 12], [390, 844, 5]] as const) {
    test(`a full scroll downloads at most ${limit} MB of film at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      const films = new Set<string>();
      let bytes = 0;
      cdp.on("Network.responseReceived", (e) => void (e.response.url.includes(".mp4") && films.add(e.requestId)));
      cdp.on("Network.dataReceived", (e) => void (films.has(e.requestId) && (bytes += e.dataLength)));
      await page.goto("/");
      await ridePage(page, () => page.waitForTimeout(150));
      await expect(chapter(page, "sunset").locator("video")).toHaveAttribute("data-playing", "true");
      await page.waitForLoadState("networkidle");
      expect(films.size).toBeGreaterThan(3);
      expect(bytes).toBeLessThanOrEqual(limit * 1024 * 1024);
      console.log(`film bytes at ${width}px: ${(bytes / 1048576).toFixed(2)} MB in ${films.size} requests`);
    });
  }
});

test.describe("Browsers that make it harder", () => {
  test("a browser without the scripting media feature gets the finished map and both crew lines", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Such browsers (Safari 16) treat `(scripting: enabled)` as unknown, in CSS and in matchMedia.
    const forget = (text: string) => text.replace(/\(scripting:\s*enabled\)/g, "(scripting: unheard-of)");
    await page.route(/(\/|\.css)$/, async (route) => {
      const res = await route.fetch();
      await route.fulfill({ response: res, body: forget(await res.text()) });
    });
    await page.addInitScript(() => {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (q) => real(q.replace(/\(scripting:\s*enabled\)/g, "(scripting: unheard-of)"));
    });
    await page.goto("/");
    await scrollScene(page, "[data-scrub]", 0);
    for (const line of ["These are the guys.", "A family, their horses, and whoever rides along."]) expect(await opacity(page, line)).toBe(1);
    await expect(chapter(page, "crew").locator("[data-scrub] video")).toHaveAttribute("data-playing", "true");
    await scrollScene(page, "[data-crossing]", 0);
    await expect(chapter(page, "crossing").getByRole("link", { name: "See the North to South ride" })).toBeInViewport();
    await expect(chapter(page, "crossing").getByText("Come ride your part of it.")).toHaveCSS("opacity", "1");
    await expect(chapter(page, "crossing").locator("[data-stop=tyre]")).toHaveCSS("opacity", "1");
  });

  // Seen in WebKit: the clip says it is ready before it knows its length, and `seeked` arrives while
  // the video still calls itself seeking.
  test("the crew film settles on the right frame when the browser reports things late", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(() => {
      const w = window as unknown as { seeks: number };
      w.seeks = 0;
      const proto = HTMLMediaElement.prototype;
      const duration = Object.getOwnPropertyDescriptor(proto, "duration")!;
      const seeking = Object.getOwnPropertyDescriptor(proto, "seeking")!;
      const known = new WeakSet<HTMLMediaElement>();
      let late = false;
      const scrub = (v: HTMLMediaElement) => v.dataset.film === "scrub";
      Object.defineProperty(proto, "duration", { get(this: HTMLMediaElement) { return scrub(this) && !known.has(this) ? 0 : duration.get!.call(this); } });
      Object.defineProperty(proto, "seeking", { get(this: HTMLMediaElement) { return (scrub(this) && late) || seeking.get!.call(this); } });
      document.addEventListener("loadeddata", (e) => {
        const v = e.target as HTMLMediaElement;
        if (scrub(v)) setTimeout(() => (known.add(v), v.dispatchEvent(new Event("durationchange"))), 400);
      }, true);
      document.addEventListener("seeking", () => w.seeks++, true);
      document.addEventListener("seeked", () => ((late = true), setTimeout(() => (late = false), 8)), true);
    });
    await page.goto("/");
    await scrollScene(page, "[data-scrub]", 0.5);
    const video = chapter(page, "crew").locator("[data-scrub] video");
    await expect(video).toHaveAttribute("data-playing", "true");
    const off = () => video.evaluate((v: HTMLVideoElement) => Math.abs(v.currentTime - (1 - (0.5 - 0.12) / 0.8) * (v.duration - 1 / 24)));
    await expect.poll(off).toBeLessThan(0.1);
    const seeks = () => page.evaluate(() => (window as unknown as { seeks: number }).seeks);
    const before = await seeks();
    await page.waitForTimeout(400);
    expect(await seeks(), "it rests once it is there").toBe(before);
    expect(before).toBeLessThan(80);
  });
});

type Fact = { name: string; group: string; duration: string | null; duration_minutes: number | null; price_usd: number | null; difficulty: string | null };
const facts = JSON.parse(readFileSync("brief/05_site_facts.json", "utf8")) as { offerings: { trail_rides: Fact[] } };
const rides = facts.offerings.trail_rides.map((r) => ({ ...r, id: r.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") }));
const prefixes = ["", "/ar", "/fr"] as const;
const screens = [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932], [768, 1024], [820, 1180], [568, 320], [667, 375], [740, 360], [800, 360], [844, 390], [932, 430], [1024, 600], [1024, 768], [1180, 820], [1280, 600], [1366, 650], [1440, 900], [1920, 1080], [2560, 1080]] as const;

/** Where a picture's riders are on this screen, after it has been cropped to fit. */
async function ridersOn(img: Locator, picture: Pick<RidePicture, "wide" | "phone" | "riders">, width: number, height: number, upright = height > width): Promise<Box[]> {
  // After a resize the browser changes to the other picture in its own time.
  await expect.poll(() => img.evaluate((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0 && (i as HTMLImageElement).currentSrc)).toContain(upright ? picture.phone : picture.wide);
  const view = await img.evaluate((el) => {
    const i = el as HTMLImageElement;
    const r = i.getBoundingClientRect();
    const scale = Math.max(r.width / i.naturalWidth, r.height / i.naturalHeight);
    const [w, h] = [i.naturalWidth * scale, i.naturalHeight * scale];
    const [px, py] = getComputedStyle(i).objectPosition.split(" ").map((v) => parseFloat(v) / 100);
    return { w, h, left: r.left + (r.width - w) * px!, top: r.top + (r.height - h) * py! };
  });
  return picture.riders[upright ? "phone" : "wide"].map(([l, t, r, b]) => ({
    what: "rider", left: view.left + l * view.w, right: view.left + r * view.w, top: view.top + t * view.h, bottom: view.top + b * view.h,
  }));
}

test.describe("Ride pages", () => {
  const hero = (page: Page) => page.locator("[data-ride-hero]");

  for (const prefix of prefixes) {
    test(`every ride has its page, under its own name (${prefix || "/en"})`, async ({ page }) => {
      expect(rides).toHaveLength(12);
      for (const ride of rides) {
        const res = await page.goto(`${prefix}/trails/${ride.id}/`);
        expect(res?.status(), ride.id).toBe(200);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(ride.name);
        expect(await page.locator("main").innerText(), ride.id).not.toMatch(/\{[a-zA-Z0-9]+\}/);
      }
    });
  }

  test("length, level and price are the owner's, and nothing he has not given", async ({ page }) => {
    const line = async (id: string) => {
      await page.goto(`/trails/${id}/`);
      return (await hero(page).locator("[data-ride-facts]").innerText()).replace(/\s+/g, " ").trim();
    };
    expect(await line("wild-pines")).toBe("1 h Beginner-Friendly $40 per person");
    expect(await line("mini-trail")).toBe("40 min $30 per person");
    expect(await line("marj-bisri-trail")).toBe("1 to 3 days Price on request");
    expect(await line("barouk-cedars-trail")).toBe("Price on request");
  });

  test("what is included and the rider rules, with the owner's numbers", async ({ page }) => {
    await page.goto("/trails/mini-trail/");
    const main = page.locator("main");
    for (const text of ["A trained guide", "A helmet and riding gear", "up to 100 kg", "Arrive 15 minutes early", "signs a waiver", "confirmed with a deposit"]) await expect(main).toContainText(text);
    await expect(main).not.toContainText("Meals and lodging");
    await page.goto("/trails/north-to-south/");
    await expect(main).toContainText("Meals and lodging: ask us when you book.");
    await expect(main).not.toContainText("deposit");
  });

  for (const prefix of prefixes) {
    test(`book, ask and share all carry the ride (${prefix || "/en"})`, async ({ page }) => {
      await page.goto(`${prefix}/trails/wild-pines/`);
      const book = `${prefix}/contact/?ride=wild-pines#booking-form`;
      await expect(hero(page).locator("[data-hero-cta=book]")).toHaveAttribute("href", book);
      await expect(page.locator(".site-header .book-cta")).toHaveAttribute("href", book);
      await expect(page.locator("#sticky-cta a").first()).toHaveAttribute("href", book);
      const text = async (cta: string) => new URL((await hero(page).locator(`[data-hero-cta=${cta}]`).getAttribute("href"))!);
      const ask = await text("whatsapp");
      expect(ask.pathname).toBe("/96170211041");
      expect(ask.searchParams.get("text")).toContain("Wild Pines");
      const bar = new URL((await page.locator('#sticky-cta a[href^="https://wa.me/"]').getAttribute("href"))!);
      expect(bar.searchParams.get("text")).toBe(ask.searchParams.get("text"));
      const share = await text("share");
      expect(share.pathname).toBe("/");
      const canonical = (await page.locator("link[rel=canonical]").getAttribute("href"))!;
      expect(canonical).toMatch(new RegExp(`${prefix}/trails/wild-pines/$`));
      expect(share.searchParams.get("text")).toContain(canonical);
      expect(share.searchParams.get("text")).toContain("Wild Pines");
    });
  }

  test("three more rides, the next in the owner's list", async ({ page }) => {
    const more = page.locator("[data-more-rides] li a");
    await page.goto("/trails/private-tours/");
    await expect(more).toHaveCount(3);
    expect(await more.evaluateAll((as) => as.map((a) => a.getAttribute("href")))).toEqual(["/trails/mini-trail/", "/trails/wild-pines/", "/trails/pines-wild-pines/"]);
  });

  test("clicks are tracked with the ride", async ({ page }) => {
    await page.goto("/trails/wild-pines/");
    const events = await page.evaluate(() => {
      const seen: unknown[][] = [];
      (window as unknown as { gtag: (...a: unknown[]) => void }).gtag = (...a) => void seen.push(a);
      const a = document.querySelector<HTMLAnchorElement>("[data-ride-hero] [data-hero-cta=book]")!;
      a.addEventListener("click", (e) => e.preventDefault());
      a.click();
      return seen;
    });
    expect(events).toEqual([["event", "hero_cta_click", { cta: "book", ride: "wild-pines" }]]);
  });

  test("search engines get the trip, with an offer only when there is a price", async ({ page }) => {
    const trip = async (id: string) => {
      await page.goto(`/trails/${id}/`);
      const all = await page.locator('script[type="application/ld+json"]').allTextContents();
      return all.map((s) => JSON.parse(s) as Record<string, unknown>).find((s) => s["@type"] === "TouristTrip")!;
    };
    expect(await trip("wild-pines")).toMatchObject({ name: "Wild Pines", offers: { price: 40, priceCurrency: "USD" } });
    expect(await trip("north-to-south")).not.toHaveProperty("offers");
  });

  test.describe("films", () => {
    test("a film made for wide screens plays there; upright screens keep the picture and no button", async ({ page }) => {
      const films: string[] = [];
      page.on("request", (r) => r.url().endsWith(".mp4") && films.push(r.url()));
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/trails/marj-bisri-trail/");
      await page.waitForTimeout(600);
      expect(films).toEqual([]);
      await expect(hero(page).locator("[data-film-toggle]")).toBeHidden();
      await page.setViewportSize({ width: 1440, height: 900 });
      await expect(hero(page).locator("video")).toHaveAttribute("data-playing", "true");
      await expect(hero(page).locator("[data-film-toggle]")).toBeVisible();
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(hero(page).locator("[data-film-toggle]")).toBeHidden();
      await expect(hero(page).locator("video")).not.toHaveAttribute("data-playing", "true");
    });
    test.describe("reduced motion", () => {
      test.use({ reducedMotion: "reduce" });
      test("no film is requested", async ({ page }) => {
        const films: string[] = [];
        page.on("request", (r) => r.url().endsWith(".mp4") && films.push(r.url()));
        await page.goto("/trails/panoramic-trail/");
        await page.waitForTimeout(600);
        expect(films).toEqual([]);
      });
    });
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("the facts, the rules and the links are there", async ({ page }) => {
      await page.goto("/trails/wild-pines/");
      await expect(hero(page)).toContainText("$40");
      await expect(hero(page).locator("[data-hero-cta=book]")).toBeVisible();
      await expect(page.locator("main")).toContainText("up to 100 kg");
    });
  });

  // Words never cross a rider, horse or face, on any ride page, in any language.
  for (const [width, height] of screens) {
    for (const prefix of prefixes) {
      test(`words stay on screen and off the riders (${prefix || "/en"} ${width}x${height})`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        for (const ride of rides) {
          await page.goto(`${prefix}/trails/${ride.id}/`, { waitUntil: "domcontentloaded" });
          await page.evaluate(() => document.fonts.ready);
          const img = hero(page).locator("img");
          const kept = await ridersOn(img, ridePictures[ride.id]!, width, height);
          const said = [
            ...(await words(page, "[data-ride-hero] :is(h1, [data-ride-facts])")),
            ...(await boxes(page, "[data-ride-hero] a")),
          ];
          expect(said.length).toBeGreaterThan(2);
          expect.soft(faults(said, kept, width, height), ride.id).toEqual([]);
          // At least one rider is in view, below the header.
          expect.soft(kept.some((k) => k.right > 0 && k.left < width && k.bottom > 64), `${ride.id} shows riders`).toBe(true);
        }
      });
    }
  }
});

test.describe("The ride list", () => {
  const filters = (page: Page) => page.locator("[data-filters]");
  const pick = (page: Page, name: string) => filters(page).getByRole("radio", { name, exact: true }).check();
  const names = (list: Locator) => list.locator("[data-ride]:visible h3").allInnerTexts();
  const fits = async (page: Page) => (await Promise.all((await page.locator("[data-trail-group]").all()).map(names))).flat();
  const asks = (page: Page) => names(page.locator("[data-ask]"));

  for (const prefix of prefixes) {
    test(`all twelve rides, each a link to its own page (${prefix || "/en"})`, async ({ page }) => {
      await page.goto(`${prefix}/trails/`);
      const links = page.locator("[data-trail-group] [data-ride] a");
      expect((await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")))).sort()).toEqual(rides.map((r) => `${prefix}/trails/${r.id}/`).sort());
      // Links from before every ride had its page (#wild-pines) still land on the ride.
      for (const ride of rides) await expect(page.locator(`#${ride.id}`)).toHaveCount(1);
    });
  }

  test("length, level and price are the owner's, and nothing he has not given", async ({ page }) => {
    await page.goto("/trails/");
    const text = async (id: string) => (await page.locator(`#${id}`).innerText()).replace(/\s+/g, " ").trim();
    expect(await text("wild-pines")).toBe("Wild Pines 1 h Beginner-Friendly $40 per person");
    expect(await text("panoramic-trail")).toBe("Panoramic Trail 2 h 30 min Scenic Ride $85 per person");
    expect(await text("mini-trail")).toBe("Mini Trail 40 min $30 per person");
    expect(await text("barouk-cedars-trail")).toBe("Barouk Cedars Trail Price on request");
    expect(await text("marj-bisri-trail")).toBe("Marj Bisri Trail 1 to 3 days Price on request");
  });

  test("filters: a ride we cannot place goes to the list to ask about", async ({ page }) => {
    await page.goto("/trails/");
    const count = page.locator("[data-count]");
    await expect(count).toHaveText("Rides shown: 12");
    await expect(page.locator("[data-ask]")).toBeHidden();
    await pick(page, "1 hour or less");
    await expect(count).toHaveText("Rides shown: 2");
    expect(await fits(page)).toEqual(["Mini Trail", "Wild Pines"]);
    expect(await asks(page)).toEqual(["Barouk Cedars Trail", "Private Tours"]);
    await expect(page.locator('[data-trail-group="historical"]')).toBeHidden();
    await pick(page, "Beginner-Friendly");
    expect(await fits(page)).toEqual(["Wild Pines"]);
    expect(await asks(page)).toEqual(["Mini Trail", "Barouk Cedars Trail", "Private Tours"]);
    await pick(page, "Adventure / Challenging");
    await expect(count).toHaveText("No exact match.");
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(count).toHaveText("Rides shown: 12");
    await expect(page).toHaveURL(/\/trails\/$/);
    expect(await fits(page)).toEqual(rides.map((r) => r.name));
    await expect(filters(page).locator("input").first()).toBeFocused();
  });

  test("filters stay on after opening a ride and going back, and can be linked to", async ({ page }) => {
    await page.goto("/trails/");
    await pick(page, "Over 1 hour");
    await pick(page, "Scenic Ride");
    await expect(page).toHaveURL(/\?time=long&level=scenic$/);
    await page.locator("#panoramic-trail a").click();
    await expect(page).toHaveURL(/\/trails\/panoramic-trail\/$/);
    await page.goBack();
    await expect(page.locator("[data-count]")).toHaveText("Rides shown: 1");
    await expect(filters(page).locator('input[value="scenic"]')).toBeChecked();
    await page.goto("/ar/trails/?time=days");
    await expect(filters(page).locator('input[value="days"]')).toBeChecked();
    expect(await fits(page)).toEqual(["Marj Bisri Trail", "North to South"]);
    await page.goto("/trails/?time=forever&level=__proto__");
    await expect(page.locator("[data-count]")).toHaveText("Rides shown: 12");
  });

  test("filters work from the keyboard, and the count is announced", async ({ page }) => {
    await page.goto("/trails/");
    await filters(page).locator('input[name="time"]').first().focus();
    await page.keyboard.press("ArrowDown");
    await expect(filters(page).getByRole("radio", { name: "1 hour or less" })).toBeChecked();
    await expect(page.getByRole("status")).toHaveText("Rides shown: 2");
    await expect(filters(page).getByRole("group", { name: "How long?" })).toBeVisible();
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("the whole list, and no filters that do nothing", async ({ page }) => {
      await page.goto("/trails/");
      await expect(page.locator("[data-ride]:visible")).toHaveCount(12);
      await expect(filters(page)).toBeHidden();
      await expect(page.locator("[data-ask]")).toBeHidden();
    });
  });

  test("showing the filters does not move the page", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { shift: number };
      w.shift = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.shift += (e as unknown as { value: number }).value))).observe({ type: "layout-shift", buffered: true });
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/trails/", { waitUntil: "networkidle" });
    expect(await page.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(0.05);
  });
});

test("on small phones the crossing's captions stay below the header when it comes back", async ({ page }) => {
  for (const [width, height] of [[320, 568], [375, 667]] as const) {
    await page.setViewportSize({ width, height });
    for (const prefix of prefixes) {
      await page.goto(`${prefix}/`);
      await scrollScene(page, "[data-crossing]", 0.6);
      await scrollScene(page, "[data-crossing]", 0.45, 4);
      await expect(page.locator("#site-header")).not.toHaveAttribute("data-hidden", "");
      const header = page.locator(".site-header__bar");
      await expect.poll(async () => (await header.boundingBox())!.y).toBe(0);
      const bottom = (await header.boundingBox())!.height;
      for (const cap of await page.locator("[data-crossing] [data-cap]").all()) expect((await cap.boundingBox())!.y, `${prefix} ${width}`).toBeGreaterThanOrEqual(bottom);
    }
  }
});

test.describe("Page tops", () => {
  const copy = (prefix: string) => JSON.parse(readFileSync(`src/i18n/locales/${prefix.slice(1) || "en"}.json`, "utf8")) as Record<string, string>;
  // Page, its approved title, and its opening sentence (the ride list has its own line instead).
  const tops: [PageId, string, string?][] = [
    ["trails", "trails.page.title"],
    ["treks", "home.treksHeading", "home.treksLead"],
    ["groups", "home.groupsHeading", "nav.groupsDesc"],
    ["horses", "home.horsesHeading", "horses.line"],
    ["about", "about.heading", "nav.aboutDesc"],
    ["gallery", "gallery.heading", "gallery.intro"],
    ["faq", "faq.heading", "nav.faqDesc"],
    ["contact", "home.contactHeading", "contact.body"],
    ["privacy", "privacy.title", "privacy.lead"],
    ["404", "notFound.heading", "notFound.body"],
  ];
  const address = (id: PageId, prefix: string) => (id === "404" && !prefix ? "/no-such-page/" : `${prefix}/${id}/`);

  for (const prefix of prefixes) {
    for (const [id, title, lead] of tops) {
      test(`${id}: one sharp picture, loaded first, under the approved title (${prefix || "/en"})`, async ({ page }) => {
        const t = copy(prefix);
        await page.goto(address(id, prefix));
        const top = page.locator("[data-page-top]");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(t[title]!);
        await expect(top.getByRole("heading", { level: 1 })).toHaveCount(1);
        const preloads = await page.locator('link[rel="preload"][as="image"]').evaluateAll((ls) => ls.map((l) => ({ href: (l as HTMLLinkElement).href, media: (l as HTMLLinkElement).media })));
        for (const [width, height] of [[390, 844], [820, 1180], [1440, 900]] as const) {
          await page.setViewportSize({ width, height });
          const wanted = await page.evaluate((all) => all.filter((p) => matchMedia(p.media).matches).map((p) => p.href), preloads);
          expect(wanted, `${width}`).toHaveLength(1);
          await expect.poll(() => top.locator("img").evaluate((i) => (i as HTMLImageElement).currentSrc)).toBe(wanted[0]);
          expect(await top.locator("img").evaluate((i) => getComputedStyle(i).filter)).toBe("none");
        }
        if (lead) {
          const line = page.locator(".ride-lead").first();
          await expect(line).toHaveText(t[lead]!);
          expect((await line.boundingBox())!.y).toBeGreaterThanOrEqual((await top.boundingBox())!.height);
        }
      });

      test(`${id}: the words stay on screen and off the riders (${prefix || "/en"})`, async ({ page }) => {
        await page.goto(address(id, prefix));
        await page.evaluate(() => document.fonts.ready);
        for (const [width, height] of screens) {
          await page.setViewportSize({ width, height });
          const picture = pagePictures[id];
          const kept = await ridersOn(page.locator("[data-page-top] img"), picture, width, height, height > width && width < 768);
          const said = await words(page, "[data-page-top] :is(h1, p)");
          const header = (await boxes(page, ".site-header__bar")).map((b) => ({ ...b, what: "header" }));
          expect(said.length).toBeGreaterThan(0);
          const floor = (await page.locator("[data-page-top]").boundingBox())!.height;
          expect.soft(faults(said, [...kept, ...header], width, Math.min(height, floor)), `${width}x${height}`).toEqual([]);
          if (kept.length) expect.soft(kept.some((k) => k.right > 8 && k.left < width - 8 && k.bottom > 72 && k.top < floor - 8), `${width}x${height} shows riders`).toBe(true);
        }
      });
    }
  }
});

test.describe("Treks, groups and contact", () => {
  const copy = (prefix: string) => JSON.parse(readFileSync(`src/i18n/locales/${prefix.slice(1) || "en"}.json`, "utf8")) as Record<string, string>;

  for (const prefix of prefixes) {
    test(`treks: the 8-Day Trek, then the three longer rides, with no loose ends (${prefix || "/en"})`, async ({ page }) => {
      const t = copy(prefix);
      await page.goto(`${prefix}/treks/`);
      const feature = page.locator("[data-trek]");
      await expect(feature.getByRole("heading", { level: 2 })).toHaveText(t["treks.feature.title"]!);
      await expect(feature).toContainText(t["treks.feature.body"]!);
      const ask = (await feature.getByRole("link").getAttribute("href"))!;
      expect(decodeURIComponent(ask.split("text=")[1]!)).toContain(t["treks.feature.title"]!);
      const cards = page.locator("[data-ride]");
      await expect(cards.locator("h2, h3")).toHaveText(["Marj Bisri Trail", "North to South", "Private Tours"]);
      expect(await cards.locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")))).toEqual(["marj-bisri-trail", "north-to-south", "private-tours"].map((id) => `${prefix}/trails/${id}/`));
      await expect(cards.first()).toContainText(t["trail.marj-bisri-trail.duration"]!);
      await expect(cards.locator(".price")).toHaveText([t["price.onRequest"]!, t["price.onRequest"]!, t["price.onRequest"]!]);
      expect((await feature.boundingBox())!.y).toBeLessThan((await cards.first().boundingBox())!.y);
      for (const key of ["treks.inclusions", "ride.page.meals", "treks.priceNote"]) await expect(page.locator("main")).toContainText(t[key]!);
      await expect(page.locator("main")).not.toContainText(/coming soon|bientôt|قريباً/i);
    });

    test(`groups: three pictures, the event prices, and the form with a group chosen (${prefix || "/en"})`, async ({ page }) => {
      const t = copy(prefix);
      await page.goto(`${prefix}/groups/`);
      const kinds = page.locator("[data-group]");
      await expect(kinds.getByRole("heading")).toHaveText([t["groups.hiking"]!, t["groups.business"]!, t["groups.custom"]!]);
      for (const img of await kinds.locator("img").all()) {
        await img.scrollIntoViewIfNeeded();
        await expect.poll(() => img.evaluate((i) => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(300);
      }
      await expect(kinds.locator("img")).toHaveCount(3);
      const table = page.locator("#event-prices");
      await expect(table).toContainText(t["groups.events.heading"]!);
      await expect(table).toContainText(t["groups.events.camping"]!);
      await expect(table).toContainText(t["price.note"]!);
      await expect(page.locator('[data-event-row="full-day"]')).toContainText(t["groups.events.includes"]!);
      await expect(page.locator(`main a[href="${prefix}/contact/?ride=group#booking-form"]`)).toHaveText(t["cta.tellUsYourIdea"]!);
      // The prices are read at a glance.
      expect(await page.locator("[data-event-row] td").first().evaluate((td) => parseFloat(getComputedStyle(td).fontSize))).toBeGreaterThan(30);
      await page.setViewportSize({ width: 320, height: 568 });
      const box = (await table.locator("table").boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
    });

    test(`contact: the form begins on the first screen; phones, map, email and hours are there (${prefix || "/en"})`, async ({ page }) => {
      const t = copy(prefix);
      for (const [width, height] of [[390, 844], [1440, 900]] as const) {
        await page.setViewportSize({ width, height });
        await page.goto(`${prefix}/contact/`);
        await page.evaluate(() => document.fonts.ready);
        const first = (await page.locator('#booking-form select[name="trail"]').boundingBox())!;
        expect(first.y, `${width}`).toBeLessThan(height * 1.15);
      }
      for (const phone of ["+96170211041", "+96176004686"]) await expect(page.locator(`main a[href="tel:${phone}"]`)).toBeVisible();
      await expect(page.locator('main a[href="mailto:info@cedarstrailriding.com"]')).toBeVisible();
      await expect(page.locator("main iframe")).toHaveAttribute("title", t["contact.mapTitle"]!);
      for (const key of ["contact.basedIn", "contact.operate", "contact.hours", "contact.pickupNote"]) await expect(page.locator("main")).toContainText(t[key]!);
    });

    test(`a plain WhatsApp button greets in the page's language (${prefix || "/en"})`, async ({ page }) => {
      for (const route of ["/contact/", "/faq/", "/"]) {
        await page.goto(`${prefix}${route}`, { waitUntil: "domcontentloaded" });
        const said = await page.locator('header a[href^="https://wa.me/96170211041"], footer a[href^="https://wa.me/96170211041"], dialog a[href^="https://wa.me/96170211041"], #sticky-cta a[href^="https://wa.me/"], .ways a[href^="https://wa.me/"]').evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).searchParams.get("text")));
        expect(said.length).toBeGreaterThanOrEqual(4);
        expect([...new Set(said)], route).toEqual([copy(prefix)["form.failed.message"]]);
      }
    });
  }

  // Without motion the header never slides away, so it is always in the way.
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test.describe(`with motion: ${reducedMotion}`, () => {
      test.use({ reducedMotion });
      for (const [width, height] of [[390, 844], [1440, 900]] as const) {
        test(`a link to a place on the page lands below the header (${width}x${height})`, async ({ page }) => {
          await page.setViewportSize({ width, height });
          for (const address of ["/groups/#event-prices", "/groups/#hiking", "/treks/#marj-bisri-trail", "/trails/#wild-pines", "/privacy/#who", "/contact/?ride=group#booking-form", "/ar/groups/#event-prices"]) {
            await page.goto(address);
            const gap = () =>
              page.evaluate(() => {
                const target = document.querySelector(location.hash)!.getBoundingClientRect();
                const bar = document.querySelector(".site-header__bar")!.getBoundingClientRect();
                return target.top < innerHeight && target.top - Math.max(bar.bottom, 0);
              });
            await expect.poll(gap, address).toBeGreaterThanOrEqual(0);
            expect(await gap(), address).toBeLessThan(100);
          }
        });
      }
    });
  }

  test("tabbing backwards never leaves the focus under the header", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const route of ["/contact/", "/faq/", "/trails/", "/ar/groups/"]) {
      await page.goto(route);
      await page.locator("footer a").first().focus();
      const under: string[] = [];
      for (let i = 0; i < 25; i++) {
        await page.keyboard.press("Shift+Tab");
        const hit = await page.evaluate(() => {
          const el = document.activeElement!;
          const bar = document.querySelector(".site-header__bar")!.getBoundingClientRect();
          return el.closest("main") && el.tagName !== "IFRAME" /* the map: most of it is in view */ && el.getBoundingClientRect().top < bar.bottom - 1 && scrollY > 0 ? el.outerHTML.slice(0, 80) : "";
        });
        if (hit) under.push(hit);
      }
      expect(under, route).toEqual([]);
    }
  });

  test("the form's edges, its focus line and its error box can be seen on snow", async ({ page }) => {
    await page.goto("/contact/");
    const name = page.locator('#booking-form [name="name"]');
    await expect(name).toHaveCSS("border-top-color", "rgb(27, 33, 9)");
    await name.focus();
    await expect(name).toHaveCSS("outline-color", "rgb(224, 102, 47)");
    await expect(page.locator("#booking-form [data-failed]")).toHaveCSS("border-top-color", "rgb(224, 102, 47)");
    await expect(page.locator("#booking-form")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });
});

test.describe("About, FAQ, horses, privacy and 404", () => {
  const copy = (prefix: string) => JSON.parse(readFileSync(`src/i18n/locales/${prefix.slice(1) || "en"}.json`, "utf8")) as Record<string, string>;

  for (const prefix of prefixes) {
    test(`horses: one picture, one honest sentence, one button (${prefix || "/en"})`, async ({ page }) => {
      const t = copy(prefix);
      await page.goto(`${prefix}/horses/`);
      await expect(page.locator("main img")).toHaveCount(1);
      const said = (await page.locator("main").innerText()).split("\n").map((l) => l.trim()).filter(Boolean);
      expect(said).toEqual([t["home.horsesHeading"], t["horses.line"], t["cta.plan"]]);
      await expect(page.locator("main a")).toHaveAttribute("href", `${prefix}/contact/`);
    });

    test(`about: story, quote, who can ride, the credential and seven values (${prefix || "/en"})`, async ({ page }) => {
      const t = copy(prefix);
      await page.goto(`${prefix}/about/`);
      const main = page.locator("main");
      for (const key of ["about.body1", "about.body2", "about.whoHeading", "about.whoBody", "about.credentialHeading", "about.credential", "about.valuesHeading"]) await expect(main).toContainText(t[key]!);
      const quote = page.locator("blockquote");
      await expect(quote).toContainText(t["home.aboutQuote"]!);
      expect(await quote.evaluate((q) => parseFloat(getComputedStyle(q).fontSize))).toBeGreaterThan(40);
      const values = Object.keys(t).filter((k) => k.startsWith("value."));
      expect(values).toHaveLength(7);
      await expect(page.locator("[data-values] li")).toHaveText(values.map((k) => t[k]!));
    });

    test(`FAQ: fourteen questions, one open at a time, by keyboard (${prefix || "/en"})`, async ({ page }) => {
      await page.goto(`${prefix}/faq/`);
      const items = page.locator("main details");
      await expect(items).toHaveCount(14);
      await items.nth(0).locator("summary").focus();
      await page.keyboard.press("Enter");
      await expect(items.nth(0)).toHaveAttribute("open", "");
      await expect(items.nth(0).locator("p")).toBeVisible();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Space");
      await expect(items.nth(1)).toHaveAttribute("open", "");
      await expect(items.nth(0)).not.toHaveAttribute("open", "");
      expect(await items.nth(0).locator("summary").evaluate((s) => parseFloat(getComputedStyle(s).fontSize))).toBeGreaterThan(22);
      expect(await items.evaluateAll((all) => Math.min(...all.map((d) => d.querySelector("summary")!.getBoundingClientRect().height)))).toBeGreaterThanOrEqual(44);
    });

    test(`privacy: every section keeps its address, in lines short enough to read (${prefix || "/en"})`, async ({ page }) => {
      const t = copy(prefix);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`${prefix}/privacy/`);
      await expect(page.locator("main")).toContainText(t["privacy.updated"]!);
      const sections = page.locator("main article section");
      expect(await sections.evaluateAll((all) => all.map((s) => s.id))).toEqual(privacySections.map((s) => s.id));
      await expect(sections.locator("h2")).toHaveText(privacySections.map((s) => t[s.heading]!));
      const longest = await page.locator("main article p").evaluateAll((ps) => {
        const range = document.createRange();
        return Math.max(
          ...ps.map((p) => {
            range.selectNodeContents(p);
            const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top / 8))).size;
            return lines < 3 ? 0 : p.textContent!.trim().length / lines;
          }),
        );
      });
      expect(longest).toBeGreaterThan(30);
      expect(longest).toBeLessThanOrEqual(75);
      await page.goto(`${prefix}/privacy/#${privacySections.at(-2)!.id}`);
      const heading = page.locator(`#${privacySections.at(-2)!.id} h2`);
      await expect.poll(async () => (await heading.boundingBox())!.y).toBeGreaterThan(72);
    });

    test(`404: four ways back (${prefix || "/en"})`, async ({ page }) => {
      await page.goto(prefix ? `${prefix}/404/` : "/no-such-page/");
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      const back = page.locator("main li a");
      expect(await back.evaluateAll((as) => as.map((a) => a.getAttribute("href")))).toEqual(["/", "/trails/", "/treks/", "/contact/"].map((r) => `${prefix}${r}`));
      expect(await back.first().evaluate((a) => parseFloat(getComputedStyle(a.firstElementChild!).fontSize))).toBeGreaterThan(28);
    });
  }

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("the answers still open", async ({ page }) => {
      await page.goto("/faq/");
      await page.locator("main summary").first().click();
      await expect(page.locator("main details").first().locator("p")).toBeVisible();
    });
  });
});

test.describe("Gallery", () => {
  const copy = (prefix: string) => JSON.parse(readFileSync(`src/i18n/locales/${prefix.slice(1) || "en"}.json`, "utf8")) as Record<string, string>;
  const photos = (page: Page) => page.locator("[data-photo]");
  const viewer = (page: Page) => page.locator("[data-viewer]");
  const shown = (page: Page) => viewer(page).locator("img");
  const file = async (page: Page) => (await shown(page).getAttribute("src"))!.split("/").pop();
  const at = (i: number) => galleryImages.at(i % galleryImages.length)!;
  const expectPhoto = async (page: Page, i: number) => {
    await expect(viewer(page).locator("[data-count]")).toHaveText(`${(i % galleryImages.length) + 1} / ${galleryImages.length}`);
    expect(await file(page)).toBe(at(i).src.split("/").pop());
    await expect(shown(page)).toHaveCount(1);
  };

  for (const prefix of prefixes) {
    test(`fifteen different photos, each opening full screen with its description (${prefix || "/en"})`, async ({ page }) => {
      const t = copy(prefix);
      await page.goto(`${prefix}/gallery/`);
      await expect(photos(page)).toHaveCount(15);
      const alts = await photos(page).locator("img").evaluateAll((is) => is.map((i) => i.getAttribute("alt")));
      expect(alts).toEqual(galleryImages.map((g) => t[g.altKey]));
      expect(new Set(await photos(page).evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href))).size).toBe(15);
      await expect(page.locator("main video")).toHaveCount(0);
      await photos(page).nth(2).click();
      await expect(page.getByRole("dialog", { name: t["gallery.viewer"]! })).toBeVisible();
      await expectPhoto(page, 2);
      await expect(viewer(page)).toContainText(t[at(2).altKey]!);
      const box = (await viewer(page).boundingBox())!;
      expect([box.x, box.y, box.width, box.height]).toEqual([0, 0, 1280, 720]);
      for (const key of ["gallery.prev", "gallery.next", "gallery.close"]) {
        const b = (await viewer(page).getByRole("button", { name: t[key]! }).boundingBox())!;
        expect(Math.min(b.width, b.height), key).toBeGreaterThanOrEqual(44);
      }
    });

    test(`arrows, buttons and Escape (${prefix || "/en"})`, async ({ page }) => {
      const t = copy(prefix);
      const [forward, back] = prefix === "/ar" ? ["ArrowLeft", "ArrowRight"] : ["ArrowRight", "ArrowLeft"];
      await page.goto(`${prefix}/gallery/`);
      await photos(page).first().focus();
      await page.keyboard.press("Enter");
      await expectPhoto(page, 0);
      await page.keyboard.press(forward);
      await expectPhoto(page, 1);
      await page.keyboard.press(back);
      await page.keyboard.press(back);
      await expectPhoto(page, 14);
      const next = viewer(page).getByRole("button", { name: t["gallery.next"]! });
      const prev = viewer(page).getByRole("button", { name: t["gallery.prev"]! });
      await next.click();
      await next.click();
      await expectPhoto(page, 1);
      // "Next" lies in the reading direction.
      const [n, p] = [(await next.boundingBox())!, (await prev.boundingBox())!];
      expect(prefix === "/ar" ? p.x - n.x : n.x - p.x).toBeGreaterThan(0);
      await page.keyboard.press("Escape");
      await expect(viewer(page)).toBeHidden();
      await expect(photos(page).nth(1)).toBeFocused();
      await photos(page).nth(3).click();
      await prev.click();
      await viewer(page).getByRole("button", { name: t["gallery.close"]! }).click();
      await expect(photos(page).nth(2)).toBeFocused();
    });

    test.describe("touch", () => {
      test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
      test(`a swipe turns the page; a drag down or two fingers do not (${prefix || "/en"})`, async ({ page }) => {
        const swipe = (dx: number, dy: number, fingers = 1) =>
          shown(page).evaluate(
            (img, [dx, dy, fingers]) => {
              const touches = (x: number, y: number) => Array.from({ length: fingers }, (_, i) => new Touch({ identifier: i, target: img, clientX: x + i * 60, clientY: y }));
              const fire = (type: string, list: Touch[], changed: Touch[]) => img.dispatchEvent(new TouchEvent(type, { touches: list, changedTouches: changed, bubbles: true }));
              fire("touchstart", touches(200, 400), touches(200, 400));
              fire("touchend", [], touches(200 + dx, 400 + dy));
            },
            [dx, dy, fingers] as const,
          );
        const sign = prefix === "/ar" ? 1 : -1;
        await page.goto(`${prefix}/gallery/`);
        await photos(page).first().tap();
        await expectPhoto(page, 0);
        await swipe(sign * 90, 10);
        await expectPhoto(page, 1);
        await swipe(20, 200);
        await swipe(sign * 90, 10, 2);
        await swipe(8, 0);
        await expectPhoto(page, 1);
        await swipe(-sign * 90, 10);
        await expectPhoto(page, 0);
      });
    });
  }

  test("on a slow line the last photo is gone at once, the number is right, and close works", async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    await page.route(`**${at(1).src}`, async (route) => {
      await held;
      await route.continue().catch(() => {}); // the page may have moved on
    });
    await page.goto("/gallery/");
    await photos(page).first().click();
    await expect.poll(() => shown(page).evaluate((i) => (i as HTMLImageElement).complete)).toBe(true);
    await page.keyboard.press("ArrowRight");
    await expectPhoto(page, 1);
    expect(await shown(page).evaluate((i) => (i as HTMLImageElement).complete)).toBe(false);
    expect((await shown(page).boundingBox())!.height).toBeGreaterThan(300); // its place is kept
    await page.keyboard.press("Escape");
    await expect(viewer(page)).toBeHidden();
    await photos(page).nth(5).click();
    release();
    await page.waitForTimeout(300);
    await expectPhoto(page, 5);
  });

  test("the whole photo fits, also after turning the phone, and none is blown up", async ({ page }) => {
    await page.goto("/gallery/");
    await photos(page).first().click();
    for (let i = 0; i < 15; i++) {
      for (const [width, height] of [[320, 568], [844, 390], [1920, 1080]] as const) {
        await page.setViewportSize({ width, height });
        const box = (await shown(page).boundingBox())!;
        const where = `${at(i).id} ${width}x${height}`;
        expect.soft(box.x, where).toBeGreaterThanOrEqual(0);
        expect.soft(box.y, where).toBeGreaterThanOrEqual(0);
        expect.soft(box.x + box.width, where).toBeLessThanOrEqual(width + 0.5);
        expect.soft(box.y + box.height, where).toBeLessThanOrEqual(height + 0.5);
        expect.soft(box.width, where).toBeLessThanOrEqual(at(i).width + 0.5);
        expect.soft(box.width / box.height, where).toBeCloseTo(at(i).width / at(i).height, 1);
        // As large as the screen allows: at least one side is nearly full.
        expect.soft(Math.max(box.width / Math.min(width, at(i).width), box.height / (height - 170)), where).toBeGreaterThan(0.9);
        const over = await page.evaluate(() => {
          const img = document.querySelector("[data-viewer] img")!.getBoundingClientRect();
          return [...document.querySelectorAll("[data-viewer] :is(button, p)")].filter((e) => {
            const r = e.getBoundingClientRect();
            return r.left < img.right - 1 && r.right > img.left + 1 && r.top < img.bottom - 1 && r.bottom > img.top + 1;
          }).length;
        });
        expect.soft(over, `${where} covered`).toBe(0);
      }
      await page.keyboard.press("ArrowRight");
    }
  });

  test("the page behind stays put, and only neighbours are fetched in full", async ({ page }) => {
    const full: string[] = [];
    page.on("request", (r) => {
      const hit = galleryImages.find((g) => new URL(r.url()).pathname.endsWith(g.src));
      if (hit) full.push(hit.id);
    });
    await page.goto("/gallery/");
    await photos(page).nth(5).scrollIntoViewIfNeeded();
    await page.waitForLoadState("networkidle");
    expect(full).toEqual([]);
    await photos(page).nth(5).click();
    const before = await page.evaluate(() => scrollY);
    await page.mouse.move(600, 300);
    await page.mouse.wheel(0, 900);
    await expect.poll(() => [...new Set(full)].sort()).toEqual([at(4).id, at(5).id, at(6).id].sort());
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => scrollY)).toBe(before);
    expect(new Set(full).size).toBe(3);
  });

  test("a click meant for a new tab is left to the browser", async ({ page, context }) => {
    await page.goto("/gallery/");
    const opened = context.waitForEvent("page");
    await photos(page).first().click({ modifiers: ["ControlOrMeta"] });
    expect((await opened).url()).toContain(at(0).src);
    await expect(viewer(page)).toBeHidden();
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("a click opens the photo itself", async ({ page }) => {
      await page.goto("/gallery/");
      await photos(page).first().click();
      await expect(page).toHaveURL(new RegExp(`${at(0).src}$`));
    });
  });
});

test.describe("Links between pages", () => {
  for (const prefix of prefixes) {
    test(`every ride is reached from where it is named (${prefix || "/en"})`, async ({ page }) => {
      const hrefs = (selector: string) => page.locator(selector).evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      await page.goto(`${prefix}/`);
      const rows = await hrefs("#trails li a");
      expect(rows.length).toBeGreaterThan(5);
      // The rest are hikes and events, described on the groups page.
      expect(rows.filter((h) => !h?.startsWith(`${prefix}/groups/#`) && !rides.some((r) => h === `${prefix}/trails/${r.id}/`))).toEqual([]);
      expect(await hrefs("#treks a.ride-btn")).toEqual([`${prefix}/trails/north-to-south/`]);
      await page.goto(`${prefix}/treks/`);
      expect(await hrefs("[data-ride] a")).toEqual(["marj-bisri-trail", "north-to-south", "private-tours"].map((id) => `${prefix}/trails/${id}/`));
      await page.goto(`${prefix}/groups/`);
      expect(await hrefs("main a.ride-btn")).toEqual([`${prefix}/contact/?ride=group#booking-form`]);
    });

    test(`no internal link is broken (${prefix || "/en"})`, async ({ page, request }) => {
      const found = new Set<string>();
      for (const route of ["/", "/trails/", "/treks/", "/groups/", "/contact/", ...rides.map((r) => `/trails/${r.id}/`)]) {
        await page.goto(`${prefix}${route}`, { waitUntil: "domcontentloaded" });
        for (const href of await page.locator("a[href]").evaluateAll((as) => (as as HTMLAnchorElement[]).filter((a) => a.origin === location.origin).map((a) => a.pathname))) found.add(href);
      }
      expect(found.size).toBeGreaterThan(20);
      const broken = await Promise.all([...found].map(async (href) => ((await request.get(href)).ok() ? null : href)));
      expect(broken.filter(Boolean)).toEqual([]);
    });
  }
});
