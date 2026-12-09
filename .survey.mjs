import { chromium } from "@playwright/test";
const b = await chromium.launch();
const S = "/tmp/claude-1000/s/952029090292/scratchpad/survey"; await import("node:fs").then((fs) => fs.mkdirSync(S, { recursive: true }));
for (const r of ["", "trails/", "treks/", "groups/", "about/", "gallery/", "faq/", "contact/", "horses/"]) {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await p.goto("http://localhost:4486/" + r);
  await p.addStyleTag({ content: ".defer-render{content-visibility:visible!important} *{animation:none!important;transition:none!important}" });
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 600) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(80); }
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(500);
  await p.screenshot({ path: `${S}/${r.replace("/", "") || "home"}.png`, fullPage: true });
  await p.close();
}
await b.close();
