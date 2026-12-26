import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { heroMedia } from "../src/data/heroMedia";

test.describe("Home page", () => {
  test("renders the hero and primary nav", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Cedars Trail Riding/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Explore Lebanon on Horseback",
    );
    await expect(
      page.getByRole("link", { name: "Book Today" }).first(),
    ).toBeVisible();
  });

  test("primary nav links resolve to real pages", async ({ page, request }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Primary" });
    const hrefs = await nav
      .locator("a")
      .evaluateAll((links) => links.map((el) => el.getAttribute("href")));

    for (const href of hrefs) {
      if (!href) continue;
      const response = await request.get(href);
      expect(response.status(), `expected ${href} to resolve`).toBeLessThan(
        400,
      );
    }
  });

  test("pathway cards under the hero link to their pages, per locale", async ({
    page,
  }) => {
    for (const [prefix, title] of [
      ["", "Multi-day Treks"],
      ["/fr", "Treks de plusieurs jours"],
    ] as const) {
      await page.goto(`${prefix}/`);
      const cards = page.locator("[data-pathways] article");
      await expect(cards).toHaveCount(3);
      const hrefs = await cards
        .locator("h2 a")
        .evaluateAll((links) => links.map((el) => el.getAttribute("href")));
      expect(hrefs).toEqual(
        ["/trails/", "/treks/", "/groups/"].map((p) => `${prefix}${p}`),
      );
      await expect(cards.nth(1).getByRole("link")).toHaveText(title);
    }
  });

  test("never renders the Tennessee 'Cedars of Lebanon' collision", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("body")).not.toContainText(/tennessee/i);
  });

  test("home trail cards carry per-person prices", async ({ page }) => {
    await page.goto("/");
    const cards = page.locator("#trails [data-trail-card]");
    await expect(cards.first()).toContainText(/\$\d+/);
    await expect(cards.first()).toContainText("per person");
  });
});

test.describe("Arabic locale", () => {
  test("serves RTL layout with Arabic nav labels", async ({ page }) => {
    await page.goto("/ar/");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(
      page.getByRole("link", { name: "المسارات" }).first(),
    ).toBeVisible();
  });
});

test.describe("French locale", () => {
  test("serves LTR layout with French nav labels", async ({ page }) => {
    await page.goto("/fr/");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(
      page.getByRole("link", { name: "Sentiers" }).first(),
    ).toBeVisible();
  });
});

test.describe("Language switcher", () => {
  test("preserves the current route when switching locale", async ({
    page,
  }) => {
    await page.goto("/trails/");
    const switcher = page.getByRole("group", { name: "Language" });
    await expect(
      switcher.getByRole("link", { name: "English" }),
    ).toHaveAttribute("aria-current", "true");
    await switcher.getByRole("link", { name: "العربية" }).click();
    await expect(page).toHaveURL(/\/ar\/trails\/?$/);
  });
});

test.describe("Header", () => {
  const header = (page: Page) => page.locator("#site-header");

  test("marks the current page in the nav, and only that page", async ({
    page,
  }) => {
    await page.goto("/trails/");
    const nav = page.getByRole("navigation", { name: "Primary" });
    await expect(nav.getByRole("link", { name: "Trails" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
    await page.goto("/contact/");
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(0);
    await expect(
      header(page).getByRole("link", { name: "Book Today" }),
    ).toHaveAttribute("aria-current", "page");
  });

  test.describe("home overlay", () => {
    test.use({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });

    test("is transparent over the hero and turns solid once past it", async ({
      page,
    }) => {
      await page.goto("/");
      await expect(header(page)).toHaveAttribute("data-overlay", "");
      await expect(header(page)).toHaveAttribute("data-state", "top");
      // The hero starts under the header (overlay), not below it.
      const heroTop = await page
        .locator("[data-hero]")
        .evaluate((el) => el.getBoundingClientRect().top);
      const headerTop = await header(page).evaluate(
        (el) => el.getBoundingClientRect().top,
      );
      expect(Math.abs(heroTop - headerTop)).toBeLessThan(2);

      await page.evaluate(() => {
        const hero = document.querySelector("[data-hero]")!;
        window.scrollTo(0, hero.getBoundingClientRect().bottom + window.scrollY);
      });
      await expect(header(page)).toHaveAttribute("data-state", "solid");
      await expect(header(page)).toHaveAttribute("data-scrolled", "");
    });

    test("hero content stays clear of the overlaid header", async ({ page }) => {
      await page.goto("/");
      const headerBottom = await header(page).evaluate(
        (el) => el.getBoundingClientRect().bottom,
      );
      const plate = (await page.locator(".ctr-hero__plate").boundingBox())!;
      const eyebrow = (await page
        .locator('[data-act="intro"] .ctr-hero__eyebrow')
        .boundingBox())!;
      // The panel sits below the header; a full-bleed video deliberately runs under it.
      if (heroMedia.layout === "panel") expect(plate.y).toBeGreaterThanOrEqual(headerBottom);
      expect(eyebrow.y).toBeGreaterThanOrEqual(headerBottom);
    });
  });

  test("inner pages: solid header with the location/contact strip on desktop", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/trails/");
    await expect(header(page)).not.toHaveAttribute("data-overlay", "");
    await expect(header(page)).not.toHaveAttribute("data-state", /.*/);
    const strip = page.locator("[data-topbar]");
    await expect(strip.locator('a[href="tel:+96170211041"]')).toBeVisible();
    await expect(strip.locator('a[href="mailto:info@cedarstrailriding.com"]')).toBeVisible();
    await expect(
      header(page).locator('a[href^="https://wa.me/"]'),
    ).toBeVisible();
  });

  test("the logo lockup does not mirror on /ar/", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ar/trails/");
    const mark = (await page.locator(".logo-mark").boundingBox())!;
    const word = (await page.locator(".logo-word").boundingBox())!;
    expect(mark.x).toBeLessThan(word.x);
  });

  test.describe("phones", () => {
    test.use({ viewport: { width: 375, height: 812 }, reducedMotion: "no-preference" });

    test("hides on scroll down and returns on scroll up", async ({ page }) => {
      await page.goto("/trails/");
      await page.mouse.wheel(0, 600);
      await expect(header(page)).toHaveAttribute("data-hidden", "");
      await page.mouse.wheel(0, -120);
      await expect(header(page)).not.toHaveAttribute("data-hidden", "");
    });

    test("drawer marks the current page and offers call, WhatsApp and email", async ({
      page,
    }) => {
      await page.goto("/trails/");
      await page.getByRole("button", { name: "Menu", exact: true }).click();
      const drawer = page.getByRole("dialog", { name: "Menu" });
      await expect(drawer.getByRole("link", { name: /^Trails/ })).toHaveAttribute(
        "aria-current",
        "page",
      );
      await expect(drawer.locator('a[href="tel:+96170211041"]')).toBeVisible();
      await expect(drawer.locator('a[href="tel:+96176004686"]')).toBeVisible();
      await expect(drawer.locator('a[href^="https://wa.me/"]')).toBeVisible();
      await expect(drawer.locator('a[href^="mailto:"]')).toBeVisible();
      // Primary actions stay above the fold on a short phone.
      const book = (await drawer.getByRole("link", { name: "Book Today" }).boundingBox())!;
      expect(book.y + book.height).toBeLessThanOrEqual(812);
    });
  });
});

test.describe("Booking form", () => {
  test("renders required fields and the spam honeypot", async ({ page }) => {
    await page.goto("/contact/");
    const form = page.locator("#booking-form");
    await expect(form.locator('input[name="name"]')).toHaveAttribute(
      "required",
      "",
    );
    await expect(form.locator('input[name="phone"]')).toHaveAttribute(
      "required",
      "",
    );
    await expect(form.locator('select[name="interest"]')).toHaveAttribute(
      "required",
      "",
    );
    await expect(form.locator('input[name="botcheck"]')).toBeHidden();
    await expect(form.locator('button[type="submit"]')).toBeVisible();
  });

  // Audit 2026-12-13: the language select used to default to English on every locale.
  for (const [prefix, lang] of [["", "en"], ["/ar", "ar"], ["/fr", "fr"]] as const) {
    test(`language preference defaults to the page locale (${lang})`, async ({ page }) => {
      await page.goto(`${prefix}/contact/`);
      await expect(page.locator('#booking-form select[name="language_preference"]')).toHaveValue(lang);
    });
  }

  // Audit 2026-12-13: flex layout dropped the space in "Call +961…", and the compiler dropped the
  // one before the privacy link ("details:privacy policy"). Checked as rendered gaps, all locales.
  for (const prefix of ["", "/ar", "/fr"]) {
    test(`call buttons and privacy line keep their spaces (${prefix || "/en"})`, async ({ page }) => {
      await page.goto(`${prefix}/contact/`);
      const gaps = await page.evaluate(() => {
        const range = document.createRange();
        const textBox = (n: Node) => (range.selectNodeContents(n), range.getBoundingClientRect());
        return [...document.querySelectorAll<HTMLAnchorElement>('main a.btn-secondary[href^="tel:"]')].map((a) => {
          const label = [...a.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())!;
          const t = textBox(label);
          const b = a.querySelector("bdi")!.getBoundingClientRect();
          return Math.max(b.left - t.right, t.left - b.right);
        });
      });
      expect(gaps.length).toBeGreaterThan(0);
      for (const g of gaps) expect(g).toBeGreaterThanOrEqual(3);
      const note = page.locator('#booking-form a[href*="/privacy/"]').locator("xpath=..");
      await expect(note).toHaveText(/[:：]\s+\S/);
    });
  }

  test("the trail picker lists every trail plus Lebanon By Saddle", async ({ page }) => {
    await page.goto("/contact/");
    const options = page.locator('select[name="trail"] option');
    // "—" placeholder + 12 trails + Lebanon By Saddle
    await expect(options).toHaveCount(14);
    await expect(options.filter({ hasText: "Mini Trail" })).toHaveCount(1);
    await expect(options.filter({ hasText: "Lebanon By Saddle" })).toHaveCount(1);
  });
});

test.describe("Prices (owner's list, USD per person)", () => {
  test("trail cards show the owner's prices and durations", async ({ page }) => {
    await page.goto("/trails/");
    const card = (name: string) => page.locator("[data-trail-card]").filter({ has: page.getByRole("heading", { name, exact: true }) });
    await expect(card("Mini Trail")).toContainText("$30");
    await expect(card("Mini Trail")).toContainText("40 min");
    await expect(card("Wild Pines")).toContainText("$40");
    await expect(card("Wild Pines")).toContainText("1 h");
    await expect(card("Panoramic Trail")).toContainText("$85");
    await expect(card("Panoramic Trail")).toContainText("2 h 30 min");
    await expect(card("Beiteddine Palace")).toContainText("$70");
    await expect(card("Barouk Cedars Trail")).toContainText("Price on request");
    await expect(card("Mini Trail")).toContainText("per person");
    await expect(page.locator("[data-price-rule]").first()).toContainText("First hour $40 · $15 per extra 30 minutes");
    await expect(page.locator('[data-trail-group="national"]')).toContainText("First hour $50 · $35 per extra hour");
  });

  test("the treks page shows only multi-day offerings, not short rides", async ({ page }) => {
    await page.goto("/treks/");
    const main = page.locator("main");
    await expect(main.locator("[data-trail-card]").filter({ hasText: "Marj Bisri Trail" })).toHaveCount(1);
    await expect(main).not.toContainText("Mini Trail");
    await expect(main).not.toContainText("Wild Pines");
  });

  test("the groups page lists the per-person event prices", async ({ page }) => {
    await page.goto("/groups/");
    const rows = page.locator("[data-event-row]");
    await expect(rows).toHaveCount(6);
    await expect(page.locator('[data-event-row="30min"]')).toContainText("$30");
    await expect(page.locator('[data-event-row="full-day"]')).toContainText("$225");
    await expect(page.locator('[data-event-row="full-day"]')).toContainText("meals & transportation");
    await expect(page.locator('[data-event-row="30min"]')).not.toContainText("meals");
  });

  test("Arabic prices keep Latin digits and read LTR", async ({ page }) => {
    await page.goto("/ar/trails/");
    const price = page.locator("[data-trail-card]").first().locator("[data-trail-price] bdi");
    await expect(price).toHaveText("$30");
    await expect(price).toHaveAttribute("dir", "ltr");
    await expect(page.locator("[data-trail-card]").first()).toContainText("للشخص");
    await expect(page.locator("[data-trail-card]").first()).toContainText("40 دقيقة");
  });

  test("Arabic sentences render the $ on the left of the digits", async ({ page }) => {
    for (const [route, selector] of [
      ["/ar/trails/", "[data-price-rule]"],
      ["/ar/faq/", "main details:nth-of-type(8)"],
    ] as const) {
      await page.goto(route);
      const wrong = await page.locator(selector).first().evaluate((el) => {
        const bad: string[] = [];
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        const left = (node: Text, i: number) => {
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          return range.getBoundingClientRect().left;
        };
        for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
          const text = node.textContent ?? "";
          for (let i = text.indexOf("$"); i !== -1; i = text.indexOf("$", i + 1)) {
            let d = i + 1;
            while (d < text.length && !/\d/.test(text[d])) d++;
            if (d < text.length && left(node, i) > left(node, d)) bad.push(text.slice(i, d + 3));
          }
        }
        return bad;
      });
      expect(wrong, route).toEqual([]);
    }
  });

  test("the FAQ carries the rider rules with real numbers, no unfilled tokens", async ({ page }) => {
    for (const route of ["/faq/", "/ar/faq/", "/fr/faq/", "/trails/", "/ar/trails/", "/fr/groups/"]) {
      await page.goto(route);
      const text = await page.locator("main").innerText();
      expect(text, route).not.toMatch(/\{[a-zA-Z0-9]+\}/);
    }
    await page.goto("/faq/");
    const main = page.locator("main");
    await expect(main.locator("details")).toHaveCount(14);
    await expect(main).toContainText("up to 100 kg");
    await expect(main).toContainText("15 minutes before your ride");
    await expect(main).toContainText("Shouf trails start at $30 per person");
    await expect(main).not.toContainText("refund");
  });
});

test.describe("Autoplay hero", () => {
  const hero = (page: Page) => page.locator("[data-hero]");
  const heroVideo = (page: Page) => page.locator("[data-hero-video]");
  const playing = (page: Page) =>
    heroVideo(page).evaluate((v: HTMLVideoElement) => !v.paused);
  const currentTime = (page: Page) =>
    heroVideo(page).evaluate((v: HTMLVideoElement) => v.currentTime);
  const mediaRequests = (page: Page): string[] => {
    const media: string[] = [];
    page.on("request", (r) => {
      if (/\.mp4(\?|$)/.test(r.url())) media.push(r.url());
    });
    return media;
  };
  const untilPlaying = async (page: Page) => {
    await expect(hero(page)).toHaveAttribute("data-mode", "play");
    await expect(hero(page)).toHaveAttribute("data-ready", "true");
  };

  test("Act I H1 is visible at load and the skip link targets #trails", async ({
    page,
  }) => {
    await page.goto("/");
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toBeVisible();
    await expect(h1).toHaveCSS("opacity", "1");
    await expect(page.locator('[data-act="intro"]')).toHaveCSS("opacity", "1");
    await expect(page.locator("[data-hero-skip]")).toHaveAttribute(
      "href",
      "#trails",
    );
    await expect(page.locator("h1")).toHaveCount(1);
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("stays in static mode and never requests the video", async ({
      page,
    }) => {
      const media = mediaRequests(page);
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      await expect(hero(page)).toHaveAttribute("data-mode", "static");
      expect(media).toEqual([]);
      await expect(
        page.locator('[data-hero] [data-hero-cta="book"]'),
      ).toBeVisible();
      await expect(page.locator("[data-hero-toggle]")).toBeHidden();
    });
  });

  test("autoplays the desktop clip, muted and looping", async ({ page }) => {
    const media = mediaRequests(page);
    await page.goto("/");
    await untilPlaying(page);
    expect(await playing(page)).toBe(true);
    const v = await heroVideo(page).evaluate((el: HTMLVideoElement) => ({
      muted: el.muted,
      loop: el.loop,
      duration: el.duration,
    }));
    expect(v).toEqual({
      muted: true,
      loop: true,
      duration: expect.any(Number),
    });
    // The seamless 13 s loop (scripts/encode-hero-v2.sh).
    expect(v.duration).toBeCloseTo(13, 0);
    expect(media.some((u) => u.includes("play-hd.mp4"))).toBe(true);
    expect(media.some((u) => u.includes("play-mobile.mp4"))).toBe(false);
    await expect(heroVideo(page)).toHaveCSS("opacity", "1");
  });

  test("a 3g connection estimate still autoplays, on the lighter 540p clip", async ({
    page,
  }) => {
    // Chrome reports "3g" for ordinary high-RTT broadband (e.g. 350 ms in Lebanon).
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "connection", {
        value: { effectiveType: "3g", saveData: false },
      }),
    );
    const media = mediaRequests(page);
    await page.goto("/");
    await untilPlaying(page);
    const lite = (heroMedia.video.lite ?? heroMedia.video.mobile).split("/").pop()!;
    expect(media.some((u) => u.includes(lite))).toBe(true);
    expect(media.some((u) => u.includes("play-hd.mp4"))).toBe(false);
  });

  for (const vp of [
    { name: "desktop", width: 1440, height: 900 },
    { name: "phone", width: 375, height: 812 },
  ]) {
    test(`the hero is one screen tall: the next section starts at the fold (${vp.name})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");
      await untilPlaying(page);
      const bottom = await hero(page).evaluate(
        (el) => el.getBoundingClientRect().bottom,
      );
      // +8: at 375px the copy itself is a few px taller than the min-height, so content wins.
      expect(bottom).toBeLessThanOrEqual(vp.height + 8);
      expect(bottom).toBeGreaterThanOrEqual(vp.height - 8);
    });

    test(`static to play upgrade causes no layout shift (${vp.name})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.addInitScript(() => {
        const w = window as unknown as { __cls: number };
        w.__cls = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            const ls = e as PerformanceEntry & {
              value: number;
              hadRecentInput: boolean;
            };
            if (!ls.hadRecentInput) w.__cls += ls.value;
          }
        }).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto("/");
      await untilPlaying(page);
      await page.waitForTimeout(500);
      const cls = await page.evaluate(
        () => (window as unknown as { __cls: number }).__cls,
      );
      expect(cls).toBeLessThan(0.02);
    });
  }

  test("the acts and the rail follow the footage as it plays", async ({
    page,
  }) => {
    test.setTimeout(30_000);
    await page.goto("/");
    await untilPlaying(page);
    await expect(page.locator('a[data-chapter="shouf"]')).toHaveAttribute(
      "aria-current",
      "true",
    );
    // Ridge from 0.32 of the 13 s loop, ride from 0.68: real playback, no seeking.
    await expect(page.locator('[data-act="ridge"]')).toHaveCSS("opacity", "1", {
      timeout: 8000,
    });
    await expect(page.locator('[data-act="intro"]')).toHaveCSS("opacity", "0");
    await expect(page.locator('a[data-chapter="ridge"]')).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(page.locator('[data-act="ride"]')).toHaveCSS("opacity", "1", {
      timeout: 8000,
    });
    await expect(page.locator('a[data-chapter="ride"]')).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  test("the pause button stops the footage and the copy, and resumes them", async ({
    page,
  }) => {
    await page.goto("/");
    await untilPlaying(page);
    const toggle = page.locator("[data-hero-toggle]");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(toggle).toHaveAccessibleName("Pause video");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(toggle).toHaveAccessibleName("Play video");
    await expect.poll(() => playing(page)).toBe(false);
    const t = await currentTime(page);
    const p = await hero(page).evaluate((el) =>
      el.style.getPropertyValue("--p"),
    );
    await page.waitForTimeout(1000);
    expect(await currentTime(page)).toBe(t);
    expect(
      await hero(page).evaluate((el) => el.style.getPropertyValue("--p")),
    ).toBe(p);
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => playing(page)).toBe(true);
    await expect.poll(() => currentTime(page)).toBeGreaterThan(t);
  });

  test("keyboard focus inside the copy holds the loop still", async ({
    page,
  }) => {
    await page.goto("/");
    await untilPlaying(page);
    await page.locator('[data-hero] [data-hero-cta="book"]').focus();
    await expect.poll(() => playing(page)).toBe(false);
    // The visitor's own pause state is untouched.
    await expect(page.locator("[data-hero-toggle]")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await page.locator("[data-hero-toggle]").focus();
    await expect.poll(() => playing(page)).toBe(true);
  });

  test("refused autoplay keeps the poster and offers the play button", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      HTMLMediaElement.prototype.play = function () {
        return Promise.reject(new DOMException("blocked", "NotAllowedError"));
      };
    });
    await page.goto("/");
    await expect(hero(page)).toHaveAttribute("data-mode", "play");
    const toggle = page.locator("[data-hero-toggle]");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(toggle).toHaveAccessibleName("Play video");
    await expect(hero(page)).not.toHaveAttribute("data-ready", /.*/);
    await expect(page.locator(".ctr-hero__poster")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("a video that fails to load falls back to the static hero", async ({
    page,
  }) => {
    await page.route(/\.mp4(\?|$)/, (route) => route.abort());
    await page.goto("/");
    await expect(hero(page)).toHaveAttribute("data-mode", "static");
    await expect(hero(page)).not.toHaveAttribute("data-ready", /.*/);
    await expect(page.locator(".ctr-hero__poster")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('[data-act="ridge"]')).toBeHidden();
    await expect(page.locator("[data-hero-toggle]")).toBeHidden();
  });

  test("a rail click jumps the loop to that chapter", async ({ page }) => {
    await page.goto("/");
    await untilPlaying(page);
    await page.locator("[data-hero-toggle]").click(); // hold still for the assertions
    await page.locator('a[data-chapter="ride"]').click();
    await expect(page).toHaveURL(/#ride$/);
    await expect(page.locator('[data-act="ride"]')).toHaveCSS("opacity", "1");
    await expect(page.locator('a[data-chapter="ride"]')).toHaveAttribute(
      "aria-current",
      "true",
    );
    // ride chapter is p=0.72 of the 13 s loop
    await expect.poll(() => currentTime(page)).toBeGreaterThan(8.8);
    expect(await currentTime(page)).toBeLessThan(10);
  });

  test("#ridge deep link opens on the ridge act and its footage", async ({
    page,
  }) => {
    await page.goto("/#ridge");
    await expect(page.locator('[data-act="ridge"]')).toHaveCSS("opacity", "1");
    await untilPlaying(page);
    // ridge chapter is p=0.36 of the 13 s loop (~4.7 s), never frame 0
    const t = await currentTime(page);
    expect(t).toBeGreaterThan(4.3);
    expect(t).toBeLessThan(8);
  });

  test("only the act on show is clickable and focusable", async ({ page }) => {
    await page.goto("/");
    await untilPlaying(page);
    await page.locator("[data-hero-toggle]").click();
    await expect(
      page.locator('[data-act="ride"] [data-hero-cta="plan"]'),
    ).toHaveAttribute("tabindex", "-1");
    await page.locator('a[data-chapter="ridge"]').click();
    await expect(page.locator('[data-act="ridge"]')).toHaveCSS("opacity", "1");
    await expect(
      page.locator('[data-act="intro"] [data-hero-cta="book"]'),
    ).toHaveAttribute("tabindex", "-1");
    await expect
      .poll(() =>
        page.evaluate(() => {
          const r = document
            .querySelector('[data-act="ridge"]')!
            .getBoundingClientRect();
          const hit = document.elementFromPoint(
            r.left + r.width / 2,
            r.top + r.height / 2,
          );
          return hit?.closest("[data-act]")?.getAttribute("data-act") ?? null;
        }),
      )
      .toBe("ridge");
  });

  test("pauses while scrolled out of view and resumes on return", async ({
    page,
  }) => {
    await page.goto("/");
    await untilPlaying(page);
    await page.locator("#groups").scrollIntoViewIfNeeded();
    await expect.poll(() => playing(page)).toBe(false);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(() => playing(page)).toBe(true);
  });

  test("skip link moves to the trails section", async ({ page }) => {
    await page.goto("/");
    await page.locator("[data-hero-skip]").focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#trails")).toBeInViewport();
  });

  test("Arabic: rail sits on the right (inline-start in RTL)", async ({
    page,
  }) => {
    await page.goto("/ar/");
    await expect(hero(page)).toHaveAttribute("data-mode", "play");
    const box = await page.locator(".ctr-hero__rail").boundingBox();
    const vw = page.viewportSize()!.width;
    expect(box!.x).toBeGreaterThan(vw / 2);
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(
      "Explore Lebanon on Horseback",
    );
    await expect(page.locator("[data-hero-toggle]")).toHaveAccessibleName(
      "إيقاف الفيديو مؤقتاً",
    );
  });

  for (const [label, viewport, path, contact] of [
    ["desktop", { width: 1440, height: 900 }, "/", "/contact/"],
    ["phone", { width: 375, height: 812 }, "/", "/contact/"],
    ["phone Arabic", { width: 375, height: 812 }, "/ar/", "/ar/contact/"],
  ] as const) {
    test(`Book CTA is really clickable (${label})`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(path);
      await expect(hero(page)).toHaveAttribute("data-mode", "play");
      await page.locator('[data-hero] [data-hero-cta="book"]').click();
      await expect(page).toHaveURL(new RegExp(`${contact}$`));
    });
  }

  test("dust motes drift over the hero without errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto("/");
    await untilPlaying(page);
    await expect(hero(page)).toHaveAttribute("data-fx", "dust");
    // The canvas must be sized to the stage, not left at the 1x1 it has while display:none.
    expect(
      await page.evaluate(
        () =>
          document.querySelector<HTMLCanvasElement>("[data-hero-fx]")!.width,
      ),
    ).toBeGreaterThan(300);
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const c =
              document.querySelector<HTMLCanvasElement>("[data-hero-fx]")!;
            const data = c
              .getContext("2d")!
              .getImageData(0, 0, c.width, c.height).data;
            let n = 0;
            for (let i = 3; i < data.length; i += 4) if (data[i] !== 0) n++;
            return n;
          }),
        { timeout: 8000, intervals: [250] },
      )
      .toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test("the panel's blurred backdrop mirrors real frames once playing", async ({
    page,
  }) => {
    test.skip(heroMedia.layout !== "panel", "only the panel layout draws a backdrop");
    await page.goto("/");
    await untilPlaying(page);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const c = document.querySelector<HTMLCanvasElement>(
            "[data-hero-backdrop]",
          )!;
          const ctx = c.getContext("2d")!;
          let bright = 0;
          for (let i = 1; i <= 6; i++) {
            for (let j = 1; j <= 6; j++) {
              const d = ctx.getImageData(
                Math.floor((c.width * i) / 7),
                Math.floor((c.height * j) / 7),
                1,
                1,
              ).data;
              const lum =
                0.2126 * (d[0] ?? 0) +
                0.7152 * (d[1] ?? 0) +
                0.0722 * (d[2] ?? 0);
              if ((d[3] ?? 0) > 0 && lum > 20) bright++;
            }
          }
          return bright;
        }),
      )
      .toBeGreaterThan(0);
  });

  test.describe("analytics", () => {
    type Call = unknown[];
    const stubGtag = (page: Page) =>
      page.addInitScript(() => {
        const w = window as unknown as {
          __calls: unknown[][];
          gtag: (...a: unknown[]) => void;
        };
        w.__calls = [];
        w.gtag = (...a: unknown[]) => {
          w.__calls.push(a);
        };
      });
    const calls = (page: Page) =>
      page.evaluate(() => (window as unknown as { __calls: Call[] }).__calls);
    const named = (all: Call[], name: string) =>
      all.filter((c) => c[0] === "event" && c[1] === name);

    test("chapter clicks and the pause control are tracked; playback alone is not", async ({
      page,
    }) => {
      await stubGtag(page);
      await page.goto("/");
      await untilPlaying(page);
      await page.waitForTimeout(700);
      expect(named(await calls(page), "hero_chapter_click")).toEqual([]);
      await page.locator('a[data-chapter="ridge"]').click();
      await page.locator("[data-hero-toggle]").click();
      await expect
        .poll(async () => [
          ...named(await calls(page), "hero_chapter_click"),
          ...named(await calls(page), "hero_video_toggle"),
        ])
        .toEqual([
          ["event", "hero_chapter_click", { chapter: "ridge" }],
          ["event", "hero_video_toggle", { state: "paused" }],
        ]);
    });

    test("hero CTA clicks are tracked by name", async ({ page }) => {
      await stubGtag(page);
      await page.goto("/");
      await expect(hero(page)).toHaveAttribute("data-mode", "play");
      // "Explore" stays on the page (#trails), so the recorded call can be read back.
      await page.locator('[data-hero] [data-hero-cta="explore"]').click();
      await expect
        .poll(async () => named(await calls(page), "hero_cta_click"))
        .toEqual([["event", "hero_cta_click", { cta: "explore" }]]);
    });

    test("a throwing analytics hook never breaks the hero", async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.addInitScript(() => {
        (window as unknown as { gtag: () => void }).gtag = () => {
          throw "analytics exploded"; // a non-Error throw
        };
      });
      await page.goto("/");
      await untilPlaying(page);
      await page.locator('a[data-chapter="ride"]').click();
      await expect(page.locator('[data-act="ride"]')).toHaveCSS("opacity", "1");
      await page.locator("[data-hero-toggle]").click();
      await expect(page.locator("[data-hero-toggle]")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(hero(page)).toHaveAttribute("data-mode", "play");
      expect(errors).toEqual([]);
    });
  });

  test.describe("static hero fills the fold", () => {
    test.use({ reducedMotion: "reduce" });
    for (const vp of [
      { width: 375, height: 812 },
      { width: 1440, height: 900 },
    ]) {
      test(`static hero bottom sits at the viewport bottom (${vp.width}x${vp.height})`, async ({
        page,
      }) => {
        await page.setViewportSize(vp);
        await page.goto("/");
        await expect(hero(page)).toHaveAttribute("data-mode", "static");
        await page.waitForLoadState("networkidle");
        const bottom = await page.evaluate(
          () =>
            document.querySelector("[data-hero-stage]")!.getBoundingClientRect()
              .bottom,
        );
        // +8: at 375px the copy itself is ~5px taller than the min-height, so content wins.
        expect(bottom).toBeLessThanOrEqual(vp.height + 8);
        expect(bottom).toBeGreaterThanOrEqual(vp.height - 8);
      });
    }
  });

  test("French: autoplay hero, LTR, FR headline, rail on the left", async ({
    page,
  }) => {
    const fr = JSON.parse(
      readFileSync(
        fileURLToPath(new URL("../src/i18n/locales/fr.json", import.meta.url)),
        "utf8",
      ),
    ) as Record<string, string>;
    await page.goto("/fr/");
    await expect(hero(page)).toHaveAttribute("data-mode", "play");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      fr["brand.hero"]!,
    );
    await expect(page.locator("[data-hero-toggle]")).toHaveAccessibleName(
      fr["hero.pause"]!,
    );
    const box = await page.locator(".ctr-hero__rail").boundingBox();
    const vw = page.viewportSize()!.width;
    expect(box!.x).toBeLessThan(vw / 2);
  });
});

test.describe("Mobile layout", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

  // Regression: an unpinned sr-only skip link and an unshrinkable form grid both widened the
  // page in RTL / at 320px, producing sideways scroll.
  for (const route of [
    "/",
    "/ar/",
    "/contact/",
    "/ar/contact/",
    "/fr/contact/",
  ]) {
    test(`no horizontal overflow at 320px (${route})`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 740 });
      await page.goto(route);
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBe(clientWidth);
    });
  }

  test("menu drawer opens, lists the nav, and closes on Escape", async ({
    page,
  }) => {
    await page.goto("/trails/");
    const toggle = page.getByRole("button", { name: "Menu", exact: true });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    const drawer = page.getByRole("dialog", { name: "Menu" });
    await expect(drawer).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(drawer.getByRole("link", { name: "Gallery" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  test("Arabic drawer slides in from the left edge (inline-end in RTL)", async ({
    page,
  }) => {
    await page.goto("/ar/trails/");
    await page.getByRole("button", { name: "القائمة" }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    await expect.poll(async () => (await drawer.boundingBox())!.x).toBe(0);
  });

  test("drawer nav targets are at least 44px tall", async ({ page }) => {
    await page.goto("/trails/");
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    for (const link of await page.getByRole("dialog").getByRole("link").all()) {
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("sticky Book/WhatsApp bar shows on content pages and yields to the booking form", async ({
    page,
  }) => {
    await page.goto("/trails/");
    const bar = page.locator("#sticky-cta");
    await expect(bar).toBeVisible();
    await expect(bar).not.toHaveAttribute("data-hidden", "true");
    await page.goto("/contact/");
    await expect(bar).toHaveAttribute("data-hidden", "true");
  });

  test("shows one compact horse placeholder on phones, not three", async ({
    page,
  }) => {
    await page.goto("/horses/");
    const placeholders = page.getByText("Coming soon", { exact: false });
    await expect(placeholders).toHaveCount(3);
    const visible = await placeholders.evaluateAll(
      (els) =>
        els.filter((el) => (el as HTMLElement).offsetParent !== null).length,
    );
    expect(visible).toBe(1);
  });

  test("form controls are 48px tall and paired fields sit side by side", async ({
    page,
  }) => {
    await page.goto("/contact/");
    const date = await page.locator('input[name="date"]').boundingBox();
    const riders = await page.locator('input[name="riders"]').boundingBox();
    expect(date!.height).toBeGreaterThanOrEqual(48);
    expect(Math.abs(date!.y - riders!.y)).toBeLessThan(2);
  });
});

test.describe("Mobile UX", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  // The bar deliberately yields to the hero (which has its own Book CTA) and to the booking form,
  // so it is asserted on content pages rather than on "/" or "/contact/".
  for (const path of ["/trails/", "/ar/trails/", "/fr/trails/"]) {
    test(`sticky WhatsApp/Call bar and 44px targets (${path})`, async ({
      page,
    }) => {
      await page.goto(path);
      const bar = page.locator("[data-sticky-contact]");
      await expect(bar).toBeVisible();
      await expect(bar.locator('a[href^="https://wa.me/"]')).toBeVisible();
      await expect(bar.locator('a[href^="tel:"]')).toBeVisible();
      const heights = await bar
        .locator("a")
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
      for (const h of heights) expect(h).toBeGreaterThanOrEqual(44);
    });
  }

  test("language switcher targets in the drawer are 44px", async ({ page }) => {
    await page.goto("/trails/");
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const links = page
      .getByRole("dialog")
      .getByRole("group", { name: "Language" })
      .getByRole("link");
    await expect(links).toHaveCount(3);
    for (const link of await links.all()) {
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("booking form has mobile input hints", async ({ page }) => {
    await page.goto("/contact/");
    await expect(page.locator('input[name="phone"]')).toHaveAttribute(
      "inputmode",
      "tel",
    );
    await expect(page.locator('input[name="phone"]')).toHaveAttribute(
      "autocomplete",
      "tel",
    );
    await expect(page.locator('input[name="email"]')).toHaveAttribute(
      "autocomplete",
      "email",
    );
  });

  test("bar is hidden on desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/trails/");
    await expect(page.locator("[data-sticky-contact]")).toBeHidden();
  });
});

test.describe("Design foundation", () => {
  test("no blocking welcome screen on first visit", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-loader]")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("brand fonts are self-hosted and load (Latin)", async ({ page }) => {
    await page.goto("/trails/");
    await page.evaluate(() => document.fonts.ready);
    const loaded = await page.evaluate(() =>
      [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family),
    );
    expect(loaded.join("|")).toMatch(/Fraunces/);
    expect(loaded.join("|")).toMatch(/Inter/);
    const h1Font = await page
      .getByRole("heading", { level: 1 })
      .evaluate((el) => getComputedStyle(el).fontFamily);
    expect(h1Font).toMatch(/Fraunces/);
  });

  test("Arabic pages use El Messiri headings and IBM Plex Sans Arabic body", async ({ page }) => {
    await page.goto("/ar/trails/");
    await page.evaluate(() => document.fonts.ready);
    const h1Font = await page
      .getByRole("heading", { level: 1 })
      .evaluate((el) => getComputedStyle(el).fontFamily);
    expect(h1Font).toMatch(/El Messiri/);
    const bodyFont = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(bodyFont).toMatch(/IBM Plex Sans Arabic/);
    const loaded = await page.evaluate(() =>
      [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family),
    );
    expect(loaded.join("|")).toMatch(/El Messiri/);
  });

  test("Horses is in the primary nav", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(
      page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Horses" }),
    ).toHaveAttribute("href", /\/horses\/$/);
  });

  test("contact email is a mailto link", async ({ page }) => {
    await page.goto("/contact/");
    await expect(
      page.locator('main a[href="mailto:info@cedarstrailriding.com"]'),
    ).toBeVisible();
  });
});

test.describe("Ambient clips", () => {
  test("are decorative, fetch nothing until near, then play while visible", async ({
    page,
  }) => {
    await page.goto("/");
    const clips = page.locator("[data-ambient-video]");
    // Treks + groups panels, plus the About and horses bands' standalone blurred backdrops.
    await expect(clips).toHaveCount(4);
    for (const clip of await clips.all())
      await expect(clip.locator("..")).toHaveAttribute("aria-hidden", "true");
    // The About band sits just under the one-screen hero, inside the load margin; the treks,
    // groups and horses clips are far below it and must not be fetched yet.
    for (const id of ["#treks", "#groups", "#horses"]) {
      const clip = page.locator(`${id} [data-ambient-video]`);
      await expect(clip).toHaveAttribute("preload", "none");
      await expect(clip).not.toHaveAttribute("src", /.*/);
    }
    const group = page.locator("#groups [data-ambient-video]");
    await group.scrollIntoViewIfNeeded();
    // The sections above are `content-visibility: auto`: they take their real height only once
    // rendered, so the first jump can land short. A second one lands on the settled layout.
    await page.waitForTimeout(300);
    await group.scrollIntoViewIfNeeded();
    await expect(group).toHaveAttribute("src", /ambient-group\.mp4$/);
    await expect
      .poll(() => group.evaluate((v: HTMLVideoElement) => !v.paused))
      .toBe(true);
    await expect(group).toHaveAttribute("data-playing", "true");
    await expect(group).toHaveCSS("opacity", "1");
  });

  test("About band plays the gallop clip as its blurred backdrop", async ({
    page,
  }) => {
    await page.goto("/");
    const clip = page.locator("#about .ambient-backdrop [data-ambient-video]");
    await clip.scrollIntoViewIfNeeded();
    await expect(clip).toHaveAttribute("src", /ambient-gallop-soft\.mp4$/);
    await expect(clip).toHaveAttribute("data-playing", "true");
    await expect(clip).toHaveCSS("opacity", "1");
  });

  test("Horses band plays the group clip as its blurred backdrop", async ({
    page,
  }) => {
    await page.goto("/");
    const clip = page.locator("#horses .ambient-backdrop [data-ambient-video]");
    await clip.scrollIntoViewIfNeeded();
    await expect(clip).toHaveAttribute("src", /ambient-group-soft\.mp4$/);
    await expect(clip).toHaveAttribute("data-playing", "true");
    await expect(clip).toHaveCSS("opacity", "1");
  });

  for (const route of ["/", "/treks/"]) {
    test(`treks backdrop mirrors the panel clip on ${route}`, async ({
      page,
    }) => {
      await page.goto(route);
      const backdrop = page.locator(
        "[data-ambient-scope] [data-ambient-backdrop]",
      );
      await expect(backdrop).toHaveCount(1);
      await backdrop.scrollIntoViewIfNeeded();
      // Mirrored, not a second copy of the clip.
      await expect(page.locator("[data-ambient-scope] video")).toHaveCount(1);
      await expect(backdrop).toHaveAttribute("data-drawn", "true");
      await expect(backdrop).toHaveCSS("opacity", "1");
    });
  }

  for (const route of ["/treks/", "/groups/"]) {
    test(`render on ${route}`, async ({ page }) => {
      await page.goto(route);
      await expect(page.locator("[data-ambient-video]")).toHaveCount(1);
    });
  }

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("keep the poster and never load the clip", async ({ page }) => {
      await page.goto("/");
      const group = page.locator("#groups [data-ambient-video]");
      await group.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      await expect(group).not.toHaveAttribute("src", /.*/);
      await expect(
        page.locator("#groups [data-ambient-poster]"),
      ).toHaveAttribute("src", /ambient-group\.webp$/);
      await expect(page.locator("#groups [data-ambient-poster]")).toBeVisible();
    });

    test("backdrops keep the blurred poster and never draw or load", async ({
      page,
    }) => {
      await page.goto("/");
      for (const id of ["#about", "#treks"]) {
        await page.locator(id).scrollIntoViewIfNeeded();
        await expect(page.locator(`${id} .ambient-backdrop img`)).toBeVisible();
      }
      await page.waitForTimeout(500);
      await expect(
        page.locator("#about .ambient-backdrop video"),
      ).not.toHaveAttribute("src", /.*/);
      await expect(
        page.locator("#treks [data-ambient-backdrop]"),
      ).not.toHaveAttribute("data-drawn", /.*/);
    });
  });
});

test.describe("Hero full-bleed layout (v3 landscape footage, v2 on phones)", () => {
  test.skip(heroMedia.layout !== "bleed", "the live hero uses another layout");
  const heroVideo = (page: Page) => page.locator("[data-hero-video]");
  const mediaRequests = (page: Page): string[] => {
    const media: string[] = [];
    page.on("request", (r) => {
      if (/\.mp4(\?|$)/.test(r.url())) media.push(r.url());
    });
    return media;
  };
  const untilPlaying = async (page: Page) => {
    await expect(page.locator("[data-hero]")).toHaveAttribute("data-ready", "true");
  };

  test("desktop: the landscape loop fills the stage edge to edge", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const media = mediaRequests(page);
    await page.goto("/");
    await expect(page.locator("[data-hero]")).toHaveAttribute("data-layout", "bleed");
    await untilPlaying(page);
    const box = (await page.locator(".ctr-hero__plate").boundingBox())!;
    expect(box.x).toBeLessThanOrEqual(0.5);
    expect(box.width).toBeGreaterThanOrEqual(1439);
    const v = await heroVideo(page).evaluate((el: HTMLVideoElement) => el.videoWidth / el.videoHeight);
    expect(v).toBeCloseTo(16 / 9, 1);
    expect(media.some((u) => u.includes(`${heroMedia.dir}/play-hd.mp4`))).toBe(true);
  });

  test("phone portrait: the vertical loop and poster, not the landscape ones", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const media = mediaRequests(page);
    await page.goto("/");
    await untilPlaying(page);
    const v = await heroVideo(page).evaluate((el: HTMLVideoElement) => el.videoHeight / el.videoWidth);
    expect(v).toBeCloseTo(16 / 9, 1);
    expect(media.some((u) => u.includes(heroMedia.video.mobile))).toBe(true);
    expect(media.some((u) => u.includes(`${heroMedia.dir}/play-hd.mp4`))).toBe(false);
    const poster = await page.locator(".ctr-hero__poster").evaluate((img: HTMLImageElement) => img.currentSrc);
    expect(poster).toContain(heroMedia.poster.mobile);
  });

  test("the clip is requested only after the poster has loaded (LCP)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const order: string[] = [];
    page.on("requestfinished", (r) => {
      const u = r.url();
      if (u.includes("poster-hd.webp")) order.push("poster");
    });
    page.on("request", (r) => {
      if (r.url().includes("play-hd.mp4")) order.push("clip");
    });
    await page.goto("/");
    await untilPlaying(page);
    expect(order.indexOf("poster")).toBeGreaterThanOrEqual(0);
    expect(order.indexOf("poster")).toBeLessThan(order.indexOf("clip"));
  });
});

test.describe("Hero panel layout (v2 vertical footage)", () => {
  test.skip(heroMedia.layout !== "panel", "the live hero uses another layout");
  const plateBox = async (page: Page, path: string) => {
    await page.goto(path);
    await expect(page.locator("[data-hero]")).toHaveAttribute(
      "data-layout",
      "panel",
    );
    return (await page.locator(".ctr-hero__plate").boundingBox())!;
  };

  test("desktop: a portrait panel on the inline-end side, clear of the copy", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const box = await plateBox(page, "/");
    // 3:4 window on the 9:16 footage
    expect(box.height / box.width).toBeCloseTo(4 / 3, 1);
    expect(box.width).toBeGreaterThan(500);
    expect(box.x).toBeGreaterThan(720);
    const h1 = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
    expect(h1.x + h1.width).toBeLessThan(box.x);
  });

  test("Arabic desktop: the panel mirrors to the left", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const box = await plateBox(page, "/ar/");
    expect(box.x + box.width).toBeLessThan(720);
  });

  test("phone portrait: the footage fills the stage", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const box = await plateBox(page, "/");
    expect(box.width).toBeGreaterThanOrEqual(374);
  });

  // Phase 10: pointer tilt on the portrait panel (the panel layout only; this whole describe is
  // skipped while another hero variant is live).
  test.describe("panel tilt", () => {
    test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

    test("hero panel tilts toward the pointer", async ({ page }) => {
      await page.goto("/");
      const plate = page.locator(".ctr-hero__plate");
      await expect(plate).toHaveAttribute("data-tilt", "plain");
      const box = (await plate.boundingBox())!;
      await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
      const before = await plate.evaluate((el) => getComputedStyle(el).transform);
      await page.mouse.move(box.x + box.width * 0.97, box.y + box.height * 0.5, { steps: 4 });
      // perspective() alone is already a non-identity matrix: assert a real Y rotation.
      await expect
        .poll(() =>
          plate.evaluate((el) => {
            const t = getComputedStyle(el).transform;
            return t === "none" ? 0 : Math.abs(new DOMMatrix(t).m13);
          }),
        )
        .toBeGreaterThan(1e-4);
      expect(await plate.evaluate((el) => getComputedStyle(el).transform)).not.toBe(before);
      // Over playing video: no filter, blend or highlight gradient on the plate or its layers.
      const fx = await plate.evaluate((el) =>
        [el, ...el.querySelectorAll<HTMLElement>("picture, img, video")].map((l) => {
          const cs = getComputedStyle(l);
          return [cs.filter, cs.backdropFilter, cs.mixBlendMode];
        }),
      );
      for (const [filter, backdrop, blend] of fx) {
        expect(filter).toBe("none");
        expect(backdrop).toBe("none");
        expect(blend).toBe("normal");
      }
      expect(await plate.evaluate((el) => getComputedStyle(el, "::after").content)).toBe("none");
    });
  });
});

// Phase 10 hero additions that apply to every layout: scroll cue and the eased exit.
test.describe("Hero motion additions", () => {
  test.describe("with motion", () => {
    test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

    test("hero shows a decorative scroll cue", async ({ page }) => {
      await page.goto("/");
      const cue = page.locator("[data-hero-cue]");
      await expect(cue).toBeVisible();
      await expect(cue).toHaveAttribute("aria-hidden", "true");
      // WCAG 2.2.2: the travelling dot stops after 3 x 1.6 s.
      const dot = await cue.evaluate((el) => {
        const cs = getComputedStyle(el, "::after");
        return { count: cs.animationIterationCount, duration: cs.animationDuration };
      });
      expect(dot).toEqual({ count: "3", duration: "1.6s" });
    });

    test("hero content eases out as it scrolls away", async ({ page }) => {
      await page.goto("/");
      const acts = page.locator(".ctr-hero__acts");
      await expect(acts).toHaveCSS("opacity", "1");
      const heroH = await page.locator("[data-hero]").evaluate((el) => el.getBoundingClientRect().height);
      await page.evaluate((y) => window.scrollTo(0, y), Math.round(heroH * 0.6));
      await expect
        .poll(() => acts.evaluate((el) => Number(getComputedStyle(el).opacity)))
        .toBeLessThan(0.9);
    });
  });

  test.describe("reduced motion", () => {
    test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });

    test("nothing new moves and the cue is hidden", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator(".ctr-hero__acts")).toHaveCSS("animation-name", "none");
      await expect(page.locator("[data-hero-cue]")).toBeHidden();
      await expect(page.locator(".ctr-hero__plate")).toHaveCSS("transform", "none");
    });
  });
});

test.describe("Site credit", () => {
  test("agency credit is collapsed by default and reveals contact on click", async ({ page }) => {
    await page.goto("/");
    const credit = page.locator("footer details").filter({ hasText: "KiTS" });
    const whatsapp = credit.getByRole("link", { name: /WhatsApp/ });
    await expect(credit).not.toHaveAttribute("open", "");
    await expect(whatsapp).toBeHidden();

    await credit.locator("summary").click();
    await expect(whatsapp).toBeVisible();
    await expect(whatsapp).toHaveAttribute("href", "https://wa.me/96181290662");
    await expect(credit.getByRole("link", { name: "kits.tech.co@gmail.com" })).toHaveAttribute(
      "href",
      "mailto:kits.tech.co@gmail.com",
    );
    await expect(credit.getByRole("link", { name: "Instagram" })).toHaveAttribute(
      "href",
      "https://www.instagram.com/kits_solutions/",
    );
    await expect(credit.getByRole("link", { name: "Facebook" })).toHaveAttribute(
      "href",
      "https://www.facebook.com/profile.php?id=61585989414621",
    );
  });

  test("credit is translated on /ar/", async ({ page }) => {
    await page.goto("/ar/");
    await expect(page.locator("footer summary").filter({ hasText: "KiTS" })).toContainText("تصميم وتطوير وصيانة");
  });
});

test.describe("Page bands and cards", () => {
  const innerPages = ["/trails/", "/treks/", "/groups/", "/horses/", "/about/", "/gallery/", "/faq/", "/contact/", "/privacy/"];

  for (const route of innerPages) {
    test(`${route} opens with a page band: breadcrumb + h1`, async ({ page }) => {
      await page.goto(route);
      const band = page.locator("[data-page-band]");
      await expect(band).toHaveCount(1);
      await expect(band.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(band.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Home" })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    });
  }

  test("band clip stays off phones (panel hidden, no video fetched)", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const videos: string[] = [];
    page.on("request", (r) => r.url().endsWith(".mp4") && videos.push(r.url()));
    await page.goto("/about/");
    await page.waitForTimeout(800);
    expect(videos).toEqual([]);
  });

  test("trail cards: one per trail, each with a prefilled WhatsApp ask link", async ({ page }) => {
    await page.goto("/trails/");
    const cards = page.locator("[data-trail-card]");
    await expect(cards).toHaveCount(12);
    const href = await cards.filter({ hasText: "Wild Pines" }).first().getByRole("link", { name: "Ask about this trail" }).getAttribute("href");
    expect(href).toMatch(/^https:\/\/wa\.me\/96170211041\?text=/);
    expect(decodeURIComponent(href!.split("text=")[1])).toContain("Wild Pines");
  });

  test("no client- or developer-facing copy leaks onto pages", async ({ page }) => {
    for (const route of ["/treks/", "/gallery/", "/ar/gallery/", "/fr/treks/"]) {
      await page.goto(route);
      const text = await page.locator("main").innerText();
      expect(text, route).not.toMatch(/from the client|with the client|du client|avec le client|PUBLIC_WEB3FORMS/i);
    }
  });

  test("gallery alt text is localized on /ar/", async ({ page }) => {
    await page.goto("/ar/gallery/");
    const alts = await page.locator("[data-gallery-image]").evaluateAll((imgs) => imgs.map((i) => i.getAttribute("alt") ?? ""));
    expect(alts.length).toBeGreaterThan(5);
    for (const alt of alts) expect(alt).toMatch(/[؀-ۿ]/);
  });

  test("about values are localized on /fr/", async ({ page }) => {
    await page.goto("/fr/about/");
    await expect(page.getByRole("listitem").filter({ hasText: "Écotourisme" })).toBeVisible();
    await expect(page.getByText("eco-tourism", { exact: true })).toHaveCount(0);
  });
});

test.describe("Motion system", () => {
  const centerAll = (page: Page) =>
    page.evaluate(async () => {
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const stuck: string[] = [];
      // Phase 10 adds per-word reveals (.wr) and staggered children, each on its own view timeline.
      for (const el of document.querySelectorAll<HTMLElement>("[data-reveal], .wr, [data-stagger] > *")) {
        // A display:none element (e.g. a phone-hidden horse slot) has no box to reveal.
        if ((el as HTMLElement).offsetParent === null && getComputedStyle(el).position !== "fixed") continue;
        el.scrollIntoView({ block: "center", behavior: "instant" });
        await wait(150);
        if (parseFloat(getComputedStyle(el).opacity) < 0.99) stuck.push(`${el.tagName}.${String(el.className).slice(0, 20)}: ${el.textContent?.trim().slice(0, 30)}`);
      }
      return stuck;
    });

  for (const route of ["/", "/about/", "/gallery/", "/ar/"]) {
    test(`every revealed element ends fully visible (${route})`, async ({ page }) => {
      await page.goto(route);
      expect(await centerAll(page)).toEqual([]);
    });
  }

  test("reveals start hidden below the fold and run on scroll", async ({ page }) => {
    await page.goto("/");
    const opacityAt = (offset: number) =>
      page.evaluate((off) => {
        const h2 = document.querySelector<HTMLElement>("#trails h2")!;
        window.scrollTo({ top: h2.getBoundingClientRect().top + window.scrollY - off, behavior: "instant" });
        return new Promise<number>((r) => setTimeout(() => r(parseFloat(getComputedStyle(h2).opacity)), 120));
      }, offset);
    const vh = page.viewportSize()!.height;
    expect(await opacityAt(vh - 3)).toBeLessThan(0.3);
    expect(await opacityAt(vh / 3)).toBe(1);
  });

  test("trail ribbon drifts with scroll and never widens the page", async ({ page }) => {
    await page.goto("/");
    const lefts = await page.evaluate(async () => {
      const track = document.querySelector<HTMLElement>("[data-marquee-track]")!;
      const out: number[] = [];
      for (const off of [800, 200]) {
        window.scrollTo({ top: track.getBoundingClientRect().top + window.scrollY - off, behavior: "instant" });
        await new Promise((r) => setTimeout(r, 120));
        out.push(track.getBoundingClientRect().left);
      }
      return out;
    });
    expect(lefts[1]).toBeLessThan(lefts[0] - 50);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBe(0);
  });

  // A view() timeline resolves against the nearest scroll container: a section left at
  // `overflow-hidden` freezes everything animated inside it at a static mid-state.
  for (const route of ["/", "/ar/"]) {
    for (const [name, selector, prop] of [
      ["about quote word", "#about blockquote .wr", "opacity"],
      ["about stat", "#about [data-stagger] > li", "opacity"],
      ["trek scale segment", "#treks [data-trek-seg]", "scale"],
    ] as const) {
      test(`scroll-driven ${name} follows page scroll (${route})`, async ({ page }) => {
        await page.goto(route);
        // `content-visibility: auto` sections change size as they render, so settle the position
        // with a second pass before reading the animated value.
        // "entering" = just below the viewport (layout drifts a few px as sections render).
        const valueAt = (where: "entering" | "centre") =>
          page.evaluate(
            async ({ sel, where, prop }) => {
              const el = document.querySelector<HTMLElement>(sel)!;
              for (let pass = 0; pass < 3; pass++) {
                const want = where === "entering" ? innerHeight + 40 : innerHeight / 2;
                window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - want, behavior: "instant" });
                await new Promise((r) => setTimeout(r, 150));
              }
              const cs = getComputedStyle(el);
              return prop === "opacity" ? parseFloat(cs.opacity) : parseFloat(cs.scale.split(" ")[0]);
            },
            { sel: selector, where, prop },
          );
        expect(await valueAt("entering")).toBeLessThan(0.3);
        expect(await valueAt("centre")).toBeGreaterThan(0.99);
      });
    }
  }

  test("second ribbon row drifts the other way", async ({ page }) => {
    await page.goto("/");
    const lefts = await page.evaluate(async () => {
      const first = document.querySelector<HTMLElement>("[data-marquee-track]")!;
      const second = document.querySelector<HTMLElement>("[data-marquee-track-reverse]")!;
      const out: { first: number; second: number }[] = [];
      for (const off of [800, 200]) {
        window.scrollTo({ top: first.getBoundingClientRect().top + window.scrollY - off, behavior: "instant" });
        await new Promise((r) => setTimeout(r, 120));
        out.push({ first: first.getBoundingClientRect().left, second: second.getBoundingClientRect().left });
      }
      return out;
    });
    expect(lefts[1].first).toBeLessThan(lefts[0].first - 50);
    expect(lefts[1].second).toBeGreaterThan(lefts[0].second + 50);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBe(0);
  });

  test("second ribbon row repeats the three pathway titles", async ({ page }) => {
    await page.goto("/");
    const titles = await page.locator("[data-marquee-track-reverse] > span:not(.text-gold-deep)").allTextContents();
    expect([...new Set(titles.map((s) => s.trim()))]).toEqual(["Trail Rides", "Multi-day Treks", "Groups & Events"]);
  });

  test("trek scale marks 1, 3 and 8 days", async ({ page }) => {
    await page.goto("/");
    expect(await page.locator("#treks [data-trek-marker]").allTextContents()).toEqual(["1", "3", "8"]);
    expect(await page.locator("#treks [data-trek-seg]").count()).toBe(8);
    await expect(page.locator("#treks")).toContainText("1–3 days to the 8-day expedition");
  });

  test("treks text and clip move at different speeds, translate only", async ({ page }) => {
    await page.goto("/");
    const probe = await page.evaluate(async () => {
      const clip = document.querySelector<HTMLElement>("#treks [data-treks-clip]")!;
      const text = document.querySelector<HTMLElement>("#treks [data-treks-text]")!;
      const sec = document.querySelector<HTMLElement>("#treks")!;
      const ty = (el: HTMLElement) => el.getBoundingClientRect().top;
      const at = async (off: number) => {
        window.scrollTo({ top: sec.getBoundingClientRect().top + window.scrollY - off, behavior: "instant" });
        await new Promise((r) => setTimeout(r, 120));
        return { clip: ty(clip), text: ty(text), sec: ty(sec) };
      };
      const a = await at(innerHeight * 0.6);
      const b = await at(0);
      const cs = getComputedStyle(clip.firstElementChild!);
      return {
        clipShift: b.clip - b.sec - (a.clip - a.sec),
        textShift: b.text - b.sec - (a.text - a.sec),
        filter: cs.filter,
        blend: cs.mixBlendMode,
      };
    });
    expect(Math.sign(probe.clipShift)).not.toBe(Math.sign(probe.textShift));
    expect(Math.abs(probe.clipShift)).toBeGreaterThan(Math.abs(probe.textShift));
    expect(probe.filter).toBe("none");
    expect(probe.blend).toBe("normal");
  });

  test("groups bento: clip tile plus three experience tiles", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#groups video")).toHaveCount(1);
    await expect(page.locator('#groups [data-tilt]:not([data-tilt="plain"])')).toHaveCount(3);
    await expect(page.locator('#groups [data-tilt="plain"]')).toHaveCount(1);
  });

  test("no moving highlight over the groups clip", async ({ page }) => {
    await page.goto("/");
    const content = await page.evaluate(() => getComputedStyle(document.querySelector('#groups [data-tilt="plain"]')!, "::after").content);
    expect(["none", "normal"]).toContain(content);
  });

  for (const route of ["/", "/ar/"]) {
    test(`ribbon rows, treks and groups add no horizontal overflow at 375 (${route})`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(route);
      for (const sel of ["[data-marquee-track-reverse]", "#treks", "#groups"]) {
        await page.locator(sel).first().evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
        await page.waitForTimeout(150);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      }
    });
  }

  test("trail ribbon names exactly the trails carded above it", async ({ page }) => {
    await page.goto("/");
    const cards = await page.locator("#trails .card h3, #trails .card h2").allTextContents();
    const ribbon = await page.locator("[data-marquee-track] > span:not(.text-gold)").allTextContents();
    const unique = [...new Set(ribbon.map((s) => s.trim()))];
    expect(cards.length).toBeGreaterThan(0);
    expect(unique).toEqual(cards.map((s) => s.trim()));
  });

  test("home pathway card morphs into the destination band (view transition)", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() =>
      addEventListener("pageswap", (e) => {
        const img = document.querySelector<HTMLElement>("[data-pathway] img")!;
        const vt = (e as Event & { viewTransition?: unknown }).viewTransition;
        sessionStorage.setItem("vt-probe", JSON.stringify({ vt: !!vt, name: img.style.viewTransitionName }));
      }),
    );
    await page.locator("[data-pathway] a").first().click();
    await page.waitForURL(/\/trails\/$/);
    const probe = JSON.parse((await page.evaluate(() => sessionStorage.getItem("vt-probe"))) ?? "{}");
    expect(probe).toEqual({ vt: true, name: "pathway-trails" });
  });

  test("FAQ answers open one at a time", async ({ page }) => {
    await page.goto("/faq/");
    const items = page.locator("details.faq-item");
    await items.nth(0).locator("summary").click();
    await items.nth(1).locator("summary").click();
    await expect(items.nth(1)).toHaveAttribute("open", "");
    await expect(items.nth(0)).not.toHaveAttribute("open", "");
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("no scroll-driven animation and no page transitions", async ({ page }) => {
      await page.goto("/");
      const state = await page.evaluate(() => ({
        reveal: getComputedStyle(document.querySelector("[data-reveal]")!).animationName,
        ribbon: getComputedStyle(document.querySelector("[data-marquee-track]")!).animationName,
        headerVT: getComputedStyle(document.getElementById("site-header")!).viewTransitionName,
      }));
      expect(state).toEqual({ reveal: "none", ribbon: "none", headerVT: "none" });
    });
  });
});

test.describe("Privacy policy", () => {
  const locales = [
    { prefix: "", lang: "en", dir: "ltr", h1: "Privacy Policy", footer: "Privacy policy", updated: "Last updated: 9 December 2026" },
    { prefix: "/ar", lang: "ar", dir: "rtl", h1: "سياسة الخصوصية", footer: "سياسة الخصوصية", updated: "آخر تحديث: 9 كانون الأول 2026" },
    { prefix: "/fr", lang: "fr", dir: "ltr", h1: "Politique de confidentialité", footer: "Politique de confidentialité", updated: "Dernière mise à jour : 9 décembre 2026" },
  ] as const;

  for (const l of locales) {
    test(`${l.prefix}/privacy/ renders with h1, dated, and a footer link back`, async ({ page }) => {
      await page.goto(`${l.prefix}/privacy/`);
      await expect(page.locator("html")).toHaveAttribute("lang", l.lang);
      await expect(page.locator("html")).toHaveAttribute("dir", l.dir);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(l.h1);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.locator("main article")).toContainText(l.updated);
      // Ten sections, each with an h2.
      await expect(page.locator("main article h2")).toHaveCount(10);
      const footerLink = page.locator("footer").getByRole("link", { name: l.footer });
      await expect(footerLink).toHaveAttribute("href", `${l.prefix}/privacy/`);
      // Contact details come from siteSettings, not the strings.
      await expect(page.locator("main article a[href='mailto:info@cedarstrailriding.com']").first()).toBeVisible();
      await expect(page.locator("main article")).not.toContainText(/\{email\}|\{address\}|privacy\./);
    });
  }

  test("English policy states the facts the owner confirmed and claims nothing undocumented", async ({ page }) => {
    await page.goto("/privacy/");
    const text = await page.locator("main article").innerText();
    expect(text).toContain("Cedars Trail Riding");
    expect(text).toContain("Samqaniyeh, Beiteddine, Shouf District, Lebanon");
    expect(text).toContain("Law No. 81 of 2018");
    expect(text).toContain("GDPR");
    expect(text).toContain("as long as needed to handle your booking and our legal obligations");
    for (const vendor of ["Web3Forms", "Google", "Meta", "Cloudflare"]) expect(text).toContain(vendor);
    expect(text).not.toMatch(/certif|data protection officer|\bDPO\b|registered (under|with)|Tennessee/i);
  });

  test("breadcrumb data and the page band's hreflang alternates cover all locales", async ({ page }) => {
    await page.goto("/privacy/");
    const ld = await page.locator('script[type="application/ld+json"]').allInnerTexts();
    const crumbs = ld.map((j) => JSON.parse(j)).find((j) => j["@type"] === "BreadcrumbList");
    expect(crumbs.itemListElement.map((i: { name: string }) => i.name)).toEqual(["Home", "Privacy Policy"]);
    const alternates = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((els) => els.map((e) => e.getAttribute("hreflang")));
    expect(alternates.sort()).toEqual(["ar", "en", "fr", "x-default"]);
  });

  test("the policy is in the sitemap in every locale", async ({ request }) => {
    const xml = await (await request.get("/sitemap-0.xml")).text();
    for (const route of ["/privacy/", "/ar/privacy/", "/fr/privacy/"]) expect(xml).toContain(route);
  });

  test("every page links to the policy from the footer", async ({ page }) => {
    for (const [route, href] of [
      ["/", "/privacy/"],
      ["/trails/", "/privacy/"],
      ["/ar/faq/", "/ar/privacy/"],
      ["/fr/contact/", "/fr/privacy/"],
    ] as const) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await expect(page.locator(`footer a[href="${href}"]`), route).toHaveCount(1);
    }
  });

  test("the booking form links to the policy next to the submit button, per locale", async ({ page }) => {
    for (const [route, href, name] of [
      ["/contact/", "/privacy/", "privacy policy"],
      ["/ar/contact/", "/ar/privacy/", "سياسة الخصوصية"],
      ["/fr/contact/", "/fr/privacy/", "politique de confidentialité"],
    ] as const) {
      // domcontentloaded: the contact page's Google Maps iframe can stall the load event.
      await page.goto(route, { waitUntil: "domcontentloaded" });
      const link = page.locator("#booking-form").getByRole("link", { name });
      await expect(link, route).toHaveAttribute("href", href);
      // It sits in the note directly above the submit button.
      const [linkBox, buttonBox] = await Promise.all([link.boundingBox(), page.locator('#booking-form button[type="submit"]').boundingBox()]);
      expect(linkBox!.y).toBeLessThan(buttonBox!.y);
      expect(buttonBox!.y - linkBox!.y).toBeLessThan(120);
    }
  });
});

test.describe("Analytics off (no IDs set)", () => {
  test("no banner, no cookie-settings link, no gtag, and no Google or Meta requests", async ({ page }) => {
    const tracked: string[] = [];
    page.on("request", (r) => /googletagmanager|google-analytics|facebook\.(net|com)|doubleclick/.test(r.url()) && tracked.push(r.url()));
    for (const route of ["/", "/contact/", "/ar/", "/fr/privacy/"]) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(400);
      await expect(page.locator("#consent-banner"), route).toHaveCount(0);
      await expect(page.locator("[data-consent-open]"), route).toHaveCount(0);
      expect(await page.evaluate(() => ({ g: typeof (window as { gtag?: unknown }).gtag, f: typeof (window as { fbq?: unknown }).fbq, d: typeof (window as { dataLayer?: unknown }).dataLayer })), route).toEqual({ g: "undefined", f: "undefined", d: "undefined" });
    }
    expect(tracked).toEqual([]);
    const html = await (await page.request.get("/")).text();
    expect(html).not.toMatch(/googletagmanager|fbevents|ctr-consent-v1/);
  });
});

// These run against dist-consent/, a second build with dummy GA4 + Pixel IDs (`npm run build:consent`),
// via the "consent" Playwright project. Google and Meta hosts are aborted: tests never hit the network.
test.describe("Analytics consent @consent", () => {
  const TRACKERS = /googletagmanager\.com|google-analytics\.com|facebook\.(net|com)/;

  async function trackRequests(page: Page): Promise<string[]> {
    const seen: string[] = [];
    page.on("request", (r) => TRACKERS.test(r.url()) && seen.push(r.url()));
    await page.route(TRACKERS, (route) => route.abort());
    return seen;
  }
  const dataLayer = (page: Page) =>
    page.evaluate(() => ((window as { dataLayer?: IArguments[] }).dataLayer ?? []).map((entry) => Array.from(entry)));
  const banner = (page: Page) => page.locator("#consent-banner");
  const stored = (page: Page) => page.evaluate(() => localStorage.getItem("ctr-consent-v1"));
  const pixelRequests = (seen: string[]) => seen.filter((u) => u.includes("fbevents.js"));

  test("first visit: banner shows, Consent Mode queued as denied, nothing loads from Google or Meta", async ({ page }) => {
    const seen = await trackRequests(page);
    await page.goto("/");
    await expect(banner(page)).toBeVisible();
    await expect(banner(page)).toHaveAccessibleName("Cookies and analytics");
    expect(await stored(page)).toBeNull();

    const layer = await dataLayer(page);
    const kinds = layer.map((e) => (e[0] === "consent" ? `consent:${e[1]}` : e[0]));
    expect(kinds).toEqual(["consent:default", "js", "config"]);
    expect(layer[0]?.[2]).toEqual({ ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied" });

    // Basic Consent Mode: neither gtag.js nor the Pixel is requested before a choice.
    await page.waitForLoadState("load");
    expect(seen).toEqual([]);
    expect(await page.evaluate(() => typeof (window as { fbq?: unknown }).fbq)).toBe("undefined");
  });

  test("Accept and Decline are equal in size and style, and the privacy link works", async ({ page }) => {
    await trackRequests(page);
    await page.goto("/");
    const accept = banner(page).getByRole("button", { name: "Accept" });
    const decline = banner(page).getByRole("button", { name: "Decline" });
    const [a, d] = await Promise.all([accept.boundingBox(), decline.boundingBox()]);
    expect(Math.abs(a!.width - d!.width)).toBeLessThan(1);
    expect(Math.abs(a!.height - d!.height)).toBeLessThan(1);
    expect(a!.height).toBeGreaterThanOrEqual(44);
    const styles = await Promise.all(
      [accept, decline].map((b) => b.evaluate((el) => { const s = getComputedStyle(el); return [s.backgroundColor, s.color, s.borderTopColor, s.fontWeight, s.borderRadius].join("|"); })),
    );
    expect(styles[0]).toBe(styles[1]);
    await expect(banner(page).getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "/privacy/");
  });

  test("Accept: Consent Mode update to granted, Pixel loads with PageView, choice is stored and remembered", async ({ page }) => {
    const seen = await trackRequests(page);
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Accept" }).click();
    await expect(banner(page)).toBeHidden();
    await expect(page.getByRole("status").filter({ hasText: "analytics allowed" })).toHaveCount(1);
    expect(await stored(page)).toBe("granted");
    expect((await dataLayer(page)).at(-1)).toEqual(["consent", "update", { ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted", analytics_storage: "granted" }]);
    await expect.poll(() => pixelRequests(seen).length).toBe(1);
    expect(seen.filter((u) => u.includes("googletagmanager.com/gtag/js?id=G-TEST000000"))).toHaveLength(1);
    expect(await page.evaluate(() => (window as unknown as { fbq: { queue: unknown[][] } }).fbq.queue)).toEqual([["init", "1234567890123456"], ["track", "PageView"]]);

    // Returning visit: no banner, consent replayed straight after the defaults, before config; Pixel loads again.
    await page.reload();
    await expect(banner(page)).toBeHidden();
    const kinds = (await dataLayer(page)).map((e) => (e[0] === "consent" ? `consent:${e[1]}` : e[0]));
    expect(kinds).toEqual(["consent:default", "consent:update", "js", "config", "consent:update"]);
    await expect.poll(() => pixelRequests(seen).length).toBe(2);
  });

  test("Decline: nothing loads, choice is stored, banner stays away", async ({ page }) => {
    const seen = await trackRequests(page);
    await page.goto("/trails/");
    await banner(page).getByRole("button", { name: "Decline" }).click();
    await expect(banner(page)).toBeHidden();
    await expect(page.getByRole("status").filter({ hasText: "analytics declined" })).toHaveCount(1);
    expect(await stored(page)).toBe("denied");
    expect((await dataLayer(page)).at(-1)?.[2]).toMatchObject({ analytics_storage: "denied" });

    await page.goto("/faq/");
    await page.waitForTimeout(300);
    await expect(banner(page)).toBeHidden();
    expect(pixelRequests(seen)).toEqual([]);
    expect(await page.evaluate(() => typeof (window as { fbq?: unknown }).fbq)).toBe("undefined");
  });

  test("Cookie settings in the footer reopens the banner, and switching to Decline sticks", async ({ page }) => {
    await trackRequests(page);
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Accept" }).click();
    const open = page.locator("footer [data-consent-open]");
    await expect(open).toHaveText("Cookie settings");
    await open.click();
    await expect(banner(page)).toBeVisible();
    // Focus moves to the banner for keyboard / screen-reader users, and is handed back afterwards.
    await expect(page.locator("#consent-title")).toBeFocused();
    await banner(page).getByRole("button", { name: "Decline" }).click();
    await expect(banner(page)).toBeHidden();
    await expect(open).toBeFocused();
    expect(await stored(page)).toBe("denied");
    expect((await dataLayer(page)).at(-1)?.[2]).toMatchObject({ analytics_storage: "denied" });
  });

  test("the banner never traps focus: Tab leaves it, the page stays usable behind it", async ({ page }) => {
    await trackRequests(page);
    await page.goto("/about/");
    await expect(banner(page)).toBeVisible();
    // It comes straight after the skip link in DOM order, so the keyboard meets it first.
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(banner(page).getByRole("link", { name: "Privacy policy" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(banner(page).getByRole("button", { name: "Accept" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(banner(page).getByRole("button", { name: "Decline" })).toBeFocused();
    for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.closest("#consent-banner"))).toBeNull();
    await page.getByRole("link", { name: "Trails" }).first().click();
    await expect(page).toHaveURL(/\/trails\//);
  });

  test("Arabic: banner is RTL, localized, and fits the viewport", async ({ page }) => {
    await trackRequests(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/ar/");
    await expect(banner(page)).toBeVisible();
    await expect(banner(page)).toContainText("ملفات تعريف الارتباط والتحليلات");
    await expect(banner(page).getByRole("link", { name: "سياسة الخصوصية" })).toHaveAttribute("href", "/ar/privacy/");
    const box = (await banner(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    expect(await page.evaluate(() => getComputedStyle(document.getElementById("consent-banner")!).direction)).toBe("rtl");
  });

  test("phones: the banner sits above the sticky Book / WhatsApp / Call bar, never over it", async ({ page }) => {
    await trackRequests(page);
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/about/");
    await expect(banner(page)).toBeVisible();
    const bar = page.locator("#sticky-cta");
    await expect(bar).toBeVisible();
    const [b, s] = await Promise.all([banner(page).boundingBox(), bar.boundingBox()]);
    expect(b!.y + b!.height).toBeLessThanOrEqual(s!.y);
    expect(b!.y).toBeGreaterThanOrEqual(0);

    // On the booking form the bar slides away and the banner drops to the bottom edge.
    await page.goto("/contact/", { waitUntil: "domcontentloaded" });
    await page.locator("#booking-form").scrollIntoViewIfNeeded();
    await expect(bar).toHaveAttribute("data-hidden", "true");
    await expect.poll(async () => { const bb = await banner(page).boundingBox(); return Math.round(667 - (bb!.y + bb!.height)); }).toBeLessThanOrEqual(16);
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("the banner appears without animating", async ({ page }) => {
      await trackRequests(page);
      await page.goto("/");
      await expect(banner(page)).toBeVisible();
      expect(await banner(page).evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    });
  });

  test("the privacy page works in this build too, and the footer link is next to Cookie settings", async ({ page }) => {
    await trackRequests(page);
    await page.goto("/privacy/");
    await expect(page.locator("footer").getByRole("link", { name: "Privacy policy" })).toBeVisible();
    await expect(page.locator("footer [data-consent-open]")).toBeVisible();
  });
});

test.describe("Phase 6 QA: metadata, 404, i18n chrome, a11y", () => {
  const ROUTES = ["/", "/trails/", "/treks/", "/groups/", "/horses/", "/about/", "/gallery/", "/faq/", "/contact/", "/privacy/"];
  const LOCS = [
    { code: "en", prefix: "" },
    { code: "ar", prefix: "/ar" },
    { code: "fr", prefix: "/fr" },
  ] as const;
  const decode = (s: string) =>
    s.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  const headOf = async (request: import("@playwright/test").APIRequestContext, url: string) => {
    const html = await (await request.get(url)).text();
    const meta = (attr: string, name: string) =>
      [...html.matchAll(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`, "g"))].map((m) => decode(m[1]!));
    return {
      title: decode(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? ""),
      desc: meta("name", "description")[0] ?? "",
      meta,
    };
  };

  test("every page has its own title and description, translated, EN titles ≤ 60 chars", async ({ request }) => {
    const seenDesc = new Map<string, string>();
    for (const route of ROUTES) {
      const en = await headOf(request, route);
      for (const { code, prefix } of LOCS) {
        const url = `${prefix}${route}`;
        const { title, desc } = code === "en" ? en : await headOf(request, url);
        expect(title, url).not.toBe("");
        expect(desc.length, `${url} description length`).toBeGreaterThan(50);
        expect(seenDesc.get(desc), `${url} repeats the description of ${seenDesc.get(desc)}`).toBeUndefined();
        seenDesc.set(desc, url);
        if (code === "en") expect(title.length, `${url} title "${title}"`).toBeLessThanOrEqual(60);
        if (code === "ar") {
          expect(desc, url).toMatch(/[؀-ۿ]/);
          expect(title, url).toMatch(/[؀-ۿ]/);
        }
        if (code === "fr") {
          expect(desc, url).not.toBe(en.desc);
          expect(title, url).not.toBe(en.title);
        }
      }
    }
  });

  test("Open Graph: locale + alternates, site name, image size and alt", async ({ request }) => {
    for (const [url, locale, alternates] of [
      ["/", "en_US", ["ar_AR", "fr_FR"]],
      ["/ar/trails/", "ar_AR", ["en_US", "fr_FR"]],
      ["/fr/faq/", "fr_FR", ["en_US", "ar_AR"]],
    ] as const) {
      const { meta, title } = await headOf(request, url);
      expect(meta("property", "og:locale"), url).toEqual([locale]);
      expect(meta("property", "og:locale:alternate").sort(), url).toEqual([...alternates].sort());
      expect(meta("property", "og:site_name")[0], url).toBeTruthy();
      expect(meta("property", "og:title"), url).toEqual([title]);
      expect(meta("property", "og:image")[0], url).toMatch(/\/og-image\.jpg$/);
      expect(meta("property", "og:image:width"), url).toEqual(["1200"]);
      expect(meta("property", "og:image:height"), url).toEqual(["630"]);
      expect((meta("property", "og:image:alt")[0] ?? "").length, url).toBeGreaterThan(20);
    }
    // The declared size is the real one.
    const jpg = readFileSync(fileURLToPath(new URL("../public/og-image.jpg", import.meta.url)));
    let i = 2;
    while (i < jpg.length && !(jpg[i] === 0xff && jpg[i + 1]! >= 0xc0 && jpg[i + 1]! <= 0xc2)) i += 2 + jpg.readUInt16BE(i + 2);
    expect([jpg.readUInt16BE(i + 7), jpg.readUInt16BE(i + 5)]).toEqual([1200, 630]);
  });

  test("missing pages get a noindex 404 in the visitor's language", async ({ page, request }) => {
    const res = await request.get("/no-such-page/");
    expect(res.status()).toBe(404);
    const html = await res.text();
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).not.toContain('rel="canonical"');

    await page.goto("/no-such-page/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("This trail doesn't lead anywhere");
    await expect(page.locator("main").getByRole("link", { name: /Trails/ }).first()).toBeVisible();

    for (const [prefix, heading, dir] of [
      ["/ar", "هذا الدرب لا يؤدي إلى أي مكان", "rtl"],
      ["/fr", "Ce sentier ne mène nulle part", "ltr"],
    ] as const) {
      await page.goto(`${prefix}/trails/nope/`);
      await expect(page).toHaveURL(new RegExp(`${prefix}/404/$`));
      await expect(page.locator("html")).toHaveAttribute("dir", dir);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(heading);
      // The switcher can't point at another 404, so it goes to each locale's home.
      await expect(page.locator('#site-header a[hreflang="en"]').first()).toHaveAttribute("href", "/");
    }
    const sitemap = await (await request.get("/sitemap-0.xml")).text();
    expect(sitemap).toContain("/trails/");
    expect(sitemap).not.toContain("404");
  });

  test("AR and FR chrome carries no hard-coded English", async ({ page }) => {
    for (const [url, nav, group, location] of [
      ["/ar/", "القائمة الرئيسية", "اللغة", "سمقانية، بيت الدين، لبنان"],
      ["/fr/", "Menu principal", "Langue", "Samqaniyeh, Beiteddine, Liban"],
    ] as const) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(url);
      const footer = page.locator("footer");
      await expect(footer).not.toContainText("Samqaniyeh, Beiteddine, Lebanon");
      await expect(footer).not.toContainText("The first eco-equestrian tourism experience in Lebanon");
      await expect(footer).toContainText(location);
      await expect(page.getByRole("navigation", { name: nav, exact: true })).toBeVisible();
      await expect(page.getByRole("group", { name: group, exact: true }).first()).toBeVisible();
    }
  });

  test("language links' accessible names contain their visible text (WCAG 2.5.3)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ar/trails/");
    const links = page.getByRole("group", { name: "اللغة", exact: true }).first().getByRole("link");
    await expect(links).toHaveCount(3);
    const expected = [
      ["EN", "English"],
      ["ع", "العربية"],
      ["FR", "Français"],
    ];
    for (const [i, [code, name]] of expected.entries()) {
      const link = links.nth(i);
      await expect(link).not.toHaveAttribute("aria-label");
      const visible = await link.evaluate((el) =>
        [...el.childNodes]
          .filter((n) => !(n instanceof Element && n.classList.contains("sr-only")))
          .map((n) => n.textContent)
          .join("")
          .trim(),
      );
      expect(visible).toBe(code);
      await expect(link).toHaveAccessibleName(`${code} ${name}`);
    }
  });

  test("English testimonials are marked lang=en, dir=ltr on /ar/", async ({ page }) => {
    await page.goto("/ar/");
    const quotes = page.locator("figure:has(blockquote)").filter({ hasText: "TripAdvisor" });
    await expect(quotes.first()).toBeAttached();
    for (const q of await quotes.all()) {
      await expect(q).toHaveAttribute("lang", "en");
      await expect(q).toHaveAttribute("dir", "ltr");
    }
  });

  test("no letter-spacing on Arabic footer headings or the agency credit", async ({ page }) => {
    await page.goto("/ar/");
    const spacing = await page.locator("footer h2, footer summary").evaluateAll((els) =>
      els.map((el) => getComputedStyle(el).letterSpacing),
    );
    expect(spacing.length).toBeGreaterThanOrEqual(5);
    for (const s of spacing) expect(["normal", "0px"]).toContain(s);
  });

  test("each 'Ask about this trail' link names its trail", async ({ page }) => {
    await page.goto("/trails/");
    const asks = page.locator(".trail-card__ask");
    const names = await asks.evaluateAll((els) => els.map((el) => (el.textContent ?? "").replace(/\s+/g, " ").trim()));
    expect(names.length).toBeGreaterThan(3);
    expect(new Set(names).size).toBe(names.length);
    await expect(asks.first()).toHaveAccessibleName(/^Ask about this trail \(.+\)$/);
  });

  test("home carousels are tab stops only where they scroll", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.locator(".snap-row[tabindex]")).toHaveCount(0);
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(page.locator(".snap-row[data-focus-when-scrollable]")).toHaveAttribute("tabindex", "0");
  });

  test("top bar and phone action bar sit inside landmarks", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/trails/");
    await expect(page.getByRole("complementary", { name: "Quick facts and contact" })).toContainText("info@cedarstrailriding.com");
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(page.getByRole("navigation", { name: "Quick contact" })).toHaveAttribute("id", "sticky-cta");
  });
});

test.describe("Phase 8: performance and CSP", () => {
  // The static test server applies vercel.json's headers, so this is the production policy.
  const collectCsp = (page: Page) =>
    page.addInitScript(() => {
      (window as unknown as { __csp: string[] }).__csp = [];
      document.addEventListener("securitypolicyviolation", (e) =>
        (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`),
      );
    });
  const violations = (page: Page) => page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);

  test("pages are served with the CSP and nothing on them violates it", async ({ page, request }) => {
    const csp = (await request.get("/")).headers()["content-security-policy"] ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).toContain("object-src 'none'");
    await collectCsp(page);
    for (const url of ["/", "/contact/", "/trails/", "/gallery/", "/about/", "/ar/", "/fr/faq/", "/privacy/", "/no-such-page/"]) {
      await page.goto(url);
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 700) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 30));
        }
      });
      await page.waitForLoadState("load");
      expect(await violations(page), url).toEqual([]);
    }
  });

  test("Analytics consent @consent: GA4 and the Pixel load under the CSP after Accept", async ({ page }) => {
    await collectCsp(page);
    const seen: string[] = [];
    const TRACKERS = /googletagmanager\.com|google-analytics\.com|facebook\.(net|com)/;
    page.on("request", (r) => TRACKERS.test(r.url()) && seen.push(r.url()));
    await page.route(TRACKERS, (route) => route.abort());
    await page.goto("/");
    await page.locator("#consent-banner").getByRole("button", { name: "Accept" }).click();
    await expect.poll(() => seen.filter((u) => /gtag\/js|fbevents\.js/.test(u)).length).toBe(2);
    expect(await violations(page)).toEqual([]);
  });

  test("the hero clip is requested only after the page has loaded, and still autoplays", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    let clipAt = 0;
    page.on("request", (r) => {
      if (/\/images\/hero\/.*\.mp4/.test(r.url()) && !clipAt) clipAt = Date.now();
    });
    const loaded = page.waitForEvent("load").then(() => Date.now());
    await page.goto("/");
    const loadAt = await loaded;
    await expect(page.locator(".ctr-hero")).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
    expect(clipAt).toBeGreaterThan(0);
    expect(clipAt).toBeGreaterThanOrEqual(loadAt);
  });

  test("hero chips stack one per row on phones, so a font swap can't change their row count", async ({ page }) => {
    for (const width of [360, 412]) {
      await page.setViewportSize({ width, height: 800 });
      for (const url of ["/", "/ar/", "/fr/"]) {
        await page.goto(url);
        const tops = await page.locator(".ctr-hero__chips .chip").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
        expect(tops, `${url} @ ${width}`).toHaveLength(3);
        expect(new Set(tops).size, `${url} @ ${width}`).toBe(3);
      }
    }
  });

  test("the playing hero clip fills the hero (no sharp box over the blurred backdrop)", async ({ page }) => {
    for (const [width, height] of [[1440, 900], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await expect(page.locator(".ctr-hero")).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
      const [v, p] = await Promise.all([".ctr-hero__video", ".ctr-hero__poster"].map((s) => page.locator(s).boundingBox()));
      for (const k of ["x", "y", "width", "height"] as const) expect(Math.abs(v![k] - p![k]), `${k} @ ${width}`).toBeLessThanOrEqual(2);
    }
  });

  test("the chapter rail never touches the hero copy (EN/AR/FR)", async ({ page }) => {
    for (const width of [768, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      for (const url of ["/", "/ar/", "/fr/"]) {
        await page.goto(url);
        await expect(page.locator(".ctr-hero")).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
        await page.evaluate(() => document.fonts.ready);
        const gap = await page.evaluate(() => {
          const rtl = document.dir === "rtl";
          const rail = [...document.querySelectorAll(".ctr-hero__rail a")].map((a) => a.getBoundingClientRect());
          const text = [...document.querySelectorAll(".ctr-hero__act :is(h1, h2, p, .chip, .btn-primary)")].map((e) => {
            const r = document.createRange();
            r.selectNodeContents(e);
            return r.getBoundingClientRect();
          }).filter((r) => r.width > 0);
          return rtl
            ? Math.min(...rail.map((r) => r.left)) - Math.max(...text.map((r) => r.right))
            : Math.min(...text.map((r) => r.left)) - Math.max(...rail.map((r) => r.right));
        });
        expect(gap, `${url} @ ${width}`).toBeGreaterThanOrEqual(12);
      }
    }
  });

  test("below-the-fold home blocks and the footer defer their rendering", async ({ page }) => {
    await page.goto("/");
    const cv = await page.locator("main section.defer-render, footer").evaluateAll((els) => els.map((e) => getComputedStyle(e).contentVisibility));
    expect(cv.length).toBeGreaterThanOrEqual(9);
    expect(new Set(cv)).toEqual(new Set(["auto"]));
    await expect(page.locator(".ctr-hero")).not.toHaveClass(/defer-render/);
  });

  test("header fits in every language at desktop widths (no overflow, logo has room)", async ({ page }) => {
    for (const width of [1024, 1100, 1152, 1280, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      for (const url of ["/", "/ar/", "/fr/", "/fr/trails/"]) {
        await page.goto(url);
        await page.evaluate(() => document.fonts.ready);
        const r = await page.evaluate(() => {
          const bar = document.querySelector(".site-header__bar > div")!;
          const rects = [...bar.children]
            .filter((e) => getComputedStyle(e).display !== "none")
            .map((e) => e.getBoundingClientRect())
            .sort((a, b) => a.left - b.left);
          const minGap = Math.min(...rects.slice(1).map((x, i) => x.left - rects[i].right));
          const squeezed = [...bar.querySelectorAll("nav a")].filter((a) => a.getClientRects().length > 1 || a.scrollWidth > a.clientWidth + 1).length;
          return { overflow: document.documentElement.scrollWidth - innerWidth, minGap, squeezed };
        });
        expect(r.overflow, `${url} @ ${width}`).toBeLessThanOrEqual(0);
        expect(r.squeezed, `${url} @ ${width}`).toBe(0);
        expect(r.minGap, `${url} @ ${width}`).toBeGreaterThanOrEqual(24);
      }
    }
  });

  test("LocalBusiness data carries Google's recommended price range, logo and a photo", async ({ page }) => {
    await page.goto("/");
    const ld = (await page.locator('script[type="application/ld+json"]').allInnerTexts()).map((j) => JSON.parse(j));
    const biz = ld.find((j) => j["@type"] === "LocalBusiness");
    expect(biz.priceRange).toBe("$30–$85"); // min/max of the owner's per-person trail prices
    expect(biz.logo).toMatch(/\/images\/brand\/ctr-logo\.webp$/);
    expect(biz.image[0]).toMatch(/\/og-image\.jpg$/);
    expect(biz.openingHoursSpecification).toBeUndefined(); // unknown until the owner says
  });

  test("trail and experience cards show footage stills; horses stay placeholders", async ({ page }) => {
    await page.goto("/trails/");
    const cards = page.locator("[data-trail-card]");
    const n = await cards.count();
    expect(n).toBeGreaterThan(10);
    // Every card carries a decorative still with a 640/960 srcset, and the files exist.
    const imgs = page.locator("[data-trail-card] .trail-card__media img");
    await expect(imgs).toHaveCount(n);
    for (const img of await imgs.all()) {
      await expect(img).toHaveAttribute("alt", "");
      await expect(img).toHaveAttribute("loading", "lazy");
      await expect(img).toHaveAttribute("srcset", /-640\.webp 640w, .*-960\.webp 960w$/);
      for (const src of (await img.getAttribute("srcset"))!.split(", ").map((c) => c.split(" ")[0]))
        expect((await page.request.get(src)).ok(), src).toBe(true);
    }
    await page.goto("/groups/");
    await expect(page.locator("[data-experience-image]")).toHaveCount(3);
    // The gallery closes on a decorative loop, not a "coming soon" tile.
    await page.goto("/gallery/");
    await expect(page.locator("[data-gallery-loop] [data-ambient-video]")).toHaveCount(1);
    await page.goto("/horses/");
    await expect(page.locator("main img")).toHaveCount(await page.locator("main .page-band img").count());
  });

  test("no per-frame compositor filters or blends over moving footage", async ({ page }) => {
    await page.goto("/");
    const heroLayers = await page.locator(".ctr-hero *").evaluateAll((els) =>
      els.filter((e) => getComputedStyle(e).mixBlendMode !== "normal").map((e) => e.className),
    );
    expect(heroLayers).toEqual([]);
    expect(await page.locator(".site-header__bar").evaluate((e) => getComputedStyle(e).backdropFilter)).toBe("none");
    // Standalone section backdrops play the pre-softened clip, with no CSS filter on top.
    const soft = await page.locator("video.ambient-backdrop__media").evaluateAll((els) =>
      els.map((e) => [e.getAttribute("data-src"), getComputedStyle(e).filter]),
    );
    expect(soft.length).toBeGreaterThan(0);
    for (const [src, filter] of soft) {
      expect(src).toMatch(/-soft\.mp4$/);
      expect(filter).toBe("none");
    }
    for (const [src] of soft) expect((await page.request.get(src!)).ok()).toBe(true);
    await page.goto("/about/");
    expect(await page.locator(".grain").first().evaluate((e) => getComputedStyle(e, "::after").mixBlendMode)).toBe("normal");
  });

  test("text is compressed and Arabic pages declare no 700-weight Plex face", async ({ request }) => {
    const res = await request.get("/ar/", { headers: { "Accept-Encoding": "gzip" } });
    expect(res.headers()["content-encoding"]).toBe("gzip");
    const html = await res.text();
    const plexWeights = [...html.matchAll(/@font-face\s*\{[^}]*IBM Plex Sans Arabic[^}]*font-weight:\s*(\d+)/g)].map((m) => m[1]);
    expect(plexWeights.length).toBeGreaterThan(0);
    expect(plexWeights).not.toContain("700");
  });
});

test.describe("Phase 10 content", () => {
  test("home strings exist in every locale", async ({ page }) => {
    for (const route of ["/", "/ar/", "/fr/"]) {
      await page.goto(route);
      await expect(page.locator("[data-ride-steps] li")).toHaveCount(4);
      await expect(page.locator("[data-stat]")).toHaveCount(4);
    }
  });
});

test.describe("Horses, testimonials, FAQ, contact and trail thread", () => {
  const readLocale = (locale: "en" | "ar" | "fr"): Record<string, string> =>
    JSON.parse(
      readFileSync(fileURLToPath(new URL(`../src/i18n/locales/${locale}.json`, import.meta.url)), "utf8"),
    );

  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

  for (const [route, locale] of [["/", "en"], ["/ar/", "ar"], ["/fr/", "fr"]] as const) {
    test(`horse placeholders invent nothing (${route})`, async ({ page }) => {
      await page.goto(route);
      const cards = page.locator("#horses [data-horse-card]");
      expect(await cards.count(), "horse cards exist").toBeGreaterThan(0);
      const texts = await cards.evaluateAll((els) =>
        els.filter((el) => (el as HTMLElement).offsetParent !== null).map((el) => (el.textContent ?? "").replace(/\s+/g, " ").trim()),
      );
      expect(texts.length).toBeGreaterThan(0);
      for (const text of texts) expect(text).toBe(readLocale(locale)["horses.comingSoon"]);
      await expect(page.locator("#horses [data-stagger]")).toHaveCount(1);
      await expect(page.locator("#horses [data-horse-card][data-tilt='plain']").first()).toBeAttached();
    });
  }

  test("testimonial stars sit beside the aggregate rating", async ({ page }) => {
    await page.goto("/");
    const row = page.locator("[data-star-row]");
    expect(await row.count(), "a star row exists").toBe(1);
    await expect(row).toHaveAttribute("aria-hidden", "true");
    await row.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect
      .poll(async () =>
        row.evaluate((el) => {
          const fill = el.querySelector("[data-star-fill]") as HTMLElement;
          return fill.getBoundingClientRect().width / el.getBoundingClientRect().width;
        }),
      )
      .toBeGreaterThan(0.97);
    // 4.9 / 5 = 0.98: a window, not a floor, so a wrong rating or a scaled fill both fail.
    const ratio = await row.evaluate((el) => {
      const fill = el.querySelector("[data-star-fill]") as HTMLElement;
      return fill.getBoundingClientRect().width / el.getBoundingClientRect().width;
    });
    expect(ratio).toBeGreaterThanOrEqual(0.97);
    expect(ratio).toBeLessThanOrEqual(0.99);
    // The source line shares a row with the stars.
    const sameLine = await row.evaluate((el) => {
      const p = el.parentElement!;
      return p.textContent?.includes("Google") ?? false;
    });
    expect(sameLine).toBe(true);
  });

  for (const vp of [
    { width: 1440, height: 900, name: "1440" },
    { width: 375, height: 812, name: "375" },
  ]) {
    for (const [locale, path] of [
      ["EN", "/"],
      ["AR", "/ar/"],
    ] as const) {
      test(`star glyphs are never squashed when the row rests low on screen (${vp.name}, ${locale})`, async ({
        browser,
      }) => {
        const context = await browser.newContext({ viewport: vp, reducedMotion: "no-preference" });
        const page = await context.newPage();
        await page.goto(path);
        const row = page.locator("[data-star-row]");
        // Rest the row with its top at 90% of the viewport height (re-aimed until deferred sections
        // above it have settled their heights).
        await expect
          .poll(async () => {
            await row.evaluate((el, vh) => {
              const top = el.getBoundingClientRect().top + window.scrollY;
              window.scrollTo({ top: top - vh * 0.9, behavior: "instant" });
            }, vp.height);
            return row.evaluate((el) => Math.round((el.getBoundingClientRect().top / window.innerHeight) * 100));
          })
          .toBe(90);
        await page.waitForTimeout(250);
        const m = await row.evaluate((el) => {
          const rowRect = el.getBoundingClientRect();
          const fill = el.querySelector("[data-star-fill]") as HTMLElement;
          const box = fill.getBoundingClientRect();
          const glyphs = [...fill.querySelectorAll("svg")].map((svg) => ({
            rendered: svg.getBoundingClientRect().width,
            natural: parseFloat(getComputedStyle(svg).width),
          }));
          const sweep = fill.querySelector("[data-star-sweep]") as HTMLElement;
          const span = sweep.getBoundingClientRect();
          // The visible part of the gold stars is the sweep span clipped to the fill box.
          const visible = Math.max(0, Math.min(box.right, span.right) - Math.max(box.left, span.left));
          return { glyphs, fraction: visible / rowRect.width, translate: getComputedStyle(sweep).translate };
        });
        expect(m.glyphs.length).toBe(5);
        for (const g of m.glyphs) expect(g.rendered).toBeCloseTo(g.natural, 1);
        expect(m.fraction).toBeGreaterThan(0);
        expect(m.fraction).toBeLessThan(1);
        // Finished by entry 100%: a row that is fully on screen has no partial fill.
        expect(m.fraction).toBeGreaterThanOrEqual(0.97);
        expect(["none", "0px", "0px 0px", "0%", "0% 0%"]).toContain(m.translate);
        await context.close();
      });
    }
  }

  test("the testimonial quote mark draws in", async ({ page }) => {
    await page.goto("/");
    const mark = page.locator("[data-quote-mark]");
    expect(await mark.count(), "an oversized quote mark exists").toBe(1);
    await expect(mark).toHaveAttribute("aria-hidden", "true");
    expect(await mark.locator("path").first().getAttribute("pathLength")).toBe("1");
  });

  test("trail thread never crosses a video band", async ({ page }) => {
    await page.goto("/");
    expect(await page.locator("[data-trail-thread]").count(), "threads exist").toBeGreaterThanOrEqual(6);
    for (const id of ["#about", "#treks", "#horses", "#faq"]) {
      await expect(page.locator(`${id} [data-trail-thread]`), `${id} carries no thread`).toHaveCount(0);
    }
    for (const id of ["#trails", "#ride-steps", "#groups", "#contact", "[data-pathways]"]) {
      expect(await page.locator(`${id} [data-trail-thread]`).count(), `${id} carries a thread`).toBe(1);
    }
  });

  for (const width of [1024, 1279, 1280, 1440, 1920]) {
    test(`trail thread stays in the gutter at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ["/", "/ar/"]) {
        await page.goto(route);
        // `.defer-render` sections skip layout (0x0 rects) until they near the viewport, so bring
        // each light section on screen and let it render before measuring it.
        const threadSections = await page.locator("section:has([data-trail-thread])").evaluateAll((els) => els.map((el, i) => el.id || `n${i}`));
        expect(threadSections.length, `${route} sections with a thread`).toBeGreaterThanOrEqual(6);
        const clashes: string[] = [];
        for (const key of threadSections) {
          const section = key.startsWith("n") ? page.locator("section:has([data-trail-thread])").nth(Number(key.slice(1))) : page.locator(`section#${key}`);
          await section.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
          await page.waitForTimeout(200);
          const result = await section.evaluate((section) => {
            const bad: string[] = [];
            let checked = 0;
            const threads = [...section.querySelectorAll<HTMLElement>("[data-trail-thread]")].filter(
              (thread) => getComputedStyle(thread).display !== "none",
            );
            // The thread's drawn extent is its svg box; content is whatever sits in the section's
            // text, media, cards and fields.
            for (const thread of threads) {
              const t = thread.getBoundingClientRect();
              if (t.width === 0 || t.height === 0) bad.push("thread has no box (section not rendered)");
              const hits = section.querySelectorAll<HTMLElement>("h1,h2,h3,p,a,li,input,select,textarea,label,article,figure,button,summary");
              for (const el of hits) {
                if (thread.contains(el)) continue;
                const r = el.getBoundingClientRect();
                if (r.width === 0 || r.height === 0) continue;
                checked++;
                const overlapX = Math.min(t.right, r.right) - Math.max(t.left, r.left);
                const overlapY = Math.min(t.bottom, r.bottom) - Math.max(t.top, r.top);
                if (overlapX > 0 && overlapY > 0) bad.push(`${section.id || section.className}: ${el.tagName}.${String(el.className).slice(0, 30)}`);
              }
            }
            return { bad, checked, visibleThreads: threads.length };
          });
          if (result.visibleThreads === 0) clashes.push(`#${key}: no visible thread`);
          if (result.checked === 0) clashes.push(`#${key}: no content elements measured`);
          clashes.push(...result.bad);
        }
        expect(clashes.slice(0, 8), `${route} at ${width}`).toEqual([]);
      }
    });
  }

  test("focused fields show the gold underline", async ({ page }) => {
    await page.goto("/");
    const field = page.locator("#contact input[name=name]");
    await field.scrollIntoViewIfNeeded();
    expect(await field.evaluate((el) => getComputedStyle(el).backgroundSize)).toMatch(/^0(px|%)/);
    await field.focus();
    await expect.poll(() => field.evaluate((el) => getComputedStyle(el).backgroundSize)).toMatch(/^100%/);
  });

  test("an open FAQ item draws a gold rule", async ({ page }) => {
    await page.goto("/");
    const item = page.locator("#faq details").first();
    await item.locator("summary").click();
    await expect(item).toHaveAttribute("open", "");
    const rule = await item.locator("summary").evaluate((el) => {
      const s = getComputedStyle(el, "::after");
      return { content: s.content, animation: s.animationName };
    });
    expect(rule.content).not.toBe("none");
    expect(rule.animation).toBe("ctr-draw");
  });
});

test.describe("Ride steps and ridge band", () => {
  for (const route of ["/", "/ar/", "/fr/"]) {
    test(`ride steps are an ordered list of four (${route})`, async ({ page }) => {
      await page.goto(route);
      const items = page.locator("#ride-steps ol > li");
      await expect(items).toHaveCount(4);
      for (let i = 0; i < 4; i++) await expect(items.nth(i).locator("h3")).not.toHaveText("");
      await expect(page.locator("#ride-steps")).not.toHaveClass(/defer-render/);
    });
  }

  test("ride step 4 names the shortest ride", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#ride-steps ol > li").nth(3)).toContainText("40 min");
    await expect(page.locator("#ride-steps")).not.toContainText("{shortest}");
  });

  test.describe("desktop", () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test("the active ride step follows the scroll", async ({ page }) => {
      await page.goto("/");
      const section = page.locator("#ride-steps");
      const items = page.locator("#ride-steps ol > li");
      const visual = page.locator("#ride-steps [data-ride-visual]");
      expect(await visual.evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
      for (let i = 0; i < 4; i++) {
        await items.nth(i).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
        await expect(section).toHaveAttribute("data-active", String(i));
        await expect(items.nth(i)).toHaveAttribute("aria-current", "step");
        await expect(page.locator("#ride-steps [aria-current='step']")).toHaveCount(1);
      }
    });
  });

  test.describe("phone", () => {
    test.use({ viewport: { width: 375, height: 812 } });

    test("ride steps don't pin on phones", async ({ page }) => {
      await page.goto("/");
      const visual = page.locator("#ride-steps [data-ride-visual]");
      expect(await visual.evaluate((el) => getComputedStyle(el).position)).not.toBe("sticky");
      const shown = await page
        .locator("#ride-steps [data-still]")
        .evaluateAll((els) => els.filter((el) => getComputedStyle(el).display !== "none").length);
      expect(shown).toBe(1);
    });
  });

  test("the ridge band draws one gold line per home trail", async ({ page }) => {
    await page.goto("/");
    const cards = await page.locator("#trails [data-trail-card]").count();
    expect(cards).toBeGreaterThan(0);
    await expect(page.locator('#trails [data-scene3d="ridge"] [data-trail-line]')).toHaveCount(cards);
  });

  test.describe("trail card tilt on inner pages", () => {
    test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

    for (const route of ["/trails/", "/ar/trails/", "/treks/"]) {
      test(`trail cards tilt toward a fine pointer (${route})`, async ({ page }) => {
        await page.goto(route);
        const card = page.locator("[data-trail-card][data-tilt]").first();
        expect(await card.count(), "a trail card is a tilt card").toBeGreaterThan(0);
        await card.scrollIntoViewIfNeeded();
        const box = await card.boundingBox();
        expect(box).not.toBeNull();
        await page.mouse.move(box!.x + box!.width * 0.95, box!.y + box!.height * 0.5, { steps: 4 });
        await expect.poll(() => card.evaluate((el) => el.style.getPropertyValue("--ry"))).not.toBe("");
        expect(await card.evaluate((el) => Math.abs(new DOMMatrix(getComputedStyle(el).transform).m13))).toBeGreaterThan(0);
      });
    }
  });

  test("the trails heading is legible over the ridge sky", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const ratio = await page.locator("#trails h2").evaluate((h) => {
      const parse = (c: string): [number, number, number] => {
        const probe = document.createElement("canvas").getContext("2d")!;
        probe.fillStyle = c;
        probe.fillRect(0, 0, 1, 1);
        const d = probe.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2]];
      };
      const lum = ([r, g, b]: [number, number, number]): number => {
        const f = (v: number): number => {
          const x = v / 255;
          return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      // Worst case: the darker end of the sky gradient the heading can sit on.
      const band = h.parentElement!;
      const sky = getComputedStyle(band).backgroundImage;
      const stops = [...sky.matchAll(/rgb\([^)]*\)|oklab\([^)]*\)|oklch\([^)]*\)|color\([^)]*\)/g)].map((m) => m[0]);
      const text = lum(parse(getComputedStyle(h).color));
      const worst = Math.min(...stops.map((c) => lum(parse(c))));
      const [hi, lo] = text > worst ? [text, worst] : [worst, text];
      return (hi + 0.05) / (lo + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});

// Phase 10 shared primitives (tilt, stagger, word reveal, count-up, trail thread). The markup is
// mounted on home sections in later tasks: word reveal / count-up / pathway tilt (Task 6), trail
// cards (Task 7), trail thread (Task 9). Every test asserts its locators exist first, so it can't
// pass vacuously on a page that has no primitives yet.
test.describe("Depth primitives", () => {
  const readLocale = (locale: "en" | "ar" | "fr"): Record<string, string> =>
    JSON.parse(
      readFileSync(fileURLToPath(new URL(`../src/i18n/locales/${locale}.json`, import.meta.url)), "utf8"),
    );

  test("word reveal keeps the text intact", async ({ page }) => {
    for (const [route, locale] of [["/", "en"], ["/ar/", "ar"], ["/fr/", "fr"]] as const) {
      const quote = `“${readLocale(locale)["home.aboutQuote"]}”`;
      await page.goto(route);
      const reveal = page.locator("[data-word-reveal]").filter({ hasText: readLocale(locale)["home.aboutQuote"] });
      expect(await reveal.count(), `${route} has a word-reveal quote`).toBeGreaterThan(0);
      const text = await reveal.first().evaluate((el) => (el.textContent ?? "").replace(/\s+/g, " ").trim());
      expect(text).toBe(quote);
      // Per word, never per letter: every .wr holds a whole whitespace-free word.
      const words = await reveal.first().locator(".wr").allTextContents();
      expect(words.length).toBeGreaterThan(1);
      for (const word of words) expect(word).not.toMatch(/\s/);
    }
  });

  test("count-up exposes only the final value", async ({ page, request }) => {
    const html = await (await request.get("/")).text();
    expect(html).toContain('data-count-to="4.9"');

    await page.goto("/");
    const stats = page.locator("[data-stat]");
    expect(await stats.count()).toBeGreaterThan(0);
    const rows = await stats.evaluateAll((els) =>
      els.map((el) => ({
        to: el.getAttribute("data-count-to") ?? "",
        srText: el.querySelector(".sr-only")?.textContent ?? "",
        valueHidden: el.querySelector("[data-count-value]")?.getAttribute("aria-hidden"),
      })),
    );
    for (const row of rows) {
      expect(row.to).not.toBe("");
      expect(row.srText).toContain(row.to);
      expect(row.valueHidden).toBe("true");
    }
  });

  test.describe("fine pointer", () => {
    test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

    test("tilt follows a fine pointer", async ({ page }) => {
      await page.goto("/");
      const card = page.locator("[data-pathway][data-tilt]").first();
      expect(await card.count(), "a pathway card is a tilt card").toBeGreaterThan(0);
      await card.scrollIntoViewIfNeeded();
      const box = await card.boundingBox();
      expect(box).not.toBeNull();
      await page.mouse.move(box!.x + box!.width * 0.95, box!.y + box!.height * 0.5, { steps: 4 });
      // `perspective()` alone is already a non-identity matrix, so assert a real rotation:
      // rotateY(+) at the right edge moves m11 (cos) and m13 (sin) away from 1 and 0.
      await expect
        .poll(() =>
          card.evaluate((el) => {
            const t = getComputedStyle(el).transform;
            if (t === "none") return false;
            const m = new DOMMatrix(t);
            return !m.isIdentity && Math.abs(m.m13) > 1e-4;
          }),
        )
        .toBe(true);
    });
  });

  test.describe("stagger reveal", () => {
    test.use({ reducedMotion: "no-preference" });

    for (const viewport of [
      { width: 375, height: 812 },
      { width: 1440, height: 900 },
    ]) {
      test(`every revealed stat is fully visible once centred (${viewport.width}x${viewport.height})`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto("/");
        const stats = page.locator("[data-stat]");
        expect(await stats.count()).toBe(4);
        for (let i = 0; i < 4; i++) {
          const stat = stats.nth(i);
          await stat.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
          await page.waitForTimeout(400);
          const opacity = await stat.evaluate((el) => Number(getComputedStyle(el.closest("[data-stagger] > *")!).opacity));
          expect(opacity, `stat ${i} opacity when centred`).toBe(1);
        }
      });
    }

    test("pathway cards still stagger in from below the fold", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/");
      const items = page.locator("[data-pathways] [data-stagger] > li");
      const opacities = async (): Promise<number[]> =>
        items.evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
      // Card tops just inside the bottom edge: the reveal has barely begun.
      await items.first().evaluate((el) => {
        window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight + 40, behavior: "instant" });
      });
      await page.waitForTimeout(300);
      const early = await opacities();
      expect(Math.min(...early), `early opacities ${early}`).toBeLessThan(1);
      // Staggered: later cards trail earlier ones.
      expect(early[2]).toBeLessThanOrEqual(early[0]);
      await items.first().evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await page.waitForTimeout(400);
      expect(await opacities()).toEqual([1, 1, 1]);
    });
  });

  test.describe("tilt transitions", () => {
    test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

    test("tilt cards keep their own transitions and add transform", async ({ page }) => {
      await page.goto("/");
      const card = page.locator("[data-pathway][data-tilt]").first();
      expect(await card.count(), "a pathway card is a tilt card").toBeGreaterThan(0);
      const props = await card.evaluate((el) => getComputedStyle(el).transitionProperty.split(",").map((p) => p.trim()));
      expect(props).toContain("transform");
      expect(props).toContain("box-shadow");
      expect(props).toContain("opacity");
    });
  });

  test.describe("trail thread draw", () => {
    test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

    // Renders the thread in a section of a given height and measures the drawn share of the path
    // from pixels: at dashoffset d, a clean draw covers (1 - d) of the height with no dash gaps.
    for (const height of [600, 1500]) {
      test(`trail thread draws proportionally at ${height}px`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: height + 100 });
        await page.goto("/");
        const result = await page.evaluate(
          ({ height }) => {
            const wrap = document.createElement("div");
            wrap.setAttribute("data-thread-probe", "");
            wrap.style.cssText = `position:fixed;left:0;top:0;width:60px;height:${height}px;z-index:99999;background:#fff`;
            wrap.innerHTML = `<div data-trail-thread class="absolute inset-y-0 start-3 hidden w-10 lg:block"><svg viewBox="0 0 40 1000" preserveAspectRatio="none" class="h-full w-full overflow-visible"><path d="M20 0 C36 70 4 140 20 210 S36 350 20 420 S4 560 20 630 S36 770 20 840 S4 940 20 1000" pathLength="1" fill="none" stroke="#000" stroke-width="2"></path></svg></div>`;
            document.body.appendChild(wrap);
            const path = wrap.querySelector("path") as SVGPathElement;
            path.getAnimations().forEach((a) => a.cancel());
            path.style.animation = "none";
            path.style.strokeDasharray = "1";
            return { ok: !!path };
          },
          { height },
        );
        expect(result.ok).toBe(true);
        const covered = async (offset: number): Promise<{ frac: number; gaps: number }> => {
          await page.evaluate((o) => {
            (document.querySelector("[data-thread-probe] path") as SVGPathElement).style.strokeDashoffset = String(o);
          }, offset);
          const buf = await page.screenshot({ clip: { x: 0, y: 0, width: 60, height }, animations: "disabled" });
          return page.evaluate(
            async ({ b64, height }) => {
              const bin = atob(b64);
              const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
              const img = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
              const c = document.createElement("canvas");
              c.width = img.width;
              c.height = img.height;
              const ctx = c.getContext("2d")!;
              ctx.drawImage(img, 0, 0);
              const rows = Math.min(height, img.height);
              const px = ctx.getImageData(0, 0, c.width, rows).data;
              const inked: boolean[] = [];
              for (let y = 0; y < rows; y++) {
                let dark = false;
                for (let x = 0; x < c.width; x++) if (px[(y * c.width + x) * 4] < 160) dark = true;
                inked.push(dark);
              }
              const last = inked.lastIndexOf(true);
              const gaps = inked.slice(0, last + 1).filter((v) => !v).length;
              return { frac: (last + 1) / rows, gaps };
            },
            { b64: buf.toString("base64"), height },
          );
        };
        const full = await covered(0);
        expect(full.gaps, "no dash gaps when fully drawn").toBe(0);
        expect(full.frac, "fully drawn at offset 0").toBeGreaterThan(0.97);
        const tenth = await covered(0.9);
        expect(tenth.gaps, "no dash gaps at 10% drawn").toBe(0);
        expect(tenth.frac, "10% drawn at offset 0.9").toBeGreaterThan(0.07);
        expect(tenth.frac, "10% drawn at offset 0.9").toBeLessThan(0.14);
        const half = await covered(0.5);
        expect(half.gaps, "no dash gaps at 50% drawn").toBe(0);
        expect(half.frac, "half drawn at offset 0.5").toBeGreaterThan(0.44);
        expect(half.frac, "half drawn at offset 0.5").toBeLessThan(0.56);
      });
    }
  });

  test.describe("coarse pointer", () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } });

    test("coarse pointers get no tilt", async ({ page }) => {
      await page.goto("/");
      const card = page.locator("[data-trail-card][data-tilt]").first();
      expect(await card.count(), "a trail card is a tilt card").toBeGreaterThan(0);
      await card.scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches)).toBe(false);
      // A real tap would follow the card's link; send the touch pointer events it would produce.
      await card.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const init = { pointerType: "touch", clientX: r.right - 4, clientY: r.top + r.height / 2, bubbles: true };
        el.dispatchEvent(new PointerEvent("pointerenter", init));
        el.dispatchEvent(new PointerEvent("pointermove", init));
      });
      await page.waitForTimeout(450);
      const result = await card.evaluate((el) => {
        const t = getComputedStyle(el).transform;
        return { transform: t, identity: t === "none" || new DOMMatrix(t).isIdentity, ry: el.style.getPropertyValue("--ry") };
      });
      expect(result.identity, `transform was ${result.transform}`).toBe(true);
      expect(result.ry).toBe("");
    });
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });

    test("reduced motion: primitives are still", async ({ page }) => {
      await page.goto("/");
      for (const selector of [".wr", "[data-stagger] > *", "[data-trail-thread] path"]) {
        const names = await page.locator(selector).evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName));
        expect(names.length, `${selector} exists on home`).toBeGreaterThan(0);
        for (const name of names) expect(name, selector).toBe("none");
      }
    });
  });
});

test.describe("Scene3D", () => {
  // The mounts land in the Trails header and the About band (Phase 10, Tasks 6 and 7); until then
  // the existence assertions below fail by design.
  test("fallbacks are server-rendered", async ({ request }) => {
    const res = await request.get("/");
    expect(res.ok()).toBe(true);
    const html = await res.text();
    for (const scene of ["ridge", "cedar"]) {
      expect(html, `${scene} mount in the raw HTML`).toMatch(
        new RegExp(`data-scene3d="${scene}"[^>]*>\\s*<svg[^>]*data-scene3d-fallback`),
      );
    }
  });

  test("the cedar sits in an opaque panel", async ({ page }) => {
    await page.goto("/");
    const cedar = page.locator('[data-scene3d="cedar"]');
    expect(await cedar.count(), "cedar mount exists").toBe(1);
    // The WebGL canvas must never be transparent over the gallop footage behind the About band.
    const bg = await cedar.evaluate((el) => getComputedStyle(el.parentElement!).backgroundColor);
    const alpha = /^rgba\(.*,\s*([\d.]+)\)$/.exec(bg)?.[1];
    expect(bg, "panel has a background colour").not.toBe("rgba(0, 0, 0, 0)");
    expect(alpha === undefined ? 1 : Number(alpha), `alpha of ${bg}`).toBe(1);
  });

  for (const viewport of [
    { width: 375, height: 812 },
    { width: 1440, height: 900 },
  ]) {
    test(`no 3D code at the top of the page (${viewport.width}x${viewport.height})`, async ({ page }) => {
      test.setTimeout(30_000);
      await page.setViewportSize(viewport);
      const requested: string[] = [];
      page.on("request", (r) => requested.push(r.url()));
      await page.goto("/", { waitUntil: "load" });
      await expect(page.locator("[data-scene3d]"), "both mounts exist").toHaveCount(2);
      await page.waitForTimeout(6000); // past the loader's 4 s post-load fallback, without scrolling
      // Positive control: 3D was allowed and armed (tier set after the hero/4 s wait), so the
      // absence below is the scroll gate working, not 3D being off.
      const tiers = await page.locator("[data-scene3d]").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.tier));
      expect(tiers).toEqual([expect.stringMatching(/^[12]$/), expect.stringMatching(/^[12]$/)]);
      expect(requested.filter((u) => /scene3d-engine/.test(u))).toEqual([]);
    });
  }

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });

    test("reduced motion requests no 3D code", async ({ page }) => {
      test.setTimeout(30_000);
      const requested: string[] = [];
      page.on("request", (r) => requested.push(r.url()));
      await page.goto("/", { waitUntil: "load" });
      await expect(page.locator("[data-scene3d]"), "both mounts exist").toHaveCount(2);
      for (const id of ["trails", "about"]) {
        await page.locator(`#${id}`).scrollIntoViewIfNeeded();
        await page.waitForTimeout(1200);
      }
      // Positive control: the gate (not a missing mount) is what kept 3D off.
      const tiers = await page.locator("[data-scene3d]").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.tier));
      expect(tiers).toEqual(["0", "0"]);
      expect(requested.filter((u) => /scene3d-engine/.test(u))).toEqual([]);
    });
  });
});

// The lazy WebGL engine (Phase 10 Task 11): OGL, the ridge and the cedar. Every test but the
// governor one switches the frame-time governor off (a test hook; production never sets it) so a
// slow software renderer cannot trip the quality step-down mid-assertion.
test.describe("3D engine", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  const RIDGE = '[data-scene3d="ridge"]';
  const CEDAR = '[data-scene3d="cedar"]';
  const CANVAS = "canvas[data-scene3d-canvas]";

  const governorOff = (page: Page) =>
    page.addInitScript(() => {
      const set = () => {
        document.documentElement.dataset.scene3dGovernor = "off";
      };
      if (document.documentElement) set();
      else document.addEventListener("DOMContentLoaded", set, { once: true });
    });

  const centre = (page: Page, selector: string) =>
    page.evaluate((sel) => {
      document.querySelector(sel)?.scrollIntoView({ block: "center", behavior: "instant" });
    }, selector);

  const watchErrors = (page: Page): string[] => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    return errors;
  };

  const tiersSet = (page: Page) =>
    expect
      .poll(() => page.locator("[data-scene3d]").evaluateAll((els) => els.every((el) => (el as HTMLElement).dataset.tier !== undefined)), {
        timeout: 10_000,
      })
      .toBe(true);

  test("3D engine loads only when a scene nears the viewport", async ({ page }) => {
    test.setTimeout(45_000);
    await governorOff(page);
    const requested: string[] = [];
    page.on("request", (r) => requested.push(r.url()));
    await page.goto("/", { waitUntil: "load" });
    await tiersSet(page);
    await page.waitForTimeout(500);
    expect(requested.filter((u) => /scene3d-engine/.test(u))).toEqual([]);
    await centre(page, "#about");
    await expect.poll(() => requested.filter((u) => /scene3d-engine/.test(u)).length, { timeout: 10_000 }).toBeGreaterThan(0);
    await expect(page.locator(`${CEDAR}[data-ready] canvas`)).toBeVisible({ timeout: 10_000 });
  });

  test("only one WebGL canvas on the page", async ({ page }) => {
    test.setTimeout(45_000);
    await governorOff(page);
    await page.goto("/", { waitUntil: "load" });
    await tiersSet(page);
    await centre(page, "#about");
    await expect(page.locator(`${CEDAR}[data-ready] ${CANVAS}`)).toBeVisible({ timeout: 10_000 });
    await centre(page, RIDGE);
    await expect(page.locator(`${RIDGE}[data-ready] ${CANVAS}`)).toBeVisible({ timeout: 10_000 });
    await expect(page.locator(CANVAS)).toHaveCount(1);
    await expect(page.locator(`${CEDAR} ${CANVAS}`)).toHaveCount(0);
    await expect(page.locator(`${CEDAR}[data-ready]`)).toHaveCount(0);
  });

  test("scenes are built ahead of need and a mount draws only once its scene is complete", async ({ page }) => {
    test.setTimeout(60_000);
    await governorOff(page);
    // Count shader programs as they are created: building a scene creates them (ridge: 2, cedar: 1).
    await page.addInitScript(() => {
      const w = window as unknown as { __programs: number };
      w.__programs = 0;
      for (const proto of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) {
        const create = proto.createProgram;
        proto.createProgram = function (this: WebGLRenderingContext) {
          w.__programs++;
          return create.call(this);
        };
      }
    });
    await page.goto("/", { waitUntil: "load" });
    await tiersSet(page);

    // Park the viewport just above #about: its section is inside the loader's half-screen margin
    // (so the engine starts) but no mount is on screen yet.
    await page.evaluate(() => {
      const about = document.querySelector("#about")!;
      window.scrollTo({ top: about.getBoundingClientRect().top + window.scrollY - window.innerHeight - 100, behavior: "instant" });
    });
    const onScreen = () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll("[data-scene3d]")).filter((el) => {
          const r = el.getBoundingClientRect();
          return r.bottom > 0 && r.top < window.innerHeight;
        }).length,
      );
    expect(await onScreen()).toBe(0);

    // Both scenes finish building (3 programs) with nothing visible, so nothing was drawn or marked ready.
    await expect.poll(() => page.evaluate(() => (window as unknown as { __programs: number }).__programs), { timeout: 15_000 }).toBe(3);
    await expect(page.locator("[data-scene3d][data-ready]")).toHaveCount(0);
    await expect(page.locator(CANVAS)).toHaveCount(0);

    // Scrolling the cedar in then only has to draw.
    await centre(page, CEDAR);
    await expect(page.locator(`${CEDAR}[data-ready] ${CANVAS}`)).toBeVisible({ timeout: 10_000 });
    expect(await page.evaluate(() => (window as unknown as { __programs: number }).__programs)).toBe(3);
  });

  test("a mount scrolled in while its scene is still being built keeps its fallback and gets no data-ready until the build completes", async ({ page }) => {
    test.setTimeout(45_000);
    await governorOff(page);
    // Hold the two things that advance a build (idle callbacks and animation frames) behind a gate the
    // test opens, so "the build is still pending" is a state we control rather than a race with the CPU.
    await page.addInitScript(() => {
      const w = window as unknown as { __open: () => void };
      const held: Array<() => void> = [];
      let open = false;
      const idle = window.requestIdleCallback.bind(window);
      const frame = window.requestAnimationFrame.bind(window);
      window.requestIdleCallback = ((cb: IdleRequestCallback, opts?: IdleRequestOptions) => {
        if (open) return idle(cb, opts);
        held.push(() => idle(cb, opts));
        return 1;
      }) as typeof window.requestIdleCallback;
      window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
        if (open) return frame(cb);
        held.push(() => frame(cb));
        return 1;
      }) as typeof window.requestAnimationFrame;
      w.__open = () => {
        open = true;
        for (const release of held.splice(0)) release();
      };
    });
    await page.goto("/", { waitUntil: "load" });
    await tiersSet(page);
    const fallbackOpacity = () => page.locator(`${CEDAR} [data-scene3d-fallback]`).evaluate((el) => getComputedStyle(el).opacity);

    // Straight to the cedar: the engine loads, the canvas is parented into the mount, but no build slice can run.
    await centre(page, CEDAR);
    await expect(page.locator(`${CEDAR} ${CANVAS}`)).toHaveCount(1, { timeout: 10_000 });
    await page.waitForTimeout(600);
    await expect(page.locator(`${CEDAR}[data-ready]`)).toHaveCount(0);
    expect(await fallbackOpacity()).toBe("1");
    await expect(page.locator(`${CEDAR} [data-scene3d-fallback]`)).toBeVisible();

    // The build now proceeds (in frame slices, the mount being on screen) and only then is the mount marked ready.
    await page.evaluate(() => (window as unknown as { __open: () => void }).__open());
    await expect(page.locator(`${CEDAR}[data-ready] ${CANVAS}`)).toBeVisible({ timeout: 10_000 });
    await expect.poll(fallbackOpacity, { timeout: 5_000 }).toBe("0");
  });

  test.describe("phone", () => {
    test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

    test("phones get the 3D scenes at the light tier", async ({ page }) => {
      test.setTimeout(45_000);
      await governorOff(page);
      await page.goto("/", { waitUntil: "load" });
      await tiersSet(page);
      await centre(page, RIDGE);
      await expect(page.locator(`${RIDGE}[data-ready]`)).toHaveAttribute("data-tier", "1", { timeout: 10_000 });
    });
  });

  test("canvas tracks its mount on resize", async ({ page }) => {
    test.setTimeout(45_000);
    await governorOff(page);
    await page.goto("/", { waitUntil: "load" });
    await tiersSet(page);
    await centre(page, RIDGE);
    await expect(page.locator(`${RIDGE}[data-ready] ${CANVAS}`)).toBeVisible({ timeout: 10_000 });
    await page.setViewportSize({ width: 1024, height: 768 });
    await centre(page, RIDGE);
    const measure = () =>
      page.evaluate(
        ({ ridge, canvas }) => {
          const mount = document.querySelector(ridge)!.getBoundingClientRect();
          const el = document.querySelector<HTMLCanvasElement>(canvas)!;
          const box = el.getBoundingClientRect();
          return {
            dw: Math.abs(box.width - mount.width),
            dh: Math.abs(box.height - mount.height),
            dx: Math.abs(box.left - mount.left),
            dy: Math.abs(box.top - mount.top),
            // The backing store follows the box too (ResizeObserver), not just the CSS.
            aspect: Math.abs(el.width / el.height - mount.width / mount.height),
          };
        },
        { ridge: RIDGE, canvas: CANVAS },
      );
    await expect
      .poll(async () => {
        const m = await measure();
        return Math.max(m.dw, m.dh, m.dx, m.dy) <= 1 && m.aspect < 0.02;
      })
      .toBe(true);
  });

  test("engine resumes after bfcache", async ({ page }) => {
    test.setTimeout(60_000);
    await governorOff(page);
    const errors = watchErrors(page);
    await page.goto("/", { waitUntil: "load" });
    await tiersSet(page);
    await centre(page, RIDGE);
    await expect(page.locator(`${RIDGE}[data-ready]`)).toHaveCount(1, { timeout: 20_000 });
    await page.goto("/about/", { waitUntil: "load" });
    await page.goBack({ waitUntil: "load" });
    await tiersSet(page);
    // The browser restores the old scroll position a moment after load; keep re-centring until it settles.
    await expect(async () => {
      await centre(page, RIDGE);
      await expect(page.locator(`${RIDGE}[data-ready] ${CANVAS}`)).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 20_000 });
    expect(errors).toEqual([]);
  });

  test("the canvas keeps data-ready (and the fallback stays faded) when its mount scrolls away and back", async ({ page }) => {
    test.setTimeout(45_000);
    await governorOff(page);
    await page.goto("/", { waitUntil: "load" });
    await tiersSet(page);
    await centre(page, RIDGE);
    await expect(page.locator(`${RIDGE}[data-ready] ${CANVAS}`)).toBeVisible({ timeout: 10_000 });
    const fallbackOpacity = () => page.locator(`${RIDGE} [data-scene3d-fallback]`).evaluate((el) => getComputedStyle(el).opacity);
    await expect.poll(fallbackOpacity, { timeout: 5_000 }).toBe("0"); // the crossfade has finished
    // Fully away (top of the page, the cedar mount far above/below too), without visiting the cedar.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(800);
    await expect(page.locator(`${RIDGE}[data-ready]`)).toHaveCount(1);
    await expect(page.locator(`${RIDGE} ${CANVAS}`)).toHaveCount(1);
    expect(await fallbackOpacity()).toBe("0");
    await centre(page, RIDGE);
    await page.waitForTimeout(300);
    await expect(page.locator(`${RIDGE}[data-ready]`)).toHaveCount(1);
    expect(await fallbackOpacity()).toBe("0");
  });

  // The scattered start cloud must fade out before the canvas edge, never end in a straight clip
  // line: the outermost ring of the cedar mount holds no gold pixel while the points are scattered.
  for (const vp of [
    { width: 1440, height: 900, mobile: false },
    { width: 375, height: 812, mobile: true },
  ]) {
    for (const route of ["/", "/ar/"]) {
      test(`the cedar scatter is not clipped by the canvas edge (${route} ${vp.width}px)`, async ({ browser }) => {
        test.setTimeout(60_000);
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          isMobile: vp.mobile,
          hasTouch: vp.mobile,
        });
        const page = await context.newPage();
        await governorOff(page);
        await page.goto(route, { waitUntil: "load" });
        await tiersSet(page);
        await centre(page, CEDAR);
        await expect(page.locator(`${CEDAR}[data-ready] ${CANVAS}`)).toBeVisible({ timeout: 10_000 });
        for (const progress of [0.05, 0.2, 0.3]) {
          // Scroll so the cedar mount itself is `progress` of the way through the viewport.
          await page.evaluate(
            ([sel, f]) => {
              const r = document.querySelector(sel as string)!.getBoundingClientRect();
              const vh = innerHeight;
              const top = vh - (f as number) * (vh + r.height);
              window.scrollBy({ top: r.top - top, behavior: "instant" });
            },
            [CEDAR, progress],
          );
          await page.waitForTimeout(700);
          const box = await page.locator(CEDAR).boundingBox();
          expect(box).not.toBeNull();
          // Only the part of the mount inside the viewport can be screenshotted; test its edges that are on screen.
          // The phone's sticky Book / WhatsApp / Call bar (gold button) covers the bottom ~100px.
          const visibleBottom = vp.height - (vp.mobile ? 100 : 0);
          if (visibleBottom - Math.max(0, box!.y) < 24) continue; // still below the fold on a phone
          const png = await page.screenshot({
            clip: {
              x: box!.x,
              y: Math.max(0, box!.y),
              width: box!.width,
              height: Math.min(box!.y + box!.height, visibleBottom) - Math.max(0, box!.y),
            },
          });
          const gold = await page.evaluate(
            async ([b64, top, mountH, vh]) => {
              const img = new Image();
              img.src = `data:image/png;base64,${b64}`;
              await img.decode();
              const c = document.createElement("canvas");
              c.width = img.width;
              c.height = img.height;
              const ctx = c.getContext("2d")!;
              ctx.drawImage(img, 0, 0);
              const d = ctx.getImageData(0, 0, c.width, c.height).data;
              const scale = img.width / Math.round(img.width / (window.devicePixelRatio || 1));
              const ring = Math.max(2, Math.round(2 * scale));
              const isGold = (i: number) => d[i] > 150 && d[i + 1] > 115 && d[i + 2] < 95;
              let n = 0;
              const topVisible = (top as number) >= 0; // the mount's real top edge is on screen
              const bottomVisible = (top as number) + (mountH as number) <= (vh as number);
              for (let y = 0; y < c.height; y++) {
                for (let x = 0; x < c.width; x++) {
                  const edge =
                    x < ring || x >= c.width - ring || (topVisible && y < ring) || (bottomVisible && y >= c.height - ring);
                  if (edge && isGold((y * c.width + x) * 4)) n++;
                }
              }
              return n;
            },
            [png.toString("base64"), box!.y, box!.height, visibleBottom],
          );
          expect(gold, `gold pixels on the mount's edge ring at progress ${progress}`).toBe(0);
        }
        await context.close();
      });
    }
  }

  test("context loss falls back to the illustration", async ({ page }) => {
    test.setTimeout(45_000);
    await governorOff(page);
    await page.goto("/", { waitUntil: "load" });
    await tiersSet(page);
    await centre(page, RIDGE);
    await expect(page.locator(`${RIDGE}[data-ready] ${CANVAS}`)).toBeVisible({ timeout: 10_000 });
    await page.evaluate((sel) => {
      const canvas = document.querySelector<HTMLCanvasElement>(sel)!;
      const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as WebGLRenderingContext | null;
      gl!.getExtension("WEBGL_lose_context")!.loseContext();
    }, CANVAS);
    await expect(page.locator(CANVAS)).toHaveCount(0);
    await expect(page.locator(`${RIDGE} [data-scene3d-fallback]`)).toBeVisible();
    await expect(page.locator(`${RIDGE}[data-ready]`)).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem("ctr-3d-off"))).toBe("1");
  });

  test("no WebGL: fallback and no errors", async ({ page }) => {
    test.setTimeout(45_000);
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (/webgl/.test(type)) return null;
        return (real as (...a: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof HTMLCanvasElement.prototype.getContext;
    });
    const requested: string[] = [];
    page.on("request", (r) => requested.push(r.url()));
    const errors = watchErrors(page);
    await page.goto("/", { waitUntil: "load" });
    await expect
      .poll(() => page.locator("[data-scene3d]").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.tier)), { timeout: 10_000 })
      .toEqual(["0", "0"]);
    for (const id of ["#about", RIDGE]) {
      await centre(page, id);
      await page.waitForTimeout(700);
    }
    expect(requested.filter((u) => /scene3d-engine/.test(u))).toEqual([]);
    await expect(page.locator(`${CEDAR} [data-scene3d-fallback]`)).toBeVisible();
    await expect(page.locator(`${RIDGE} [data-scene3d-fallback]`)).toBeVisible();
    await expect(page.locator(CANVAS)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  // Every path that ends a visit at tier 0 after the loader has assigned a tier must set the
  // session flag and leave the illustrations visible (a 2-of-36 run bail in Task 12 had no flag).
  const expectFallbackRemembered = async (page: Page, errors: string[], allowed: RegExp): Promise<void> => {
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem("ctr-3d-off")), { timeout: 15_000 }).toBe("1");
    await expect
      .poll(() => page.locator("[data-scene3d]").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.tier)))
      .toEqual(["0", "0"]);
    await expect(page.locator(CANVAS)).toHaveCount(0);
    await expect(page.locator("[data-scene3d][data-ready]")).toHaveCount(0);
    await expect(page.locator(`${CEDAR} [data-scene3d-fallback]`)).toBeVisible();
    await expect(page.locator(`${RIDGE} [data-scene3d-fallback]`)).toBeVisible();
    expect(errors.filter((e) => !allowed.test(e))).toEqual([]);
  };

  test("a GL context that fails after the probe passed bails with the session flag", async ({ page }) => {
    test.setTimeout(45_000);
    await governorOff(page);
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      let webglCalls = 0;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        // The loader's throwaway probe gets a real context; the engine's Renderer then gets none.
        if (/webgl/.test(type) && ++webglCalls > 1) return null;
        return (real as (...a: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof HTMLCanvasElement.prototype.getContext;
    });
    const errors = watchErrors(page);
    await page.goto("/", { waitUntil: "load" });
    await tiersSet(page);
    await centre(page, "#about");
    await expectFallbackRemembered(page, errors, /unable to create webgl context/);
  });

  test("an engine chunk that fails to load bails with the session flag", async ({ page }) => {
    test.setTimeout(45_000);
    await governorOff(page);
    await page.route(/scene3d-engine/, (route) => route.abort("failed"));
    const errors = watchErrors(page);
    await page.goto("/", { waitUntil: "load" });
    await tiersSet(page);
    await centre(page, "#about");
    await expectFallbackRemembered(page, errors, /Failed to load resource|scene3d-engine/);
  });

  test("a slow device steps down, then falls back", async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb: FrameRequestCallback): number =>
        raf((t) => {
          window.setTimeout(() => cb(t + 40), 40);
        });
    });
    await page.goto("/", { waitUntil: "load" });
    await tiersSet(page);
    await centre(page, RIDGE);
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem("ctr-3d-off")), { timeout: 25_000 }).toBe("1");
    await expect(page.locator(CANVAS)).toHaveCount(0);
    await expect(page.locator(`${RIDGE}[data-ready]`)).toHaveCount(0);
    await expect(page.locator(`${RIDGE} [data-scene3d-fallback]`)).toBeVisible();
  });

  test.describe("Arabic", () => {
    test("/ar/ ridge renders without overflow", async ({ page }) => {
      test.setTimeout(45_000);
      await governorOff(page);
      await page.goto("/ar/", { waitUntil: "load" });
      await tiersSet(page);
      await centre(page, RIDGE);
      await expect(page.locator(`${RIDGE}[data-ready] ${CANVAS}`)).toBeVisible({ timeout: 10_000 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });

  // The h2 sits over the ridge band's sky; with the canvas on, the darkest pixel behind the text
  // must still give the heading colour (cedar-deep) 4.5:1.
  for (const route of ["/", "/ar/"]) {
    test(`the Trails heading keeps 4.5:1 over the live ridge (${route})`, async ({ page }) => {
      test.setTimeout(45_000);
      await governorOff(page);
      await page.goto(route, { waitUntil: "load" });
      await tiersSet(page);
      await centre(page, `${RIDGE}`);
      await expect(page.locator(`${RIDGE}[data-ready] ${CANVAS}`)).toBeVisible({ timeout: 10_000 });
      await page.waitForTimeout(1200); // canvas fade (--dur-3) and the heading reveal settle
      await page.addStyleTag({ content: "#trails h2{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}" });
      const box = await page.locator("#trails h2").boundingBox();
      expect(box).not.toBeNull();
      const png = await page.screenshot({ clip: box! });
      const worst = await page.evaluate(async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        const d = ctx.getImageData(0, 0, c.width, c.height).data;
        const lin = (v: number) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        const text = lum(0x3c, 0x47, 0x10);
        let min = Infinity;
        for (let i = 0; i < d.length; i += 4) {
          const l = lum(d[i], d[i + 1], d[i + 2]);
          min = Math.min(min, (l + 0.05) / (text + 0.05));
        }
        return min;
      }, png.toString("base64"));
      expect(worst, "darkest pixel behind the h2 vs cedar-deep text").toBeGreaterThanOrEqual(4.5);
    });
  }
});

// Whole-page robustness (Phase 10 Task 10): the home page must be complete without JavaScript and
// never overflow sideways in RTL.
test.describe("Home robustness", () => {
  test.describe("no JavaScript", () => {
    test.use({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });

    // Brings a locator on screen (`.defer-render` sections have no layout off-screen), then asserts it
    // is visible and fully opaque (the CSS view() reveals need no script).
    const shows = async (page: Page, selector: string, count: number, label: string) => {
      const loc = page.locator(selector);
      await expect(loc, `${label}: count`).toHaveCount(count);
      for (let i = 0; i < count; i++) {
        const item = loc.nth(i);
        await item.scrollIntoViewIfNeeded();
        await expect(item, `${label} #${i} visible`).toBeVisible();
        await page.waitForTimeout(150);
        const opacity = await item.evaluate((el) => {
          let o = 1;
          for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
          return o;
        });
        expect(opacity, `${label} #${i} opacity`).toBeGreaterThan(0.99);
      }
    };

    test("shows every section's content", async ({ page }) => {
      await page.goto("/");
      // Positive control: scripting really is off (the 3D loader would stamp a data-tier on mounts).
      await page.waitForTimeout(500);
      expect(await page.locator("[data-scene3d][data-tier]").count()).toBe(0);

      // Stats: the final values are in the server HTML.
      const stats = page.locator("[data-stat]");
      await expect(stats).toHaveCount(4);
      // Expected values come from the brief (the JSON can't be imported by Playwright's loader) and
      // the DOM (trail cards); 40 min is the shortest ride, as in the ride-steps test above.
      const facts = JSON.parse(readFileSync(fileURLToPath(new URL("../brief/05_site_facts.json", import.meta.url)), "utf8"));
      const trailCards = await page.locator("#trails [data-trail-card]").count();
      expect(trailCards, "trail cards exist").toBeGreaterThan(0);
      const finals = [facts.reviews_evidence.google_rating.toFixed(1), String(trailCards), String(facts.offerings.trek_days.max), "40"];
      await stats.first().scrollIntoViewIfNeeded();
      for (let i = 0; i < 4; i++) {
        await stats.nth(i).scrollIntoViewIfNeeded();
        await expect(stats.nth(i).locator("[data-count-value]"), `stat ${i} value`).toHaveText(finals[i]);
        await expect(stats.nth(i).locator("[data-count-value]"), `stat ${i} visible`).toBeVisible();
      }
      await shows(page, "#about [data-stagger] > li", 4, "stat tile");

      await shows(page, "#ride-steps ol > li", 4, "ride step");
      await shows(page, "[data-scene3d-fallback]", 2, "scene3d fallback");
      await shows(page, "#groups [data-groups-clip]", 1, "groups clip tile");
      await shows(page, "#groups article", 3, "groups experience tile");
      await shows(page, "#treks [data-trek-marker]", 3, "trek scale marker");
      await shows(page, "#treks [data-trek-seg]", facts.offerings.trek_days.max, "trek scale segment");
    });
  });

  test.describe("Arabic typography", () => {
    test.use({ reducedMotion: "no-preference", viewport: { width: 1440, height: 900 } });

    test("Arabic copy carries no Latin tracking and keeps Arabic line-height", async ({ page }) => {
      await page.goto("/ar/");
      await expect(page.locator('.ctr-hero[data-mode="play"]')).toBeAttached();
      const coords = page.locator(".ctr-hero__coords");
      await expect(coords).toBeVisible();
      expect(await coords.evaluate((el) => getComputedStyle(el).letterSpacing), "hero location tracking").toMatch(/^(normal|0px)$/);
      const ratios = await page.evaluate(() =>
        ["#about blockquote", "#about h2", "#trails h2", "[data-pathway] ul"].map((sel) => {
          const el = document.querySelector<HTMLElement>(sel)!;
          const cs = getComputedStyle(el);
          return { sel, ratio: parseFloat(cs.lineHeight) / parseFloat(cs.fontSize) };
        }),
      );
      for (const { sel, ratio } of ratios) expect(ratio, `${sel} line-height ratio`).toBeGreaterThanOrEqual(1.35);
    });
  });

  test.describe("Arabic overflow", () => {
    test.use({ reducedMotion: "no-preference" });

    for (const viewport of [
      { width: 375, height: 812 },
      { width: 1440, height: 900 },
    ]) {
      test(`/ar/ home has no horizontal overflow at ${viewport.width}px`, async ({ page }) => {
        test.setTimeout(60_000);
        await page.setViewportSize(viewport);
        await page.goto("/ar/");
        await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
        const result = await page.evaluate(async () => {
          const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
          const worst: { y: number; over: number }[] = [];
          let steps = 0;
          for (let y = 0; ; y += 600) {
            window.scrollTo({ top: y, behavior: "instant" });
            await wait(120);
            steps++;
            const over = document.documentElement.scrollWidth - document.documentElement.clientWidth;
            if (over !== 0) worst.push({ y, over });
            if (y >= document.documentElement.scrollHeight - innerHeight) break;
          }
          return { steps, worst };
        });
        expect(result.steps, "walked the page").toBeGreaterThan(5);
        expect(result.worst).toEqual([]);
      });
    }
  });
});
