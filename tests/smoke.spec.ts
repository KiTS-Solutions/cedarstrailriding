import { test, expect, type Page, type Route } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// The owner's rides, by id.
const RIDES = (JSON.parse(readFileSync("brief/05_site_facts.json", "utf8")) as { offerings: { trail_rides: { name: string }[] } }).offerings.trail_rides.map(
  ({ name }) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
);

test.describe("Home page", () => {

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

  test("never renders the Tennessee 'Cedars of Lebanon' collision", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("body")).not.toContainText(/tennessee/i);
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
  });

  test("inner pages: solid header with the location/contact strip on desktop", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/groups/");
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
    await page.goto("/ar/groups/");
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

  test("the ride picker lists every ride, Lebanon By Saddle and groups", async ({ page }) => {
    await page.goto("/contact/");
    const options = page.locator('select[name="trail"] option');
    // "Not sure yet" + 12 rides + Lebanon By Saddle + a group ride or event
    await expect(options).toHaveCount(15);
    await expect(options.filter({ hasText: "Mini Trail" })).toHaveCount(1);
    await expect(options.filter({ hasText: "Lebanon By Saddle" })).toHaveCount(1);
    await expect(options.first()).toHaveText("Not sure yet, help me choose");
    await expect(options.first()).toHaveAttribute("value", "");
  });

  const field = (page: Page, name: string) => page.locator(`#booking-form [name="${name}"]`);
  const send = (page: Page) => page.locator('#booking-form button[type="submit"]');
  const later = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  /** Never the real Web3Forms: every test that sends answers for it. Returns the bodies sent. */
  const answer = async (page: Page, reply: (route: Route) => unknown) => {
    const sent: string[] = [];
    await page.route("https://api.web3forms.com/**", (route) => {
      sent.push(route.request().postData() ?? "");
      return reply(route);
    });
    return sent;
  };
  const ok = (route: Route) => route.fulfill({ json: { success: true, message: "Email sent" } });
  /** One field of a multipart body. */
  const value = (body: string, name: string) => body.match(new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]*)`))?.[1];
  const fillIn = async (page: Page) => {
    await field(page, "name").fill("Test Rider");
    await field(page, "phone").fill("+961 70 000 000");
    await field(page, "date").fill(later);
    await field(page, "riders").fill("3");
    await field(page, "consent").check();
  };

  test("asks for six things; the rest waits under Add details", async ({ page }) => {
    await page.goto("/contact/");
    for (const name of ["name", "phone", "trail", "date", "riders", "consent"]) await expect(field(page, name), name).toBeVisible();
    const more = ["email", "experience", "language_preference", "message"];
    for (const name of more) await expect(field(page, name), name).toBeHidden();
    await page.getByText("Add details (optional)").click();
    for (const name of more) await expect(field(page, name), name).toBeVisible();
  });

  for (const prefix of ["", "/ar", "/fr"]) {
    test(`the ride in the address is already chosen (${prefix || "/en"})`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      for (const ride of RIDES) {
        await page.goto(`${prefix}/contact/?ride=${ride}#booking-form`);
        await expect(field(page, "trail").locator("option:checked")).toHaveAttribute("data-ride", ride);
      }
      await page.goto(`${prefix}/contact/?ride=group`);
      await expect(field(page, "trail").locator("option:checked")).toHaveAttribute("data-interest", "group");
      for (const odd of ["nope", "%22%5D", ""]) {
        await page.goto(`${prefix}/contact/?ride=${odd}`);
        await expect(field(page, "trail")).toHaveValue("");
      }
      expect(errors).toEqual([]);
    });
  }

  test("sends every field the owner is used to, with the kind of ride filled in", async ({ page }) => {
    const sent = await answer(page, ok);
    for (const [ride, trail, interest] of [
      ["marj-bisri-trail", "Marj Bisri Trail", "trek"],
      ["private-tours", "Private Tours", "custom"],
      ["wild-pines", "Wild Pines", "trail"],
      ["group", "Group ride or event", "group"],
      ["", "", "unsure"],
    ]) {
      await page.goto(`/fr/contact/?ride=${ride}`);
      await fillIn(page);
      await send(page).click();
      await expect(page.locator("#booking-form [data-sent]")).toBeVisible();
      const body = sent.at(-1)!;
      expect(value(body, "trail")).toBe(trail);
      expect(value(body, "interest")).toBe(interest);
      expect(value(body, "language_preference")).toBe("fr");
      expect(value(body, "riders")).toBe("3");
      expect(value(body, "date")).toBe(later);
      // Not asked, so not answered for them: this used to say "none" (no experience).
      expect(value(body, "experience")).toBe("");
      for (const name of ["access_key", "subject", "from_name", "name", "phone", "email", "message", "consent"]) expect(body, name).toContain(`name="${name}"`);
    }
  });

  test("success: the thank-you replaces the form and takes focus", async ({ page }) => {
    await answer(page, ok);
    await page.goto("/contact/");
    await fillIn(page);
    await send(page).click();
    const thanks = page.locator("#booking-form [data-sent]");
    await expect(thanks).toHaveText("Thanks! We'll be in touch soon to confirm your ride.");
    await expect(thanks).toBeFocused();
    await expect(thanks).toBeInViewport();
    await expect(send(page)).toBeHidden();
    await expect(field(page, "name")).toBeHidden();
  });

  for (const [what, reply] of [
    ["a server error", (r: Route) => r.fulfill({ status: 500, body: "oops" })],
    ["a refusal", (r: Route) => r.fulfill({ json: { success: false, message: "Invalid access key" } })],
    ["no connection", (r: Route) => r.abort("internetdisconnected")],
    ["no answer in 20 seconds", () => undefined],
  ] as const) {
    test(`when sending fails (${what}), it says so, keeps everything and offers WhatsApp`, async ({ page }) => {
      if (what.startsWith("no answer")) await page.clock.install();
      const sent = await answer(page, reply);
      await page.goto("/contact/?ride=wild-pines");
      await fillIn(page);
      // From here only this test moves the clock, however slow the machine is.
      if (what.startsWith("no answer")) await page.clock.pauseAt(Date.now() + 60_000);
      await send(page).click();
      const failed = page.locator("#booking-form [data-failed]");
      if (what.startsWith("no answer")) {
        await expect(send(page)).toHaveText("Sending…");
        await expect.poll(() => sent.length).toBe(1);
        await page.clock.runFor(19_000);
        await expect(failed).toBeHidden();
        await page.clock.runFor(1_500);
      }
      await expect(failed).toContainText("Your request didn't go through. Everything you typed is still here.");
      await expect(failed).toBeFocused();
      await expect(send(page)).toHaveText("Send request");
      await expect(field(page, "name")).toHaveValue("Test Rider");
      await expect(field(page, "phone")).toHaveValue("+961 70 000 000");
      await expect(field(page, "date")).toHaveValue(later);
      await expect(field(page, "consent")).toBeChecked();
      await field(page, "riders").fill("4"); // changed after the failure: the message follows
      const url = new URL((await failed.getByRole("link", { name: "Send it on WhatsApp" }).getAttribute("href"))!);
      expect(url.origin + url.pathname).toBe("https://wa.me/96170211041");
      const text = url.searchParams.get("text")!;
      expect(text).toBe(`Hello Cedars Trail Riding! I'd like to book a ride.\nWhich ride? Wild Pines\nDesired date: ${later}\nNumber of riders: 4\nName: Test Rider`);
      await page.getByText("Add details (optional)").click();
      await field(page, "experience").selectOption("beginner");
      await field(page, "message").fill("Two children, first time");
      const more = new URL((await failed.getByRole("link").getAttribute("href"))!).searchParams.get("text")!;
      expect(more.replace(text, "")).toBe("\nExperience level: Beginner\nMessage: Two children, first time");
      // Trying again works.
      await page.unroute("https://api.web3forms.com/**");
      await answer(page, ok);
      await send(page).click();
      await expect(page.locator("#booking-form [data-sent]")).toBeVisible();
      await expect(failed).toBeHidden();
    });
  }

  test("a wrong email in the closed block opens it and is pointed at", async ({ page }) => {
    const sent = await answer(page, ok);
    await page.goto("/contact/");
    await fillIn(page);
    await page.getByText("Add details (optional)").click();
    await field(page, "email").fill("not-an-email");
    await page.getByText("Add details (optional)").click();
    await expect(field(page, "email")).toBeHidden();
    await send(page).click();
    await expect(field(page, "email")).toBeVisible();
    await expect(field(page, "email")).toBeFocused();
    expect(sent).toHaveLength(0);
  });

  test("sent is sent, also in browsers without the newest abort signals", async ({ page }) => {
    await answer(page, ok);
    await page.addInitScript(() => {
      delete (AbortSignal.prototype as { throwIfAborted?: unknown }).throwIfAborted;
    });
    await page.goto("/contact/");
    await fillIn(page);
    await send(page).click();
    await expect(page.locator("#booking-form [data-sent]")).toBeVisible();
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("the kind of ride is left open, not sent as \"unsure\"", async ({ page }) => {
      await page.goto("/contact/");
      await expect(field(page, "interest")).toHaveValue("");
      await expect(page.locator("#booking-form")).toHaveAttribute("action", "https://api.web3forms.com/submit");
    });
  });

  test("a double click sends once", async ({ page }) => {
    const sent = await answer(page, async (route) => {
      await new Promise((r) => setTimeout(r, 400));
      await ok(route);
    });
    await page.goto("/contact/");
    await fillIn(page);
    await send(page).dblclick();
    await expect(page.locator("#booking-form [data-sent]")).toBeVisible();
    expect(sent).toHaveLength(1);
  });

  test("the date cannot be in the past", async ({ page }) => {
    await page.goto("/contact/");
    await field(page, "date").fill("2020-01-01");
    expect(await field(page, "date").evaluate((el: HTMLInputElement) => el.validity.rangeUnderflow)).toBe(true);
  });

  test("changing language keeps the chosen ride, and the list its filters", async ({ page }) => {
    const change = (lang: string) => page.locator(`header a[hreflang="${lang}"]:visible`).click();
    await page.goto("/contact/?ride=wild-pines#booking-form");
    await change("ar");
    await expect(page).toHaveURL(/\/ar\/contact\/\?ride=wild-pines#booking-form$/);
    await expect(field(page, "trail")).toHaveValue("Wild Pines");
    // A ride picked on the form counts as much as one from the address.
    await field(page, "trail").selectOption("Rocky Trail");
    await change("fr");
    await expect(page).toHaveURL(/\/fr\/contact\/\?ride=rocky-trail#booking-form$/);
    await expect(field(page, "trail")).toHaveValue("Rocky Trail");
    await field(page, "trail").selectOption("Lebanon By Saddle");
    await change("en");
    await expect(field(page, "trail")).toHaveValue("Lebanon By Saddle");
    await field(page, "trail").selectOption("");
    await change("ar");
    await expect(page).toHaveURL(/\/ar\/contact\/#booking-form$/);
    await expect(field(page, "trail")).toHaveValue("");
    await page.goto("/trails/");
    await page.getByRole("radio", { name: "Several days" }).check();
    await change("fr");
    await expect(page).toHaveURL(/\/fr\/trails\/\?time=days$/);
    await expect(page.locator('input[value="days"]')).toBeChecked();
  });
});

test.describe("Prices (owner's list, USD per person)", () => {
  test("the ride list shows the owner's prices and durations", async ({ page }) => {
    await page.goto("/trails/");
    const card = (name: string) => page.locator("[data-ride]").filter({ has: page.getByRole("heading", { name, exact: true }) });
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
    await expect(page.locator('[data-saddle]')).toContainText("First hour $50 · $35 per extra hour");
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
    const price = page.locator("[data-ride]").first().locator(".price bdi");
    await expect(price).toHaveText("$30");
    await expect(price).toHaveAttribute("dir", "ltr");
    await expect(page.locator("[data-ride]").first()).toContainText("للشخص");
    await expect(page.locator("[data-ride]").first()).toContainText("40 دقيقة");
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
    await page.goto("/groups/");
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
    await page.goto("/groups/");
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
    await page.goto("/ar/groups/");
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

  for (const route of ["/treks/"]) {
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
      await page.goto("/groups/");
      const group = page.locator("[data-ambient-video]");
      await group.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      await expect(group).not.toHaveAttribute("src", /.*/);
      await expect(
        page.locator("[data-ambient-poster]"),
      ).toHaveAttribute("src", /ambient-vineyard\.webp$/);
      await expect(page.locator("[data-ambient-poster]")).toBeVisible();
    });

    test("backdrops keep the blurred poster and never draw", async ({ page }) => {
      await page.goto("/treks/");
      await expect(page.locator(".ambient-backdrop img").first()).toBeVisible();
      await page.waitForTimeout(500);
      await expect(page.locator("[data-ambient-backdrop]")).not.toHaveAttribute("data-drawn", /.*/);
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
  const innerPages = ["/treks/", "/groups/", "/horses/", "/about/", "/gallery/", "/faq/", "/contact/", "/privacy/"];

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

  test("trail cards: one per multi-day or private ride, each with a prefilled WhatsApp ask link", async ({ page }) => {
    await page.goto("/treks/");
    const cards = page.locator("[data-trail-card]");
    await expect(cards).toHaveCount(3);
    const href = await cards.filter({ hasText: "Marj Bisri Trail" }).first().getByRole("link", { name: "Ask about this trail" }).getAttribute("href");
    expect(href).toMatch(/^https:\/\/wa\.me\/96170211041\?text=/);
    expect(decodeURIComponent(href!.split("text=")[1])).toContain("Marj Bisri Trail");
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
      for (const el of document.querySelectorAll<HTMLElement>("[data-reveal]")) {
        // A display:none element (e.g. a phone-hidden horse slot) has no box to reveal.
        if ((el as HTMLElement).offsetParent === null && getComputedStyle(el).position !== "fixed") continue;
        el.scrollIntoView({ block: "center", behavior: "instant" });
        await wait(150);
        if (parseFloat(getComputedStyle(el).opacity) < 0.99) stuck.push(`${el.tagName}.${String(el.className).slice(0, 20)}: ${el.textContent?.trim().slice(0, 30)}`);
      }
      return stuck;
    });

  for (const route of ["/about/", "/gallery/", "/ar/about/"]) {
    test(`every revealed element ends fully visible (${route})`, async ({ page }) => {
      await page.goto(route);
      expect(await centerAll(page)).toEqual([]);
    });
  }

  test("reveals start hidden below the fold and run on scroll", async ({ page }) => {
    await page.goto("/about/");
    const opacityAt = (offset: number) =>
      page.evaluate((off) => {
        const h2 = [...document.querySelectorAll<HTMLElement>("[data-reveal]")].find((el) => el.offsetTop > innerHeight * 1.2)!;
        window.scrollTo({ top: h2.getBoundingClientRect().top + window.scrollY - off, behavior: "instant" });
        return new Promise<number>((r) => setTimeout(() => r(parseFloat(getComputedStyle(h2).opacity)), 120));
      }, offset);
    const vh = page.viewportSize()!.height;
    expect(await opacityAt(vh - 3)).toBeLessThan(0.3);
    expect(await opacityAt(vh / 3)).toBe(1);
  });

  test("FAQ answers open one at a time", async ({ page }) => {
    await page.goto("/faq/");
    const items = page.locator("details.faq-item");
    // The reveal still holds a question 28px low for a frame after a jump, and a robot's click can fall
    // in that frame and miss: bring them up the screen and let them settle first.
    await items.nth(0).evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    for (const i of [0, 1]) await expect(items.nth(i)).toHaveCSS("translate", /^(none|0px)$/);
    await items.nth(0).locator("summary").click();
    await items.nth(1).locator("summary").click();
    await expect(items.nth(1)).toHaveAttribute("open", "");
    await expect(items.nth(0)).not.toHaveAttribute("open", "");
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("no scroll-driven animation and no page transitions", async ({ page }) => {
      await page.goto("/about/");
      const state = await page.evaluate(() => ({
        reveal: getComputedStyle(document.querySelector("[data-reveal]")!).animationName,
        headerVT: getComputedStyle(document.getElementById("site-header")!).viewTransitionName,
      }));
      expect(state).toEqual({ reveal: "none", headerVT: "none" });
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
    // Polled: the banner slides in, so an early look can catch it a fraction of a pixel low.
    await expect.poll(async () => (await banner(page).boundingBox())!.y + (await banner(page).boundingBox())!.height - (await bar.boundingBox())!.y).toBeLessThanOrEqual(0);
    expect((await banner(page).boundingBox())!.y).toBeGreaterThanOrEqual(0);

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

  const jpegSize = (jpg: Buffer): [number, number] => {
    let i = 2;
    while (i < jpg.length && !(jpg[i] === 0xff && jpg[i + 1]! >= 0xc0 && jpg[i + 1]! <= 0xc2)) i += 2 + jpg.readUInt16BE(i + 2);
    return [jpg.readUInt16BE(i + 7), jpg.readUInt16BE(i + 5)];
  };

  test("every page has its own title and description, translated, EN titles ≤ 60 chars", async ({ request }) => {
    const seenDesc = new Map<string, string>();
    for (const route of [...ROUTES, ...RIDES.map((id) => `/trails/${id}/`)]) {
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
    expect(jpegSize(readFileSync(fileURLToPath(new URL("../public/og-image.jpg", import.meta.url))))).toEqual([1200, 630]);
  });

  test("every ride page has its own share image, 1200×630, described in the page's language", async ({ request }) => {
    for (const id of RIDES) {
      for (const { code, prefix } of LOCS) {
        const url = `${prefix}/trails/${id}/`;
        const { meta } = await headOf(request, url);
        const image = meta("property", "og:image")[0]!;
        expect(new URL(image).pathname, url).toBe(`/images/share/${id}.jpg`);
        const alt = meta("property", "og:image:alt")[0]!;
        expect(meta("name", "twitter:image:alt"), url).toEqual([alt]);
        if (code === "ar") expect(alt, url).toMatch(/[؀-ۿ]/);
        if (code !== "en") continue;
        const res = await request.get(new URL(image).pathname);
        expect(res.status(), image).toBe(200);
        expect(jpegSize(await res.body()), image).toEqual([1200, 630]);
      }
    }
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

  test("no letter-spacing on Arabic footer headings or the agency credit", async ({ page }) => {
    await page.goto("/ar/");
    const spacing = await page.locator("footer h2, footer summary").evaluateAll((els) =>
      els.map((el) => getComputedStyle(el).letterSpacing),
    );
    expect(spacing.length).toBeGreaterThanOrEqual(5);
    for (const s of spacing) expect(["normal", "0px"]).toContain(s);
  });

  test("each 'Ask about this trail' link names its trail", async ({ page }) => {
    await page.goto("/treks/");
    const asks = page.locator(".trail-card__ask");
    const names = await asks.evaluateAll((els) => els.map((el) => (el.textContent ?? "").replace(/\s+/g, " ").trim()));
    expect(names.length).toBe(3);
    expect(new Set(names).size).toBe(names.length);
    await expect(asks.first()).toHaveAccessibleName(/^Ask about this trail \(.+\)$/);
  });

  test("top bar and phone action bar sit inside landmarks", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/groups/");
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
    for (const url of ["/", "/contact/", "/trails/", "/trails/panoramic-trail/", "/gallery/", "/about/", "/ar/", "/fr/faq/", "/privacy/", "/no-such-page/"]) {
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

  test("the footer defers its rendering", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("footer")).toHaveCSS("content-visibility", "auto");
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
    await page.goto("/treks/");
    const cards = page.locator("[data-trail-card]");
    const n = await cards.count();
    expect(n).toBe(3);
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
    const layers = await page.locator("main *").evaluateAll((els) =>
      els.map((e) => getComputedStyle(e)).filter((c) => c.mixBlendMode !== "normal" || c.filter !== "none" || c.backdropFilter !== "none").length,
    );
    expect(layers).toBe(0);
    expect(await page.locator(".site-header__bar").evaluate((e) => getComputedStyle(e).backdropFilter)).toBe("none");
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

test.describe("Horses, FAQ and contact", () => {
  const readLocale = (locale: "en" | "ar" | "fr"): Record<string, string> =>
    JSON.parse(
      readFileSync(fileURLToPath(new URL(`../src/i18n/locales/${locale}.json`, import.meta.url)), "utf8"),
    );

  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

  for (const [route, locale] of [["/horses/", "en"], ["/ar/horses/", "ar"], ["/fr/horses/", "fr"]] as const) {
    test(`horse placeholders invent nothing (${route})`, async ({ page }) => {
      await page.goto(route);
      const cards = page.locator("[data-horse-card]");
      expect(await cards.count(), "horse cards exist").toBeGreaterThan(0);
      const texts = await cards.evaluateAll((els) =>
        els.filter((el) => (el as HTMLElement).offsetParent !== null).map((el) => (el.textContent ?? "").replace(/\s+/g, " ").trim()),
      );
      expect(texts.length).toBeGreaterThan(0);
      for (const text of texts) expect(text).toBe(readLocale(locale)["horses.comingSoon"]);
      await expect(page.locator("[data-horse-card][data-tilt='plain']").first()).toBeAttached();
    });
  }

  test("focused fields show the gold underline", async ({ page }) => {
    await page.goto("/contact/");
    const field = page.locator("input[name=name]");
    await field.scrollIntoViewIfNeeded();
    expect(await field.evaluate((el) => getComputedStyle(el).backgroundSize)).toMatch(/^0(px|%)/);
    await field.focus();
    await expect.poll(() => field.evaluate((el) => getComputedStyle(el).backgroundSize)).toMatch(/^100%/);
  });

  test("an open FAQ item draws a gold rule", async ({ page }) => {
    await page.goto("/faq/");
    const item = page.locator(".faq-item").first();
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

test.describe("Trail cards", () => {

  test.describe("trail card tilt on inner pages", () => {
    test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

    for (const route of ["/treks/", "/ar/treks/"]) {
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
});

// Phase 10 shared primitives (tilt, stagger, word reveal, count-up, trail thread). The markup is
// mounted on home sections in later tasks: word reveal / count-up / pathway tilt (Task 6), trail
// cards (Task 7), trail thread (Task 9). Every test asserts its locators exist first, so it can't
// pass vacuously on a page that has no primitives yet.
test.describe("Tilt cards", () => {
  test.describe("tilt transitions", () => {
    test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

    test("tilt cards keep their own transitions and add transform", async ({ page }) => {
      await page.goto("/treks/");
      const card = page.locator("[data-trail-card][data-tilt]").first();
      expect(await card.count(), "a trail card is a tilt card").toBeGreaterThan(0);
      const props = await card.evaluate((el) => getComputedStyle(el).transitionProperty.split(",").map((p) => p.trim()));
      expect(props).toContain("transform");
      expect(props).toContain("box-shadow");
    });
  });

  test.describe("coarse pointer", () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } });

    test("coarse pointers get no tilt", async ({ page }) => {
      await page.goto("/treks/");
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
  });
});
