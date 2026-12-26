// The picture WhatsApp and Facebook show when a ride page is shared: the ride's own picture, its name and
// our logo, 1200×630, taken from the built English page so it always matches the site. No price on it:
// shared pictures live on in chats, and prices change. Ride names are the same in every language, so one
// picture serves all three.
//
// Run after changing a ride's picture or name:  npm run build && npm run share-images
import { spawn } from "node:child_process";
import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const PORT = 4397;
const OUT = "public/images/share";
const LIMIT = 300_000;
const rides = readdirSync("dist/trails", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
if (rides.length === 0) throw new Error("No ride pages in dist/trails: run npm run build first.");
mkdirSync(OUT, { recursive: true });

const server = spawn("node", ["scripts/static-server.mjs"], { env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
const browser = await chromium.launch();
try {
  for (let tries = 0; !(await fetch(`http://localhost:${PORT}/`).catch(() => null)); tries++) {
    if (tries > 50) throw new Error(`The page server did not start on port ${PORT}.`);
    await new Promise((ok) => setTimeout(ok, 100));
  }
  await Promise.all(
    rides.map(async (id) => {
      // Reduced motion: the film stays on its poster.
      const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
      await page.goto(`http://localhost:${PORT}/trails/${id}/`, { waitUntil: "load" });
      await page.addStyleTag({
        content: `
          .site-header__bar > div > :not(.site-logo), .site-header__bar::before,
          [data-ride-hero] :is([data-ride-facts], .actions, .film-toggle), [data-consent-banner] { display: none !important }
          .site-header__bar { transform: scale(1.7); transform-origin: 0 0; margin-top: 1rem }
          [data-ride-hero] { --type-lg: min(9.5rem, var(--fit)) !important }`,
      });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(300);
      for (const quality of [84, 76, 68, 60]) {
        const jpg = await page.screenshot({ type: "jpeg", quality });
        if (jpg.length > LIMIT && quality > 60) continue;
        writeFileSync(`${OUT}/${id}.jpg`, jpg);
        break;
      }
      console.log(`${id}: ${Math.round(statSync(`${OUT}/${id}.jpg`).size / 1000)} KB`);
      await page.close();
    }),
  );
} finally {
  await browser.close();
  server.kill();
}
