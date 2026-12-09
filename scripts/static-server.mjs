// Minimal static file server for dist/, used by Playwright's webServer.
//
// `astro preview` in this Astro version always detaches into a managed background
// process (see `astro preview status/stop/logs`) rather than blocking in the
// foreground, which breaks Playwright's webServer contract (it expects the launched
// process to keep running until Playwright stops it). This tiny server sidesteps
// that by just serving the already-built dist/ folder in the foreground.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("../", import.meta.url));
const port = Number(process.env.PORT ?? 4321);
// Optional second site: CONSENT_PORT serves dist-consent/ (the build with dummy analytics IDs,
// see `npm run build:consent` and the "consent" Playwright project).
const consentPort = process.env.CONSENT_PORT ? Number(process.env.CONSENT_PORT) : undefined;

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".mp4": "video/mp4",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json",
};

async function resolveFile(root, pathname) {
  let filePath = join(root, pathname);
  try {
    const stats = await stat(filePath);
    if (stats.isDirectory()) filePath = join(filePath, "index.html");
  } catch {
    if (!extname(filePath)) filePath = `${filePath}.html`;
  }
  return filePath;
}

function serve(root, listenPort) {
  const server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url ?? "/", "http://localhost").pathname);
      const filePath = await resolveFile(root, pathname);
      const data = await readFile(filePath);
      const type = CONTENT_TYPES[extname(filePath)] ?? "application/octet-stream";
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
      if (range) {
        const start = range[1] === "" ? 0 : Number(range[1]);
        const end = range[2] === "" ? data.length - 1 : Math.min(Number(range[2]), data.length - 1);
        res.writeHead(206, {
          "Content-Type": type,
          "Accept-Ranges": "bytes",
          "Content-Range": `bytes ${start}-${end}/${data.length}`,
          "Content-Length": end - start + 1,
        });
        res.end(data.subarray(start, end + 1));
        return;
      }
      res.writeHead(200, { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Length": data.length });
      res.end(data);
    } catch {
      // Like Vercel and GitHub Pages: any miss gets the site's root 404.html, with a 404 status.
      try {
        const page = await readFile(join(root, "404.html"));
        res.writeHead(404, { "Content-Type": CONTENT_TYPES[".html"], "Content-Length": page.length });
        res.end(page);
      } catch {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("Not found");
      }
    }
  });
  server.listen(listenPort, () => {
    console.log(`Static preview server running at http://localhost:${listenPort} (${root})`);
  });
}

serve(join(repoRoot, "dist"), port);
if (consentPort) serve(join(repoRoot, "dist-consent"), consentPort);
