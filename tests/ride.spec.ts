import { test, expect, type Page } from "@playwright/test";

// The "Ride with us" homepage (docs/superpowers/specs/2026-12-26-ride-with-us-design.md): six
// full-screen chapters. Everything about the other pages stays in smoke.spec.ts.

test.describe("Look", () => {
  test("home uses the ride look; inner pages keep theirs", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-look", "ride");
    expect(await page.locator("h1").evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Sofia Sans Extra Condensed");
    await expect(page.locator("[data-topbar]")).toHaveCount(0);
    await page.goto("/trails/");
    await expect(page.locator("html")).not.toHaveAttribute("data-look", "ride");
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
