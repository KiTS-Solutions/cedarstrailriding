import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildHtaccess, classifyHeaders, quote, sourceToPattern } from "../../scripts/htaccess.mjs";

const vercel = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"));

test("every global vercel.json header reaches the root .htaccess unchanged", () => {
  const { root } = buildHtaccess(vercel);
  const global = vercel.headers.find((h: { source: string }) => h.source === "/(.*)").headers;
  assert.ok(global.length >= 5);
  for (const h of global) {
    assert.ok(root.includes(`Header always set ${h.key} ${quote(h.value)}`), `missing ${h.key}`);
  }
});

test("the CSP is copied byte for byte", () => {
  const csp = vercel.headers
    .flatMap((b: { headers: { key: string; value: string }[] }) => b.headers)
    .find((h: { key: string }) => h.key === "Content-Security-Policy").value;
  assert.ok(buildHtaccess(vercel).root.includes(`Content-Security-Policy "${csp}"`));
});

test("folder cache rules become per-folder files", () => {
  const { folders } = buildHtaccess(vercel);
  assert.match(folders._astro, /Header set Cache-Control "public, max-age=31536000, immutable"/);
  assert.match(folders.images, /Cache-Control "public, max-age=2592000/);
});

test("every vercel.json redirect becomes an absolute https 301", () => {
  const { root } = buildHtaccess(vercel);
  for (const r of vercel.redirects) {
    assert.ok(root.includes(`RewriteRule ${sourceToPattern(r.source)} https://%{HTTP_HOST}${r.destination} [R=301,L]`), r.source);
  }
});

test("noindex only on request", () => {
  assert.ok(!buildHtaccess(vercel).root.includes("X-Robots-Tag"));
  assert.ok(buildHtaccess(vercel, { noindex: true }).root.includes('X-Robots-Tag "noindex, nofollow"'));
});

test("patterns and quoting", () => {
  assert.equal(sourceToPattern("/sample-page/"), "^sample-page/$");
  assert.equal(sourceToPattern("/a.b"), "^a\\.b$");
  assert.throws(() => sourceToPattern("/blog/:slug"));
  assert.equal(quote('a "b"'), '"a \\"b\\""');
});

test("unknown header sources fail loudly instead of being dropped", () => {
  assert.throws(() => classifyHeaders([{ source: "/x/:id", headers: [] }]));
});
