// Captures the owner sign-off screenshots (docs/signoff/): every page in EN and AR at 375 and 1440 px,
// full page, reduced motion. Serve dist/ first (npm run build && PORT=4475 npm run preview:static), then:
//   node scripts/signoff/capture-screenshots.mjs http://localhost:4475 <outdir>
import { chromium } from "@playwright/test";
const [, , origin, out] = process.argv;
const PAGES = [
  ["home", "/"], ["trails", "/trails/"], ["treks", "/treks/"], ["groups", "/groups/"], ["horses", "/horses/"],
  ["about", "/about/"], ["gallery", "/gallery/"], ["faq", "/faq/"], ["contact", "/contact/"], ["privacy", "/privacy/"],
];
const browser = await chromium.launch();
for (const width of [375, 1440]) {
  const ctx = await browser.newContext({
    viewport: { width, height: width === 375 ? 812 : 900 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    isMobile: width === 375,
    hasTouch: width === 375,
  });
  for (const loc of ["en", "ar"]) {
    for (const [name, route] of PAGES) {
      const page = await ctx.newPage();
      const url = origin + (loc === "en" ? "" : "/ar") + route;
      await page.goto(url, { waitUntil: "networkidle" });
      // Full-page shots: render the `content-visibility: auto` blocks too, or everything outside
      // the viewport comes out as empty bands.
      await page.addStyleTag({ content: ".defer-render { content-visibility: visible !important; }" });
      // Walk the page so lazy images load, then return to the top.
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < h; y += 600) {
        await page.evaluate((yy) => window.scrollTo(0, yy), y);
        await page.waitForTimeout(60);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      // The contact page's map embed can keep the network busy; a late settle is not fatal.
      await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(400);
      const file = `${out}/${loc}-${name}-${width}.jpg`;
      await page.screenshot({ path: file, fullPage: true, type: "jpeg", quality: 70 });
      console.log(file);
      await page.close();
    }
  }
  await ctx.close();
}
await browser.close();
