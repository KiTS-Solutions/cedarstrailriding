import { test, expect } from "@playwright/test";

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
