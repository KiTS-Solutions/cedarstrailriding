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
