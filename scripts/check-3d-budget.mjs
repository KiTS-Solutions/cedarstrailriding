// Budget gate for the lazy 3D chunk (Phase 10): OGL + engine + scenes + shaders must gzip to
// <= 51,200 bytes (50 KB). Finds dist/_astro/scene3d-engine*.js, follows its static imports
// transitively, drops every chunk the home page's initial module graph also loads (those are not
// 3D cost), and gzips the rest at level 9. Prints the counted and excluded chunks and the total;
// exits 1 over budget or if a self-check fails. Run after `npm run build`.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const BUDGET = 51_200;
const dist = resolve(fileURLToPath(new URL("../", import.meta.url)), "dist");
const astroDir = join(dist, "_astro");

function fail(msg) {
  console.error(`check-3d-budget: ${msg}`);
  process.exit(1);
}

/**
 * Specifiers of static imports/exports of a JS module, minified or not: `from"./x.js"`,
 * `from "./x.js"`, side-effect `import"./x.js"` / `import "./x.js"`. Dynamic `import("./x.js")` has
 * a parenthesis after `import` and is deliberately not matched (it is a separate lazy chunk).
 */
export function staticSpecifiers(src) {
  const re = /(?:\bfrom|\bimport)\s*["']((?:\.{1,2}\/|\/)[^"']+\.js)["']/g;
  return [...src.matchAll(re)].map((m) => m[1]);
}

// Self-test of the matcher: if the bundler's output style ever stops matching, fail loudly rather
// than silently counting a single file.
{
  const cases = [
    ['import{a as e}from"./m.js";', ["./m.js"]],
    ['import { a } from "./m.js";', ["./m.js"]],
    ['export*from"./m.js";export{x}from"./n.js"', ["./m.js", "./n.js"]],
    ['import"./side.js";', ["./side.js"]],
    ['import "../up.js";', ["../up.js"]],
    ['const x=()=>import("./lazy.js");', []],
    ['import{a}from"/_astro/abs.js"', ["/_astro/abs.js"]],
  ];
  for (const [src, want] of cases) {
    const got = staticSpecifiers(src);
    if (JSON.stringify(got) !== JSON.stringify(want)) fail(`import matcher self-test failed on ${src}: got ${JSON.stringify(got)}`);
  }
}

const rel = (f) => f.slice(dist.length + 1);
/** Resolve a specifier found in `fromFile` (or in dist/index.html when fromFile is null). */
const resolveSpec = (spec, fromFile) => (spec.startsWith("/") ? join(dist, spec) : resolve(dirname(fromFile), spec));

function graph(starts) {
  const seen = new Set();
  const stack = [...starts];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    for (const spec of staticSpecifiers(readFileSync(f, "utf8"))) stack.push(resolveSpec(spec, f));
  }
  return seen;
}

const entries = readdirSync(astroDir).filter((f) => /^scene3d-engine.*\.js$/.test(f));
if (entries.length !== 1) fail(`expected one dist/_astro/scene3d-engine*.js, found ${entries.length}. Run "npm run build" first.`);
const engineFile = join(astroDir, entries[0]);

// The page's initial module graph: external <script type="module" src> and inline module scripts.
const html = readFileSync(join(dist, "index.html"), "utf8");
const initialRoots = [];
for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
  const attrs = m[1];
  if (!/type\s*=\s*["']module["']/.test(attrs)) continue;
  const src = /\bsrc\s*=\s*["']([^"']+)["']/.exec(attrs)?.[1];
  if (src) initialRoots.push(resolveSpec(src.startsWith("/") ? src : `/${src}`, null));
  else for (const spec of staticSpecifiers(m[2])) initialRoots.push(resolveSpec(spec, null));
}
if (initialRoots.length === 0) fail("found no module scripts in dist/index.html: the initial graph is empty, so the exclusion would be meaningless");
const initial = graph(initialRoots);

const reachable = graph([engineFile]);
const counted = [...reachable].filter((f) => !initial.has(f));
const excluded = [...reachable].filter((f) => initial.has(f));

// Self-checks: the engine itself is counted, and every static import of every counted chunk is
// either counted or listed as excluded.
if (!counted.includes(engineFile)) fail("the engine chunk is not counted (it is in the initial graph?)");
for (const f of counted) {
  for (const spec of staticSpecifiers(readFileSync(f, "utf8"))) {
    const dep = resolveSpec(spec, f);
    if (!counted.includes(dep) && !excluded.includes(dep)) fail(`${rel(f)} imports ${rel(dep)}, which is neither counted nor excluded`);
  }
}

let total = 0;
console.log("counted (gzip -9):");
for (const f of counted) {
  const gz = gzipSync(readFileSync(f), { level: 9 }).length;
  total += gz;
  console.log(`  ${String(gz).padStart(6)} B  ${rel(f)}`);
}
console.log("excluded (also in the page's initial module graph):");
if (excluded.length === 0) console.log("  (none)");
for (const f of excluded) console.log(`  ${String(gzipSync(readFileSync(f), { level: 9 }).length).padStart(6)} B  ${rel(f)}`);
console.log(`3D chunk total: ${total} B gzipped (budget ${BUDGET} B, ${counted.length} file${counted.length === 1 ? "" : "s"} counted, ${excluded.length} excluded)`);
if (total > BUDGET) fail("over budget");
