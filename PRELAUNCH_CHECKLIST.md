# Pre-launch checklist

Everything below is a deliberate placeholder or draft, shipped per the brief's own cadence
("build now with placeholders, swap client data in later turns" — see `brief/HANDOFF.md` §5
and `brief/06_open_questions.md`). None of it blocks development or a staging deploy; all of
it should be resolved before the site goes live publicly.

## Credentials (site won't fully function without these)
- [x] `PUBLIC_WEB3FORMS_ACCESS_KEY` — done 2026-10-02: Web3Forms form created under
      `info@cedarstrailriding.com`; key set as repo variable; test booking from the Pages demo
      arrived in the `admin@` inbox (not spam). Live on production since 2026-12-15.
      Original note: create a free Web3Forms account, get the key. Until set,
      the booking form shows a visible dev-mode notice instead of delivering submissions.
      Register it to `info@cedarstrailriding.com` (HostGator alias forwarding to
      `admin@cedarstrailriding.com` — the key and every booking land in the admin mailbox).
      GitHub Pages demo: set it as repo variable `PUBLIC_WEB3FORMS_ACCESS_KEY` (read by
      `.github/workflows/pages.yml`). Production: set it in the environment for `build:hostgator`.
      After the first live test, check that mailbox's Spam folder and whitelist the Web3Forms
      sender in cPanel -> Spam Filters if needed.
- [x] `PUBLIC_GA4_ID` — done 2026-12-15: `G-Z9HSJQKJYR`, live on production. Consent behaviour (redesign only, Phase 5): with an ID set,
      Google Consent Mode v2 starts all-denied, gtag.js loads, and a consent banner appears; Accept
      grants. No ID = no banner, no scripts.
- [ ] `PUBLIC_META_PIXEL_ID` — Meta Pixel ID. The Pixel script is not loaded at all until the visitor
      accepts in the consent banner (`src/scripts/consent.ts`); declining loads nothing.
- [ ] After setting either ID: check the banner, the footer "Cookie settings" link and `/privacy/` on the
      deployed preview, and confirm in GA4 DebugView / Meta Pixel Helper that nothing fires before Accept.
- [ ] `PUBLIC_TURNSTILE_SITE_KEY` — Cloudflare Turnstile site key (booking form anti-spam;
      the honeypot field works without it, Turnstile is additional).
- [x] HostGator access confirmed for `cedarstrailriding.com` (hosting, DNS and email are all there).

## Content still owed by the client (brief/06_open_questions.md)
- [ ] Founder name, story, founding year — About page currently shows mission copy only.
- [ ] Horse names + personalities + portrait photos — Horses page renders "coming soon" cards.
- [ ] Per-trail duration/distance/group size/age & weight limits (all 6 trails).
- [ ] Multi-day trek logistics: sleeping arrangements, meals, luggage transport, guide ratio.
- [ ] Seasonality table (which trails run which months).
- [ ] Verbatim testimonial approval — current quotes are paraphrased from public reviews
      (`src/data/testimonials.ts`); get sign-off on exact wording and attribution before launch.
- [x] Brand-family footer logos — resolved this session: 4 logos received (Cedars Trail Riding,
      Cedars Xtreme, Cedars Cycling, Cedars Outdoors), now rendered in the footer strip
      (`src/components/Footer.astro`, sourced from `public/images/brand/`). **Still needed:**
      confirm this is the complete list, and get the URL/Instagram handle for Cedars Cycling and
      Cedars Outdoors (currently shown unlinked — see
      `brief/05_site_facts.json` → `build_decisions.brand_family_footer`).
- [ ] Team photos/names (guide "Robin" is the only confirmed name so far).
- [ ] Hero, per-trail, trek, and group/corporate photography — see `brief/07_image_assets.md`
      and `brief/15_media_asset_list.md` for the full shot list; `src/data/gallery.ts` has the
      placeholder slots to fill in.
- [x] Logo file — resolved this session: a genuine transparent logo (`public/images/brand/ctr-logo.webp`)
      is live in the header. **Still needed:** client confirmation that this is the final approved
      version before public launch.
- [x] Header logo treatment — approved 2026-10-01: the header renders the logo split into its mark
      and wordmark (`public/images/brand/ctr-mark.webp` / `ctr-wordmark.webp`, cropped from
      `logo/ctr-1-1-scaled.webp`) so the name stays legible at header size.

## Rights / legal
- [ ] Owner/lawyer review of the privacy policy text (`/privacy/`, EN master in
      `src/i18n/locales/en.json` under `privacy.*`; AR/FR are drafts, see `src/i18n/REVIEW_NOTES.md`).
      Registered legal name to add when known (the policy uses the trade name "Cedars Trail Riding" only).
      Also confirm: hosting provider and email provider wording, the "under 18" guardian rule, and
      whether Lebanon's Law 81/2018 notification duties apply to the business.
- [ ] **Ride pictures are representative, not per ride (updated 2026-12-26).** Every ride page and the ride
      list show frames from CTR's own footage, not necessarily of that ride; each ride page says so. Owner
      to either OK this, swap any frame that misleads (most of all the two palace rides, Barouk Cedars and
      the ones with snowy ridges: Panoramic, North to South, Green Fields), or send one photo per ride.
      How to swap: CLAUDE.md § Ride pages and list.
- [ ] Confirm usage rights for the 3 TripAdvisor photos currently live in the gallery/hero
      (`public/images/gallery/`, sourced from `brief/assets/`) — see `brief/07_image_assets.md`
      section A. Assumed to belong to the client but not yet confirmed in writing. Asked in the
      sign-off pack, `docs/OWNER_SIGNOFF.md` item 5.10.
- [x] AR/FR translations approved 2026-10-01 (all strings in the locale files). Original note: MT-quality drafts from
      `brief/12_translation_pack.md`, plus a handful of build-added strings noted in
      `src/i18n/REVIEW_NOTES.md`. Any key not present in `src/i18n/locales/{ar,fr}.json`
      currently falls back to English by design — extend those files as translations are approved.

## Homepage "Ride with us" (before the new homepage goes live)

- [ ] Owner approves the recognisable people: the waving rider (crew chapter) and the riders and guides
      on the pine path.
- [ ] Owner confirms whether the north-to-south crossing was finished, and its route south of the Cedars.
      Until then the map draws that half as a plan (dashed).
- [ ] A native speaker reads the new Arabic and French (`src/i18n/REVIEW_NOTES.md`), ride pages included.
- [ ] Owner approves the recognisable people on the ride pages (Wild Pines, Pines-Wild Pines, Private Tours,
      and the group on top of `/trails/`).
- [ ] Owner sends the missing facts: level for 8 rides, length for Barouk Cedars Trail and North to South.
      Until then they are left out, and those rides sit in the "ask us" list when a filter needs them.
- [ ] One real booking sent from the staging site and received in the owner's inbox. The form changed in
      stage 2; tests never send a real one.
- [ ] Check on a real iPhone (including low-power mode) and a mid-range Android.

## Hero video
- [x] Real CTR footage — 2026-10-01: the v2 hero and ambient loops now use the
      client's own vertical footage (`horse-hero-v2/horse-lebflag.MOV`, encoded by
      `scripts/encode-hero-v2.sh`). The AI clip is no longer in the site
      (git tag `hero-v1`). The homepage films are now `src/data/rideMedia.ts` (2026-12-26).
- [x] Footage rights: settled 2026-12-09, all footage and photos are CTR's own and free to use (no
      written rider consent required; a courtesy word with recognisable riders is optional, see
      `docs/SETUP_WALKTHROUGH.md` § 11 item 17).
- [x] Footage location: settled 2026-12-09, it does not need to be stated or confirmed per clip.
      (The Act II hero line still says "across the Shouf" about the trails; owner reviews it as
      copy, `docs/OWNER_SIGNOFF.md` item 4.14.)
- [ ] Keep the 150 MB master `horse-hero-v2/horse-lebflag.MOV` somewhere durable — it is
      git-ignored (over GitHub's 100 MB limit) and is the only source for re-encoding v2.
- [ ] Real-device check of the v2 hero (iOS low-power mode refuses autoplay: the poster should show
      instead) and of the ambient loops' play/pause on scroll.
- [ ] v1 fallback only — client sign-off on the hero clip: it is AI-generated ("Powerful Brown Horse Galloping
      Through a Sunlit River in a Forest" by AMRULQAYS, Pixabay id 230717). Re-verify the Pixabay
      Content License / attribution requirements at publish time and decide whether to disclose
      "AI-generated" on the site. Replace with real CTR footage when available
      (`scripts/encode-hero.sh` regenerates all hero assets from a new master; shipped command:
      `DESKTOP_CRF=26 scripts/encode-hero.sh <master.mp4> 0.8 0.05`).
- [x] AR/FR hero translations (`hero.*`, `hero.v2.*`, `loader.*`) — approved 2026-10-01.
- [ ] Client sign-off on the new **EN** hero copy (Act II/III, v2 ridge chapter, loader) — not in
      the brief; see `src/i18n/REVIEW_NOTES.md`.
- [ ] v1 only: phone crop pans 0.8→0.05; at ~2.8 s the portrait crop cuts the horse's head (v2 is
      shot vertically, so no crop).
- [ ] Lighthouse on `/`, `/ar/`, `/fr/` at 375px and 1440px (LCP < 2.5s, CLS < 0.1) — the
      authoritative item, with measured numbers; re-run it at launch on the real (not local) build.
      v2 measured 2026-10-01 (local, uncompressed): mobile LCP 2.25–2.40 s on `/`, `/ar/`, `/fr/` with
      the welcome screen (2.18 s without; v1 on `main` 1.88 s the same day), desktop 0.5–0.58 s,
      CLS 0.000 on all. Passes the budget but with less headroom than v1: if the Vercel run lands
      above 2.5 s, the first levers are dropping the welcome screen on phones or trimming its CSS.
      Measured 2026-09-19 (Lighthouse 13.5.0, local build): mobile simulated-throttling LCP ≈ 3.7 s
      on all three locales and also on `/faq/` (hero-free control 3.68 s), so a site-wide baseline,
      likely render-blocking CSS/fonts; DevTools-throttled LCP for `/` = 2.23 s; desktop LCP ≈ 0.76 s;
      mobile CLS 0.000. Desktop CLS was 0.087 on `/`, `/ar/`, `/fr/` (0.000 on `/faq/`), caused by the
      hero's static→scrub switch pushing the next section out of the first viewport; fixed by making
      the static stage fill the viewport, after which desktop Lighthouse CLS is 0.000 on `/` (3 runs),
      `/ar/` and `/fr/` (desktop LCP 0.76-0.77 s). Action: investigate site-wide critical CSS / font
      loading before launch.
      **Measured 2026-10-01 after the header redesign, on the deployed GitHub Pages demo** (real CDN,
      compressed; Lighthouse 13.5.0, median of 3 runs, welcome screen included on home):
      mobile LCP 1.47 s `/`, 1.50 s `/ar/`, 1.45 s `/fr/`, 0.92 s `/trails/`; desktop LCP 0.30–0.41 s;
      CLS ≤ 0.011 everywhere (0.000 on mobile); TBT ≤ 9 ms. Performance score 94–100. Passes the
      budget with headroom. Still to do: the same run on the Vercel production domain at launch.
      **Re-measured 2026-12-09 after Phases 4–6** (Lighthouse 13.7.0, median of 3 runs each, machine
      lightly loaded). Deployed GitHub Pages preview: mobile LCP 2.14 s `/`, 1.43 s `/ar/`, 2.02 s
      `/fr/`, 1.46 s `/trails/` (worst single run 2.69 s on `/ar/`); desktop 0.37–0.58 s; CLS ≤ 0.031;
      score 99–100. Local `dist/` (uncompressed static server): mobile LCP 3.83 s `/`, 2.93 s `/ar/`,
      2.33 s `/fr/`, 2.10 s `/trails/`; desktop 0.46–0.78 s; CLS ≤ 0.012. Two causes in the local misses:
      on `/` some runs take the autoplaying hero video's first frame, not the poster, as the LCP
      element (bimodal 2.33 / 3.98 s); on `/ar/` the poster is the LCP element every run, delayed
      because the 1.1 MB phone clip (`play-mobile.mp4`) starts downloading at ~150 ms and competes
      with the uncompressed 114 KB HTML, the CSS and the preloaded Arabic fonts for simulated
      bandwidth. With compression on the CDN both stay inside 2.5 s, with less headroom than
      October (1.47 s). If the Vercel run at launch exceeds 2.5 s, first lever:
      start the hero clip after the poster has painted (or after `load`) so the poster stays the LCP.
      **Phase 8 (2026-12-09) — done:** the clip now starts after poster paint + `load` + an idle slot
      (autoplay unchanged on every device), the video layer sits 1 px inside the poster so its first
      frame can no longer replace the poster as the LCP element, the phone clip is re-encoded
      1.18 MB -> 0.70 MB (CRF 34), and IBM Plex Sans Arabic 700 is dropped (renders as 600). Local
      `dist/` now gzip-compressed like production. Re-measured (Lighthouse 13.7.0, median of 3, local):
      mobile LCP 1.73 s `/`, 2.03 s `/ar/`, 1.73 s `/fr/`, 1.58 s `/trails/` (worst run 1.80 s); desktop
      0.36–0.70 s; CLS 0.000; score 99–100. LCP element is the poster on every home run.
      Deployed-preview check after merge found mobile CLS 0.118 on `/` in 2 of 3 runs: a pre-existing
      font-swap shift (Inter's metric-matched fallback is Arial, absent on Android and Linux, so the
      hero chips wrapped to 2 rows in the system font and 3 in Inter). It only shows when first paint
      beats the font, which faster delivery made common. Fixed in PR #30 by stacking the chips one per
      row below 640 px.
      **Deployed preview after #29 + #30** (Lighthouse 13.7.0, median of 3): mobile LCP 1.43 s `/`,
      1.30 s `/ar/`, 1.41 s `/fr/`, 1.43 s `/trails/` (worst run 1.70 s); desktop 0.47–0.60 s; CLS ≤ 0.002
      mobile, ≤ 0.035 desktop; score 95–100. Mobile TBT 136–236 ms (was ~0): with FCP earlier, the
      page's one big initial style/layout task (~300 ms at 4× CPU, the long home DOM) now lands after
      FCP and is counted. A throttled trace shows no long task after the clip starts. Lever if
      needed: a lighter home DOM/CSS.
      **Fixed in PR #32:** home sections + footer use `content-visibility: auto`, so the first layout
      covers ~160 boxes instead of ~1,040. Preview re-measured (median of 3): mobile TBT 20 ms `/`,
      57 ms `/ar/`, 1 ms `/fr/`; LCP 1.58 / 1.41 / 1.58 s; CLS ≤ 0.002; score 99–100. (#32 also fixed
      the hero clip, which #29 had left playing at 1280x720 as a box on wide screens.)
- [ ] Real-device pass: iPhone Safari and a mid-range Android on real mobile data. Check the
      poster→video fade, that the hero autoplays (iOS Low Power Mode refuses autoplay: the poster
      and a Play button should show), and whether the mobile fetch is acceptable (v2 autoplay loop:
      0.7 MB phone since Phase 8 (was 1.2 MB), 2.1 MB desktop panel, 0.5 MB landscape phone; v1 was
      2.37 / 4.68 MB). Not possible from the dev machine — needs a person with the devices.
- [x] Site-wide LCP work — resolved 2026-09-20: cause was oversized eager brand logos (~545 KB -> ~50 KB after resize, lazy footer images, width/height). Local Lighthouse mobile LCP now 1.8 s `/`, 1.8 s `/ar/`, 2.0 s `/fr/`, 1.3 s `/faq/`; re-verify on the Vercel build. (Original note: render-blocking CSS/fonts and a preload of
      the LCP poster in the `BaseLayout` head. The hero is not the cause (hero-free `/faq/` control
      measures the same mobile LCP.)

## Technical QA before going live
- [ ] Re-run Lighthouse once real imagery replaces the placeholders — image weight will change
      the numbers. Targets and current measurements live in the "Hero video" Lighthouse item
      above (this is the launch-time re-run and is NOT done yet).
- [ ] Validate JSON-LD with Google's Rich Results Test (statically validated 2026-09-20; removed aggregateRating, fixed locale breadcrumb URLs) (LocalBusiness/TouristTrip on
      home + contact, FAQPage on `/faq`, BreadcrumbList sitewide). **Run 2026-12-09 on the `/v2/`
      preview:** home = Breadcrumbs, Local business and Organization each "1 valid item", the latter two
      with non-critical (optional-field) warnings — most likely opening hours / street address /
      price range, which stay empty until the owner supplies them; `/faq/` = Breadcrumbs valid (Google
      no longer shows FAQ rich results for most sites, so FAQPage isn't reported). Google flagged the
      crawl itself as failed because the preview is `noindex`. Re-run on the production domain at launch.
      PR #34 added the recommended fields we can source: `priceRange` ("$30–$85", min/max of the
      owner's per-person trail prices), `logo`, and a photo (`og-image.jpg`) as the first `image`.
      Still empty on purpose until the owner supplies them: opening hours, postal code.
- [x] (audited 2026-09-20; fixed contact overflow at 375px and reversed English fallback text; `/ar/trails/` still mostly English, needs Arabic translation) Test every page at `dir="rtl"` (`/ar/...`) for layout mirroring issues.
- [x] Colour contrast — fixed 2026-10-01 (Lighthouse flagged brand-palette pairs site-wide). Added
      text-safe tokens in `global.css` (`gold-bright` on cedar 4.66:1, `gold-deep` on sand 4.73:1,
      `terracotta-deep` on terracotta tints ≥ 4.68:1); `.btn-primary` text is now ink on gold
      (6.57:1, was cedar 4.13:1); `.form-note` ink/70 (5.52:1). Base gold/terracotta unchanged for
      fills, borders and decoration.
- [x] Lighthouse minor items — fixed 2026-10-01: `/trails/` cards are `h2` under the page `h1`
      (`TrailCard headingLevel`); home treks band link now reads "Explore multi-day treks". SEO
      58–66 on the demo is only the deliberate `noindex` (`PUBLIC_NOINDEX` in `pages.yml`);
      production builds don't set it.
- [ ] `npm run check` and `npm run test:e2e` both currently pass — re-run after any content
      swap above.
- [x] `public/og-image.jpg` is CTR's own photo at 1200×630 (Phase 4); Phase 6 added
      `og:image:width/height/type/alt`, `og:locale` (+ alternates) and `og:site_name`. Check the
      preview with Facebook's Sharing Debugger once the production domain is live.
- [x] Per-page titles and meta descriptions in EN/AR/FR (Phase 6, 2026-12-09): every page used the
      home description; now each route has its own (`src/data/pageMeta.ts`, build fails if one is
      missing or untranslated). EN titles ≤ 60 characters. Owner to approve the new copy
      (`src/i18n/REVIEW_NOTES.md`).
- [x] 404 page in EN/AR/FR (Phase 6): root `404.html` (noindex, out of the sitemap) forwards `/ar/…`
      and `/fr/…` misses to `/ar/404/` and `/fr/404/`. On the GitHub Pages preview, misses under
      `/v2/` fall through to v1's root 404 (one Pages site per repo), so view it directly at
      `/cedarstrailriding/v2/404.html`; on Vercel it is served for every missing URL.
- [x] Accessibility fixes from the 2026-12-09 audit (Phase 6): hard-coded English in the footer, the
      language switcher and the nav landmark names; switcher names now contain their visible text
      (WCAG 2.5.3); no letter-spacing on Arabic footer headings or the credit line; trail "Ask about
      this trail" links name their trail for screen readers; home carousels are tab stops only where
      they scroll; top strip and phone action bar are labelled landmarks.
- [ ] Swap the stylized Lebanon outline in `src/components/LebanonMap.astro` (hand-approximated,
      not survey-accurate) for a proper traced map if the client wants pixel-perfect geography.

## Mobile UX (2026-09-20 pass)
- [x] Sticky bottom WhatsApp/Call bar (mobile), compact collapsible menu, 44px tap targets, booking-form input hints (autocomplete/inputmode/+961 placeholder), LTR phone numbers in AR, theme-color + viewport-fit.
- [x] `nav.menu` AR/FR label — approved 2026-10-01.
- [x] Landscape phones (`max-height:500px` + coarse pointer) now get a 1.5 MB 854x480 clip (`ride-compact.mp4`) instead of the 4.68 MB desktop one. Needs real-device check.
- [x] Favicon/apple-touch-icon/manifest icons generated from the CTR badge (replaced the default Astro favicon); hero small text raised to 13px.
- [ ] Still open: hero chips as a scrollable row, real-device test of the sticky bar below the one-screen hero. (2026-10-01: "3g" estimates now get the autoplay hero on the 540p clip; only 2g/Save-Data stay poster-only.)

## i18n completeness (2026-09-20)
- [x] All 142 EN keys now exist in AR and FR (46 + trail descriptors/durations added as drafts; no more silent English fallback on `/ar/` and `/fr/`).
- [x] AR/FR review of all newly added strings — approved 2026-10-01 (listed in `src/i18n/REVIEW_NOTES.md`).
- [ ] Testimonials (`src/data/testimonials.ts`) are English source reviews shown as-is on AR/FR pages (since Phase 6 marked `lang="en"` `dir="ltr"`, so screen readers and RTL layout handle them) — owner to decide: keep them in English, or commission approved translations.

## Hosting (HostGator)
- [x] Live on `cedarstrailriding.com` since 2026-12-15, on the owner's HostGator plan
      (`docs/HOSTING_HOSTGATOR.md`, `docs/launch-log.md`). Vercel is an emergency backup only.
- [x] GitHub repo `KiTS-Solutions/cedarstrailriding` (private); Vercel project `cedarstrailriding` created (team "casio699's projects"), not yet linked to Git or deployed.
- [x] `vercel.json`: trailingSlash, immutable caching for `/_astro/*`, image/icon caching, baseline security headers, and (Phase 8, 2026-12-09) a Content-Security-Policy header covering GA4, the Meta Pixel, Web3Forms, Turnstile, the Google Maps embed and WhatsApp links. `scripts/static-server.mjs` applies `vercel.json`'s headers, so the e2e suite runs under the real policy and fails on any violation (default and consent builds). If a new third-party service is added, add its origin to the CSP or it will be blocked.
- [x] (confirmed 2026-10-02 via the Web3Forms test booking) `info@cedarstrailriding.com` exists in HostGator cPanel as a forwarder to
      `admin@cedarstrailriding.com`, and a test email from an outside address (e.g. Gmail) arrives.
- [x] No DNS record changed at launch. Do **not** touch MX / SPF / DKIM / DMARC, the Search Console
      TXT or the nameservers: any of them can break email or verification.

## Pricing & rider rules (2026-12-04, redesign only)
Source: `brief/18_client_answers_2026-12-04.md`. The owner chose to publish his full price list
(USD, per person). Trails, treks, groups and FAQ now show prices and the rider rules.
- [x] Trail catalogue rebuilt from the owner's list: Pine Trail → Wild Pines, Beit Eddine Trail →
      Beiteddine Palace, Custom Trails → Private Tours (owner-confirmed). Barouk Cedars and Marj
      Bisri kept. New: Mini Trail, Pines-Wild Pines, Green Fields, Mir Amin Palace, North to South.
- [x] Meeting-point pin moved to the Google listing the owner confirmed (`MHQQ+FQ9`, ~250 m north of
      the old coordinates). Used by the contact map, the hero coordinates and the JSON-LD `geo`.
- [ ] Owner still to answer: **deposit/cancellation terms** (his "non-refundable within 72h, 3 months
      credit" is ambiguous; the site only says short rides need a deposit), **weather cancellations**
      (FAQ now says "we'll reschedule with you", with no refund promise), **minimum rider age**
      (`faq.2.a` still says "to confirm"), the **Lebanon By Saddle schedule** link, and the
      ~~**Xtreme / X-treme** spelling~~ (settled 2026-12-09: "Cedars Xtreme").
- [ ] Confirm that "including meals & transportation" applies to the half and full day only. The
      groups page currently shows it that way.
- [ ] Owner review of the new trail descriptions (Mini Trail, Pines-Wild Pines, Green Fields,
      Mir Amin Palace, North to South; EN is new copy) and of all new AR/FR strings
      (`src/i18n/REVIEW_NOTES.md`).
- [ ] `main` (v1) still shows no prices and the old trail list. It only gets them if the redesign
      launches without them landing there separately.
