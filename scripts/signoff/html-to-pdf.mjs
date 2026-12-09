// usage: node scripts/signoff/html-to-pdf.mjs <html from render-pdf-html.py> <out.pdf>
import { chromium } from "@playwright/test";
const [, , inp, out] = process.argv;
const b = await chromium.launch();
const p = await b.newPage();
await p.goto("file://" + inp, { waitUntil: "load" });
await p.pdf({ path: out, format: "A4", printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true, headerTemplate: "<span></span>",
  footerTemplate: '<div style="font-size:7pt;width:100%;text-align:center;color:#596334">Cedars Trail Riding · website sign-off pack · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>' });
await b.close();
