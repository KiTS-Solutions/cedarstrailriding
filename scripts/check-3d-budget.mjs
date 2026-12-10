// Budget gate for the lazy 3D chunk (Phase 10): OGL + engine + scenes + shaders must gzip to
// <= 51,200 bytes (50 KB). Finds dist/_astro/scene3d-engine*.js, follows its relative static
// imports transitively, drops every chunk the home page's initial <script type="module"> graph
// also loads (those are not 3D cost), and gzips the rest at level 9. Prints the total either way;
// exits 1 over budget. Run after `npm run build`.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const BUDGET = 51_200;
const dist = resolve(fileURLToPath(new URL("../", import.meta.url)), "dist");
const astroDir = join(dist, "_astro");

const entries = readdirSync(astroDir).filter((f) => /^scene3d-engine.*\.js$/.test(f));
if (entries.length !== 1) {
  console.error(`check-3d-budget: expected one dist/_astro/scene3d-engine*.js, found ${entries.length}. Run "npm run build" first.`);
  process.exit(1);
}

/** Static `import ... from "./x.js"` / `export ... from "./x.js"` targets (dynamic import() excluded). */
function staticImports(file) {
  const src = readFileSync(file, "utf8");
  const out = new Set();
  const re = /(?:^|[;}\s])(?:import|export)\s*(?:[^'"()]*?\sfrom\s*)?["'](\.{1,2}\/[^"']+\.js)["']/g;
  for (const m of src.matchAll(re)) out.add(resolve(dirname(file), m[1]));
  return out;
}

function graph(start) {
  const seen = new Set();
  const stack = [start];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    for (const dep of staticImports(f)) stack.push(dep);
  }
  return seen;
}

// Chunks the page loads up front: every <script type="module" src> in dist/index.html, plus their static imports.
const html = readFileSync(join(dist, "index.html"), "utf8");
const initial = new Set();
for (const m of html.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g)) {
  for (const f of graph(resolve(dist, m[1].replace(/^\//, "")))) initial.add(f);
}

const files = [...graph(join(astroDir, entries[0]))].filter((f) => !initial.has(f));
let total = 0;
for (const f of files) {
  const gz = gzipSync(readFileSync(f), { level: 9 }).length;
  total += gz;
  console.log(`  ${String(gz).padStart(6)} B  ${f.slice(dist.length + 1)}`);
}
console.log(`3D chunk total: ${total} B gzipped (budget ${BUDGET} B, ${files.length} file${files.length === 1 ? "" : "s"})`);
if (total > BUDGET) {
  console.error("check-3d-budget: over budget");
  process.exit(1);
}
