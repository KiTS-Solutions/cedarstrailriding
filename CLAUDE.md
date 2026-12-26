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

A trilingual (EN / AR-RTL / FR), 9-page static **Astro** site for Cedars Trail Riding (CTR), an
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
- **Booking:** `src/components/BookingForm.astro` — Web3Forms (`PUBLIC_WEB3FORMS_ACCESS_KEY`) +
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
  sits above it: the brief's trust bar on home, a location/phone/email strip on inner pages
  (desktop only). On home the header overlays the hero (`data-overlay`) — transparent, then
  frosted while scrolling through the hero, solid past it; the hero pads itself by
  `--site-header-h` (global.css), the header's constant layout height. Compact on scroll (desktop
  only, visual only, no layout shift); auto-hides on scroll down below `lg` (off under reduced
  motion). Current page = `aria-current="page"`.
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
  rules; always write against those tokens.
- **Redesign branch:** the 2026-10 UI/UX redesign lives on `redesign/v2` (phase branches PR into
  it, never into `main`); `main` is still the v1 site (tag `v1-baseline`), although production
  has run the redesign since 2026-12-15; merging v2 into `main` is still open. Client preview: GitHub Pages at `/cedarstrailriding/v2/` — `pages.yml` builds `main`
  at the root and `redesign/v2` under `/v2/` on every push to either (keep that workflow identical
  on both branches). Production is HostGator, not Vercel (see Hosting above).
- **Inner page tops:** `src/components/PageBand.astro` on every inner page (breadcrumb, h1, gold rule,
  lead) over a blurred v2 backdrop, with a sharp 9:16 panel on md+ (video loop or still). The clip
  never loads on phones (panel hidden). Footage per page: trails=gallop, treks=ridge, groups=group,
  about/contact=flag; horses/gallery/faq use stills. Swap in client photos via `media.poster`.
- **Trail cards** (`TrailCard.astro`): until per-trail photos exist, each card shows a
  *representative* still from CTR's own footage (`cardStills` in `src/data/trails.ts`, encoded by
  `scripts/encode-card-stills.sh` to `public/images/cards/<id>-{640,960}.webp`, `alt=""`).
  Rider-forward frames where the landscape is incidental — never pick a frame whose subject is a
  place (no town, landmark or mountain vista; a distant ridge behind riders is fine). A trail not in `cardStills`
  falls back to a ridge silhouette drawn from its id. Groups experience cards use the same stills
  (`exp-*`). Horses keep their placeholders until the owner sends horse photos.
- **Hero:** src/components/ScrollHero.astro + src/scripts/{scroll-hero,hero-fx,hero-math}.ts — one-screen autoplaying video loop (acts cross-fade with the footage, pause button, rail jumps) with static fallback; the names predate the switch from scroll-scrubbing. Footage variant is `HERO_VARIANT` in `src/data/heroMedia.ts` (live: **v3**, since phase 4): **v3** = CTR's landscape drone footage as a full-bleed 13 s loop on wide screens (`layout: "bleed"`), with phones in portrait reusing the vertical v2 loop (`/images/hero/v2/play-mobile.mp4`) on the same act timing; **v2** = CTR's vertical footage in a portrait panel on wide screens (`layout: "panel"`, the layout the hero panel tilt/depth code was written for — dormant under v3); **v1** = the old AI-generated landscape clip, kept as a fallback (git tag `hero-v1`). The v2 master (`horse-hero-v2/*.MOV`, git-ignored, ~150 MB) also feeds the `AmbientVideo.astro` / `AmbientBackdrop.astro` loops (the first-visit WelcomeLoader was removed in the redesign) — regenerate everything with `scripts/encode-hero-v2.sh` (v3 clips: `scripts/encode-footage.sh`). See README.md § Hero.
- **Home motion & 3D (Phase 10, `redesign/p10-motion`):** scroll-driven CSS depth/motion
  primitives (`src/scripts/{motion-math,tilt,count-up,ride-steps}.ts`, `TrailThread`, `StarRow`,
  tilt cards, word reveals, count-up stats) plus two decorative WebGL scenes (a cedar and a trail
  ridge) on the home page only. Rules:
  - **Engine:** OGL, lazy chunk `scene3d-engine` (`src/scripts/three-d/`). One `<canvas>` for the
    whole page, reparented between `Scene3D.astro` mounts (`[data-scene3d]`); never one context per
    mount. `Scene3D` server-renders a finished inline SVG (seeded from the same `terrain.ts` /
    `cedar.ts` data the engine uses) — that is the fallback and the no-JS state; it fades out under
    `[data-ready]` once the canvas has drawn, and returns if the engine drops.
  - **Loader gate (`loader.ts`):** nothing 3D is fetched before the hero reaches `data-mode="play"`
    (or 4 s after `load`), and only once a mount's section is within half a viewport. No 3D at all
    for reduced motion, Save-Data, `deviceMemory <= 2`, no WebGL (probed after hero play, not at
    script start), or the session flag below.
  - **Tiers + governor (`quality.ts`):** tier 2 desktop (dpr 1.5, 96x48 terrain, 4,000 cedar points),
    tier 1 coarse pointer or narrow (dpr 1.0, 48x24, 1,500), tier 0 = fallbacks. A frame-time governor
    drops 2 -> 1 -> 0 on sustained slow frames. Every path that ends at tier 0 after a tier was
    assigned (governor bail, context loss, Renderer failure, engine chunk failing to load) sets
    `sessionStorage["ctr-3d-off"]` through `src/scripts/three-d/session-off.ts`, so 3D stays off for
    the rest of the tab session (a chunk-fetch failure included: a deliberate judgement call).
  - **Scene progress is measured on the mount box**, not the closest section (a deliberate deviation
    from the original plan: section progress left the ridge lines at most ~77% drawn and the cedar ~60%
    assembled when centred on a phone).
  - **Idle-sliced builds:** from `start()` the engine builds both scenes in `requestIdleCallback`
    slices (6 ms; `setTimeout` where rIC is missing), nearest mount first, then warms each with a
    1-pixel scissored draw off screen. A mount draws and gets `data-ready` only once its scene is
    complete. Builders are `Steps<T>` generators (`steps.ts`); their output is frozen by sha1 hashes in
    `tests/unit/three-d.test.ts`, so changing seeded geometry means updating those on purpose.
  - **Placement rule:** a canvas is never transparent over a playing `<video>`. It lives only in an
    opaque panel (the cedar panel in About, `bg-cedar-deep`) or in the ridge band (Trails), which has
    no video behind it; no `filter`, `backdrop-filter`, `mix-blend-mode` or pointer-driven gradients
    over video.
  - **Never `overflow-hidden` around `animation-timeline: view()` elements** — it makes a scroll
    container and freezes the timeline at a static mid-state. Use `overflow-clip` (see #treks, #about,
    #horses, testimonials in `HomeSection.astro`).
  - **Animate only** `transform` / `translate` / `scale` / `rotate` / `opacity` (and SVG
    `stroke-dashoffset`); reduced motion shows the finished state and requests no 3D chunk.
  - **Gates:** `npm run check:3d-budget` (after `npm run build`; the lazy chunk must be <= 51,200 B gz,
    currently ~19.6 KB) and `npm run measure:frames` (`scripts/measure-frames.mjs`: scroll smoothness
    at 1440x900 / 375x812 under 4x CPU; fails if no 3D mount ever drew). Measured numbers and the
    open retina/phone caveats are in `docs/redesign/PLAN.md` § Phase 10.
  - **Numbers on screen** (stats row, ride steps) come from `src/data/homeStats.ts`, never from
    locale strings.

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
npm run test:unit    # node:test unit tests for hero-math (tests/unit/)
npm run test:e2e     # Playwright smoke tests (tests/smoke.spec.ts)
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
fields + honeypot. Extend this file rather than starting a second suite for new smoke checks.
Since Phase 10 it also covers the motion/depth layer and the 3D engine: reveals, count-up, tilt cards,
the trail thread, ride steps, the loader gate (no 3D chunk request before hero play or under
reduced motion / Save-Data / `ctr-3d-off`), tier and governor behaviour, fallback fade under
`data-ready`, build-ahead of scenes, plus RTL/overflow checks across the `/ar/` pages. 3D tests run
against software WebGL; under heavy host load a few non-3D reveal/FAQ tests can flake, so rerun the
failing tests alone before treating one as real. `npm run test:unit` also holds the `motion-math`,
terrain/cedar/governor and frozen-geometry-hash tests (`tests/unit/`).
