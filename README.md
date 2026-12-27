# Cedars Trail Riding — website

Trilingual (EN default · AR RTL at `/ar/` · FR at `/fr/`) static marketing site for Cedars
Trail Riding (CTR), an eco-equestrian tourism operator in Samqaniyeh, Beiteddine (Shouf,
Lebanon). Built with [Astro](https://astro.build) + Tailwind CSS, no backend, hosted as a
static site on HostGator (live at https://cedarstrailriding.com since 2026-12-15).

The full research/content brief this site is built from lives in [`brief/`](./brief) — see
`brief/README.md` and `brief/HANDOFF.md` for the original spec, and
[`CLAUDE.md`](./CLAUDE.md) for repo-wide guidance if you're working on this with Claude Code.

## Getting started

```bash
npm install
npm run dev
```

Then open http://localhost:4321.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server with hot reload |
| `npm run build` | Static build to `dist/` (all 3 locales) |
| `npm run preview` | Preview the production build (`astro preview` — see note below) |
| `npm run check` | TypeScript / Astro diagnostics (`astro check`) |
| `npm run test:unit` | Unit tests (`tests/unit/*.test.ts`, `node --test`) |
| `npm run test:e2e` | Playwright smoke tests against a freshly built site |
| `npm run check:media` | Checks that every film and picture exists and fits its size limit, that the homepage films stay under 12 MB (wide) and 5 MB (phone), and that no gallery photo appears twice |

**Note on `astro preview`:** in this Astro version, `astro preview` (and `astro dev`) detach
into a managed background process rather than blocking in the foreground — check status with
`astro preview status` / stop with `astro preview stop`. Playwright's tests don't use this;
they serve `dist/` directly via `scripts/static-server.mjs` (a tiny foreground static server)
so the test run behaves predictably in CI.

## Environment variables

Copy `.env.example` to `.env` and fill in credentials as they become available. Every
integration below is optional at build time — the site works correctly with none of them set:

| Variable | Purpose | Where to get it |
|---|---|---|
| `PUBLIC_WEB3FORMS_ACCESS_KEY` | Booking form submission (`/contact/`) | https://web3forms.com |
| `PUBLIC_GA4_ID` | Google Analytics 4 | GA4 property settings |
| `PUBLIC_META_PIXEL_ID` | Meta Pixel | Meta Events Manager |
| `PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile bot protection on the booking form | Cloudflare dashboard |

Without `PUBLIC_WEB3FORMS_ACCESS_KEY`, the booking form shows a notice in dev mode; in a build, sending
fails with the normal message and the visitor is offered WhatsApp.

## Project structure

```
src/
  data/          Typed data modules (trails, crossing, FAQ, gallery, film and picture lists,
                 JSON-LD builders) — sourced from brief/05_site_facts.json, the canonical spec.
  i18n/          Locale dictionaries (en/ar/fr) + the t() translation helper and route helpers.
  layouts/       BaseLayout.astro — head/meta/OG/JSON-LD, header, footer, lang+dir per locale.
  components/    Reusable UI: Header, Footer, page top, photo viewer, FAQ accordion, booking form,
                 etc. ride/ holds the homepage chapters and what the ride pages share.
  sections/      Full page bodies (e.g. HomeSection.astro), shared across the en/ar/fr route
                 files so content logic lives in one place per page.
  pages/         Thin per-locale route files: src/pages/trails/index.astro (en),
                 src/pages/ar/trails/index.astro, src/pages/fr/trails/index.astro, etc.
  scripts/       Client scripts. ride/ drives the homepage, ride pages, ride list and gallery (see below);
                 booking.ts drives the form.
```

## Homepage

"Ride with us": six full-screen chapters built from CTR's own footage, in `src/components/ride/`
(design: `docs/superpowers/specs/2026-12-26-ride-with-us-design.md`).

| Chapter | Link | What happens |
|---|---|---|
| Opening | top | Film, headline, one button |
| Crew | `#about` | Wide screens: scrolling pulls the camera away from a waving rider. Phones: the film plays |
| Ride | | Pines, river, ridge, snow, each covering the last |
| Crossing | `#treks` | Scrolling rides the north-to-south route on a map of Lebanon |
| Your turn | `#trails` | First time, I ride, or a group: rides with length, level and price |
| Sunset | `#contact` | Book, or send the page to a friend on WhatsApp |

- **Without films** (reduced motion, Save-Data, refused autoplay, a failed download) the posters stay
  and every word is still there. Without JavaScript the crossing is a finished map and the choices open.
- **Films:** `scripts/encode-ride.sh <folder with the drone masters>` writes `public/images/ride/`. The
  masters are the client's and are not in the repo. `npm run check:media` checks the result.
- **Tests** build and serve `dist/` on port 4399 (override with `PORT=…`), not Astro's 4321, because
  Playwright reuses whatever already answers on its port.
- **Measured 2026-12-26** (Lighthouse, mobile profile, local build, median of 3): performance 100,
  LCP 1.05 s, CLS 0.000. Not yet measured on a real phone.

## Ride pages and booking

- `/trails/` lists every ride, with filters for time and level. A ride whose length or level the owner has
  not given moves to an "ask us" list when a filter needs it.
- `/trails/<ride-id>/` is one ride: picture, facts, price, what is included, rules, other rides, and buttons
  to book, ask on WhatsApp or send to a friend. Facts come from `brief/05_site_facts.json`.
- Pictures: `scripts/encode-ride-pages.sh <folder with the masters> [name…]` writes `public/images/rides/`.
  Share images (what WhatsApp shows): `npm run build && npm run share-images`.
- `/contact/?ride=<ride-id>` (or `?ride=group`) opens the booking form with the ride chosen.

## The other pages

- Every page opens with one sharp picture under its title (`PageTop.astro`; `pagePictures` in
  `src/data/rideMedia.ts` says which, and where its riders are, so tests can keep the title off them).
- `scripts/encode-pages.sh <folder with the masters> [name…]` writes those pictures, the gallery, the three
  pictures of the groups page and the site's share image. Some of them come from the 150 MB
  `horse-hero-v2/horse-lebflag.MOV`, which is git-ignored: keep it with the client's media.
- `/gallery/`: 15 photos (`src/data/gallery.ts`). Each opens full screen; without JavaScript it opens as a file.
- Files under `/images/` are cached for 30 days. When a picture changes after launch, give it a new name.

## Deployment (HostGator)

Full runbook: [`docs/HOSTING_HOSTGATOR.md`](./docs/HOSTING_HOSTGATOR.md).

1. Build with the production IDs set (values in `docs/launch-log.md`):
   `PUBLIC_GA4_ID=G-Z9HSJQKJYR npm run build:hostgator`. If the GA4 ID is missing, the build still
   succeeds but ships without analytics or the consent banner.
2. Upload `dist/` to `public_html/` and run the checks in the runbook (§ 3 and § 5).
3. `vercel.json` is the single source for headers, CSP and redirects; `scripts/htaccess.mjs` turns it
   into `.htaccess` during the build.

## Still open with the client

See [`PRELAUNCH_CHECKLIST.md`](./PRELAUNCH_CHECKLIST.md) — content, translations, and
credentials still owed by the client, per `brief/06_open_questions.md`.
