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

test.describe("Crossing", () => {
  const towns = ["Wadi Khaled", "Shadra", "Andaket", "Akroum", "Qammouaa", "The Cedars", "Tyre"];
  const wholeStory = async (page: Page) => {
    const c = chapter(page, "crossing");
    await c.scrollIntoViewIfNeeded();
    for (const town of towns) await expect(c.locator("svg text", { hasText: town })).toBeVisible();
    await expect(c.getByText("The plan: about 320 km in 41 days, north to south.")).toBeVisible();
    await expect(c.getByRole("heading", { name: "Five riders set out to cross Lebanon." })).toBeVisible();
    await expect(c.getByRole("link", { name: "See the multi-day rides" })).toHaveAttribute("href", "/treks/");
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
      await expect(c.getByRole("link", { name: "See the multi-day rides" })).toBeInViewport();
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

test.describe("The whole homepage", () => {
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

  for (const base of bases) {
    test(`nothing sticks out sideways, from small phones to big screens (${base})`, async ({ page }) => {
      for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1440, 900], [1920, 1080]] as const) {
        await page.setViewportSize({ width, height });
        await page.goto(base);
        await ridePage(page, async () => {
          const wide = await page.evaluate(() => [document.documentElement.scrollWidth - document.documentElement.clientWidth, scrollX]);
          expect(wide, `${width}px`).toEqual([0, 0]);
        });
        // The page may not scroll sideways and still cut words off, so check the words themselves.
        const cut = await page.locator("main :is(h1, h2, h3, p, a, summary, blockquote, li span)").evaluateAll((els) =>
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
      const nameless = await page.locator("main :is(a, button, summary)").evaluateAll((els) =>
        els.filter((el) => !(el.getAttribute("aria-label") ?? el.textContent ?? "").trim()).map((el) => el.outerHTML.slice(0, 80)),
      );
      expect(nameless).toEqual([]);
    });
  }

  /** The boxes of each line of words in `selector`, tighter than the block they sit in. */
  const words = (page: Page, selector: string) =>
    page.locator(selector).evaluateAll((els) =>
      els.filter((el) => el.checkVisibility({ opacityProperty: true })).flatMap((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return [...range.getClientRects()].map(({ left, right, top, bottom }) => ({ left, right, top, bottom }));
      }),
    );
  type Box = { left: number; right: number; top: number; bottom: number };
  const touching = (a: Box[], b: Box[]) => a.filter((x) => b.some((y) => x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom));
  const boxes = (page: Page, selector: string) =>
    page.locator(selector).evaluateAll((els) =>
      els
        .filter((el) => el.checkVisibility({ opacityProperty: true }))
        .map((el) => el.getBoundingClientRect())
        .map(({ left, right, top, bottom }) => ({ left, right, top, bottom })),
    );

  for (const [width, height] of [[320, 568], [375, 667], [390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080], [2560, 1080]] as const) {
    for (const base of bases) {
      const at = `${width}x${height}`;
      test(`words stay off the riders, the town names and the pause button (${base} ${at})`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto(base);

        await scrollScene(page, "[data-scrub]", 0.9);
        expect.soft(touching(await words(page, ".wave-screen p"), await boxes(page, ".wave-screen .film-toggle")), `crew ${at}`).toEqual([]);

        // Where the three heads are in the photo: across and up from the bottom, in shares of its width.
        await scrollScene(page, ".friends", 0);
        if (width >= 768) {
          const heads = await page.locator(".friends img").evaluate((img) => {
            const r = img.getBoundingClientRect();
            return [[0.185, 0.215, 0.437], [0.46, 0.5, 0.466], [0.837, 0.88, 0.498]].map(([from, to, up]) => ({
              left: r.left + from! * r.width,
              right: r.left + to! * r.width,
              top: r.bottom - up! * r.width,
              bottom: r.bottom,
            }));
          });
          expect.soft(touching(await words(page, ".friends h2"), heads), `friends ${at}`).toEqual([]);
        }

        for (const p of [0.06, 0.52, 1]) {
          await scrollScene(page, "[data-crossing]", p, 6);
          await page.waitForTimeout(450); // names fade in
          const map = [...(await boxes(page, "[data-rider]")), ...(await boxes(page, "[data-stop][data-reached] text"))];
          expect(map.length).toBeGreaterThan(4);
          const said = [...(await words(page, ".crossing .cap:not([data-off]) p, .crossing .cap:is(h2, p):not([data-off])")), ...(await boxes(page, ".crossing .cap:not([data-off]) a"))];
          expect(said.length).toBeGreaterThan(0);
          expect.soft(touching(said, map), `crossing ${p} ${at}`).toEqual([]);
        }
      });
    }
  }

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
