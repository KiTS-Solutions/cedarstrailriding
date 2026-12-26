# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository state

The redesign is **live on `cedarstrailriding.com`** since 2026-12-15 (HostGator, built from
`redesign/v2`; see `docs/launch-log.md`). `README.md` covers setup and scripts,
`PRELAUNCH_CHECKLIST.md` what the client still owes.

Contents:
- `src/` — the Astro app (data layer, i18n, layouts, components, sections, pages). See
  README.md § Project structure for the shape.
- `brief/` — the original research/build brief (renamed from `cedars-trail-riding/`; numbered
  `.md`/`.json` files + `assets/` with 3 usable photos). Still the source of truth for content —
  read it, don't duplicate its facts elsewhere except through `src/data/siteSettings.ts` and
  `src/i18n/locales/*.json`, which are transcribed from it.
- `image-search/` — raw scraped competitor/reference photos (research artifacts, rights
  unconfirmed — do not ship these in the site; visual reference only).
- `horse-hero/` — the original hero prototype and the 4K master of the v1 fallback clip; not shipped.
- `horse-hero-v2/`, `client/` — git-ignored, on this disk only (150 MB v2 video master; client
  documents). There is no other copy in the repo, so never delete them in a cleanup.

## What this project is

A trilingual (EN / AR-RTL / FR) static **Astro** site for Cedars Trail Riding (CTR), an
eco-equestrian tourism operator in Samqaniyeh, Beiteddine (Shouf, Lebanon). Tailwind CSS, no
backend, hosted on HostGator. Full context: `brief/README.md` and `brief/HANDOFF.md`.

## Where content/facts come from

`brief/05_site_facts.json` is still canonical — `src/data/siteSettings.ts` imports it directly
(don't hardcode brand/contact facts elsewhere). `null` fields there are genuinely unknown; render
"coming soon" states, never invented values. Other brief files worth knowing:

- `brief/09_content_model.md` — data types & page↔entity map (basis for the types in `src/data/*.ts`)
- `brief/10_sitemap_navigation.md` — routes & nav structure (implemented in `src/pages/`)
- `brief/08_homepage_content.md` / `brief/03_messaging_and_copy.md` — EN master copy
- `brief/12_translation_pack.md` — EN/AR/FR strings (transcribed into `src/i18n/locales/*.json`;
  all AR/FR strings approved 2026-10-01; log any string added after that in
  `src/i18n/REVIEW_NOTES.md` for its own review)
- `brief/07_image_assets.md` / `brief/15_media_asset_list.md` — image status (see
  `src/data/gallery.ts` for the placeholder slots still open)
- `brief/06_open_questions.md` — everything still pending from the client (mirrored into
  `PRELAUNCH_CHECKLIST.md`)

## Locked build decisions (do not re-litigate without client input)

- **Stack:** Astro (static output), Tailwind CSS v4, minimal client JS, no backend.
- **Hosting (changed 2026-12-15):** the owner's existing HostGator Hatchling plan (already paid; the
  owner wants no new hosting cost), domain `cedarstrailriding.com`. Launch is a file swap in
  `public_html/` (the old WordPress lives there behind HostGator's CDN), so no DNS change is planned.
  `vercel.json` stays the single source for headers/CSP/redirects; `scripts/htaccess.mjs` turns it into
  `.htaccess` (`npm run build:hostgator` / `build:staging`). Staging:
  `https://website-c4c9b206.vqa.wof.temporary.site/`. Vercel (free, `cedarstrailriding-1714`) is an
  emergency backup only. Runbook: `docs/HOSTING_HOSTGATOR.md`. DNS and email stay at HostGator; never
  touch MX/SPF/DKIM/DMARC, the Search Console TXT, or the nameservers.
- **Languages:** EN default at `/`, AR (RTL) at `/ar/`, FR at `/fr/` via Astro's built-in i18n
  routing (`astro.config.mjs`, `prefixDefaultLocale: false`). All copy goes through
  `src/i18n/locales/{en,ar,fr}.json` + `useTranslations()` — never hardcode English in
  components. Missing AR/FR strings fall back to EN automatically (`src/i18n/index.ts`).
- **Booking:** `src/components/BookingForm.astro` + `src/scripts/booking.ts` — Web3Forms (`PUBLIC_WEB3FORMS_ACCESS_KEY`) +
  honeypot + optional Cloudflare Turnstile (`PUBLIC_TURNSTILE_SITE_KEY`, renders only when set)
  + WhatsApp deep link (`wa.me/96170211041`) + `tel:` click-to-call.
- **Prices (changed 2026-12-04, redesign only):** the owner's full price list is published, in
  USD and per person. This replaces the old "no prices anywhere" rule; `main`/v1 still has no
  prices. Prices live only in `brief/05_site_facts.json` (`offerings.trail_rides[].price_usd`,
  `offerings.pricing`, `offerings.rider_policies`) and reach copy through `src/data/trails.ts`
  (`usd()`, `formatDuration()`, and `{token}` filling via `withPrices()`). Never type a price into a
  locale string or component. Anything without a price renders "Price on request". Source:
  `brief/18_client_answers_2026-12-04.md`. The trail catalogue is grouped by `group`
  (shouf / historical / special / multiday / private); the treks page shows only multiday + private.
- **Analytics:** GA4 + Meta Pixel wired in `src/layouts/BaseLayout.astro`, both env-var driven
  (`PUBLIC_GA4_ID`, `PUBLIC_META_PIXEL_ID`); render tags only when the ID is set. Consent-gated
  (redesign Phase 5): with any ID set, gtag.js and the Pixel load only after Accept ("basic" Consent Mode v2: defaults denied, nothing sent to Google or Meta before a choice), and
  `ConsentBanner.astro` + `src/scripts/consent.ts` handle the choice
  (`localStorage` `ctr-consent-v1`; footer "Cookie settings" reopens it). No ID = no banner. Privacy
  policy at `/privacy/` (`src/data/privacy.ts` + `privacy.*` strings). e2e tagged `@consent` run against
  a second dummy-ID build (`npm run build:consent` -> `dist-consent/`, project "consent").
- **Contact facts** (render exactly, don't paraphrase): phones `+961 70 211 041` /
  `+961 76 004 686` (both WhatsApp-enabled), email `info@cedarstrailriding.com`, location "Samqaniyeh,
  Beiteddine | Shouf District — We operate all over Lebanon," coords `33.6886625, 35.5894906` (owner-confirmed meeting point, MHQQ+FQ9, 2026-12-04; was `33.6864028, 35.5902012`).
- **Header** (`src/components/Header.astro` + `src/scripts/header-scroll.ts`): logo is the
  mark + wordmark split from the original (`siteSettings.logoMarkSrc` / `logoWordmarkSrc`, CSS
  masks tinted by `currentColor`; `dir="ltr"` so the Latin lockup never mirrors). `TopBar.astro`
  (location/phone/email strip) sits above it on inner pages, desktop only; home has none. On home the
  header overlays the opening film (`data-overlay`) and hides on scroll down at every width; on inner
  pages it auto-hides only below `lg`. Compact on scroll (desktop only, no layout shift). Off under
  reduced motion. Current page = `aria-current="page"`.
- **Footer** (`src/components/Footer.astro`): inline SVG outline of Lebanon
  (`src/components/LebanonMap.astro` — stylized/hand-approximated, not survey-accurate) with a
  pin at the base coords, plus a brand-family strip rendering real logos for 4 confirmed brands
  (`siteSettings.brandFamily` — Cedars Trail Riding, Cedars Xtreme, Cedars Cycling, Cedars
  Outdoors; the latter two have no confirmed URL yet, so they render unlinked).
  Below the copyright row sits a collapsed, low-contrast agency credit
  (`src/components/SiteCredit.astro`, data in `src/data/developer.ts` — kept out of the client's
  `05_site_facts.json`). It must stay visually subordinate to the client's brand.
- **Logo:** a real transparent logo is in use (`public/images/brand/ctr-logo.webp`, referenced via
  `siteSettings.logoSrc`) — received directly into the project rather than scraped, since the
  live site is Cloudflare-gated. All 4 brand-family logos live in `public/images/brand/` (served,
  renamed meaningfully); `logo/` at the repo root holds the original as-received files for
  provenance and is otherwise unused by the app.
- **SEO:** per-page title/description keyed by route in `src/data/pageMeta.ts` (BaseLayout throws
  if a route or its locale key is missing; EN titles ≤ 60 chars, "{page} — {meta.brand}"), OG tags
  incl. `og:locale` + alternates and image size/alt, a noindex 404 in each locale (root
  `404.html` forwards `/ar/` and `/fr/` misses to `/ar/404/`, `/fr/404/`), JSON-LD via `src/data/jsonld.ts` (LocalBusiness + TouristTrip
  on home/contact, FAQPage on `/faq`, BreadcrumbList sitewide). `BaseLayout.astro` throws a build
  error if "Tennessee" ever appears in page title/description as a guard against the "Cedars of
  Lebanon" collision (`brief/04_seo_and_audit.md`).
- **CSP + headers:** `vercel.json` carries the security headers and a Content-Security-Policy
  (GA4, Meta Pixel, Web3Forms, Turnstile, Google Maps embed). `scripts/static-server.mjs` applies
  those headers and gzips text, so e2e runs under the real CSP and a smoke test fails on any
  violation. Adding a third-party script, iframe, form target or beacon = add its origin to the CSP.
- **Accessibility:** WCAG AA target, native `<details>` FAQ accordion (keyboard-accessible by
  default), skip-to-content link, `lang`/`dir` set per locale.
- **Fonts:** self-hosted via the Astro Fonts API (`fonts` in `astro.config.mjs`, `<Font>` tags in
  `BaseLayout.astro`, each locale preloads only its own script). Latin: Fraunces (display) + Inter
  (body). Arabic: El Messiri (display) + IBM Plex Sans Arabic (body) — `html[dir="rtl"]` swaps the
  `--font-display` / `--font-body` tokens in `global.css`, so components never need per-locale font
  rules; always write against those tokens. The homepage has its own pair, set in `ride.css`:
  Sofia Sans Extra Condensed + Sofia Sans (Latin), Lalezar + IBM Plex Sans Arabic (Arabic).
- **Redesign branch:** the 2026-10 UI/UX redesign lives on `redesign/v2` (phase branches PR into
  it, never into `main`); `main` is still the v1 site (tag `v1-baseline`), although production
  has run the redesign since 2026-12-15; merging v2 into `main` is still open. Client preview: GitHub Pages at `/cedarstrailriding/v2/` — `pages.yml` builds `main`
  at the root and `redesign/v2` under `/v2/` on every push to either (keep that workflow identical
  on both branches). Production is HostGator, not Vercel (see Hosting above).
- **Inner page tops:** `src/components/PageBand.astro` on every inner page except `/trails/` and the ride pages (breadcrumb, h1, gold rule,
  lead) over a blurred v2 backdrop, with a sharp 9:16 panel on md+ (video loop or still). The clip
  never loads on phones (panel hidden). Footage per page: treks=ridge, groups=group,
  about/contact=flag; horses/gallery/faq use stills. Swap in client photos via `media.poster`.
- **Trail cards** (`TrailCard.astro`, only on `/treks/` now) and the groups experience cards show a
  *representative* still from CTR's own footage (`cardStills` in `src/data/trails.ts`, encoded by
  `scripts/encode-card-stills.sh`, `alt=""`). Horses keep their placeholders until the owner sends photos.
  For every picture of a ride, here and on the ride pages: rider-forward frames where the landscape is
  incidental. Never a frame whose subject is a place (no town, landmark or mountain vista; a distant ridge
  behind riders is fine).
- **Homepage "Ride with us" (2026-12-26, stages 1 and 2 of 3 built):** design
  `docs/superpowers/specs/2026-12-26-ride-with-us-design.md`. Six full-screen chapters listed in
  `HomeSection.astro`, one component each in `src/components/ride/`: `Opening`, `Crew` (`#about`),
  `Ride`, `Crossing` (`#treks`), `YourTurn` (`#trails`), `Sunset` (`#contact`). `/trails/` and the ride pages
  share the look (`look="ride"` on the layout sets `<html data-look="ride">`, which switches
  `src/styles/ride.css` on); the other inner pages keep the earlier one until stage 3.
  Rules:
  - **Type:** `ride-xl/lg/md/body` classes only; sizes are capped by screen height as well as width and
    set per language in `ride.css`. Words never cover a rider, horse, face, town name or the pause
    button: `tests/ride.spec.ts` checks this at 17 sizes in 3 languages. Change copy, then run it.
  - **Films:** `Film.astro` + `scripts/ride/film.ts`. Every film has a poster that is the finished
    fallback (reduced motion, Save-Data, refused autoplay, failed download). At most two play at once,
    nothing below the opening is fetched before the first scroll, and one pause button stills them all.
    Clips come from `scripts/encode-ride.sh`; `npm run check:media` holds the totals (12 MB wide,
    5 MB phone). The crew clips are stored backwards on purpose (see `scrub.ts`).
  - **Pinned scenes** (`scrub.ts`, `crossing.ts`) use `position: sticky` and `scroll-math.ts`; the page
    never takes over scrolling. Their heights live in CSS, so nothing moves when a script starts. Never
    put `overflow: hidden` on an ancestor (use `clip`).
  - **The crossing** (`src/data/crossing.ts`): the line is solid to the Cedars and dashed after, because
    only the first half has been reported. 320 km / 41 days is the plan. Do not redraw it as finished
    without word from the owner. The map is never mirrored in Arabic.
  - **Your turn** (`src/data/yourTurn.ts`) only groups rides; names, lengths, levels and prices come from
    `trails.ts`. `rideHref()` and `bookHref()` there decide where a ride is described and booked.
  - **Numbers on screen** come from data (`homeStats.ts`, `crossing.ts`, `trails.ts`), never from
    locale strings.
- **Ride pages and list (stage 2, 2026-12-26):** plan
  `docs/superpowers/plans/2026-12-26-ride-with-us-stage-2-rides-and-booking.md`.
  - `/trails/<id>/` in three languages: `src/pages/**/trails/[ride].astro` → `RideLayout` + `RideSection`.
    A ride added to `05_site_facts.json` gets its page, but also needs an entry in `ridePictures`
    (`src/data/rideMedia.ts`), pictures (`scripts/encode-ride-pages.sh`: wide, phone, card) and a share
    image (`npm run share-images`, after a build). `npm run check:media` names what is missing.
  - `ridePictures[id].riders` marks where the riders are in each picture; `tests/ride.spec.ts` uses it to
    prove that no word crosses them. New picture = new boxes.
  - No level or length from the owner = not shown, never guessed. `/trails/` filters
    (`src/scripts/ride/filters.ts`) move such rides to an "ask us" list instead of hiding them. The page
    is complete without the script.
  - Booking form: `?ride=<id>` (or `group`) chooses the ride. `interest` is a hidden field filled at submit;
    field names and English values are what the owner's inbox already gets, so do not rename them. Tests
    must intercept `https://api.web3forms.com/**`.
- **Inner-page footage:** `src/data/heroMedia.ts` lists the clips and photos used by `PageBand`,
  `AmbientVideo` and `AmbientBackdrop`. `scripts/encode-hero-v2.sh` (vertical master
  `horse-hero-v2/*.MOV`, git-ignored, ~150 MB) and `scripts/encode-footage.sh` rebuild them; both also
  write `play-*.mp4` files that nothing ships any more (their first frames are the posters), so delete
  those after a run. The old homepage (hero, 3D scenes, OGL) is in git at tag `v2-launch`, local to the
  KiTS machine until pushed.

## Non-negotiables

- Never invent prices (only the owner's list in `05_site_facts.json`), team member names, horse names, or founding dates — render "coming soon" /
  placeholder states instead (see `src/data/horses.ts`, `about.storyPending` key).
- Never reference or use imagery from the Tennessee "Cedars of Lebanon" state park/stables.
- Don't hardcode English strings inside components — route everything through
  `src/i18n/locales/*.json` + `useTranslations()`.
- `image-search/` is competitor/reference research only, not licensed site assets. Only
  `brief/assets/*.jpg` (TripAdvisor photos, copied into `public/images/gallery/`) are in use, and
  only "pending rights confirmation" — see `PRELAUNCH_CHECKLIST.md`.

## Commands

```bash
npm install
npm run dev          # local dev server (astro dev — see note below)
npm run build        # static build to dist/, all 3 locales
npm run check        # astro check (TS strict)
npm run test:unit    # node:test unit tests (tests/unit/)
npm run test:e2e     # Playwright tests (tests/smoke.spec.ts, tests/ride.spec.ts)
npm run check:media  # films, ride pictures and share images exist and fit the size limits
npm run share-images # rebuild public/images/share/ from the built ride pages (run after a build)
```

**`astro dev` / `astro preview` detach into a managed background process** in this Astro
version rather than blocking in the foreground — use `astro dev status` / `astro dev stop` (or
the `preview` equivalents) to manage them. Playwright's tests don't use `astro preview`; they
serve `dist/` via `scripts/static-server.mjs`, a small foreground static server, so `webServer`
behaves predictably. If you manually start `npm run dev` or `npm run preview` in a session,
remember to `astro dev stop` / `astro preview stop` when done — orphaned background instances
otherwise keep holding port 4321.

## Testing conventions

`tests/smoke.spec.ts` covers: home renders, primary nav resolves, no Tennessee text leaks onto
the page, the owner's prices/durations render correctly per locale, `/ar/` is RTL with Arabic nav, `/fr/` renders French nav, the language
switcher preserves the current route across locales, and the booking form has its required
fields + honeypot, the header, consent banner, SEO tags, CSP, and RTL/overflow checks across the
pages. `tests/ride.spec.ts` covers the homepage chapter by chapter (films, pinned scenes, crossing,
ride list, sharing), the ride pages, the filterable list and links between pages, and whole pages (overlaps, sideways scroll, headings, film weight). Extend these two
files rather than starting a third. A test that measures something moving must poll until it settles.
`npm run test:unit` holds the scroll, route and tilt maths (`tests/unit/`).
