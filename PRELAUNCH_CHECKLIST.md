# Pre-launch checklist

The first section is the short list for the next upload. The rest is the full record, by subject.

## Before the "Ride with us" look goes live (2026-12-27)

All pages are built and on the `/v2/` preview. `cedarstrailriding.com` still shows the December version.

**The owner**
- [ ] Approves the recognisable people: the waving rider and the pine-path riders and guides (homepage), the
      riders on Wild Pines, Pines-Wild Pines, Private Tours and on top of `/trails/`, and the new page tops
      (most of all `/faq/`, `/horses/` and `/about/`).
- [ ] Says whether the north-to-south crossing was finished, and its route south of the Cedars.
- [ ] Accepts pictures that are not always of that exact ride, or sends one per ride.
- [ ] Sends: the level of 8 rides, the length of Barouk Cedars Trail and North to South, the minimum age
      (the FAQ says "Minimum age to confirm"), deposit and cancellation terms.
- [ ] Approves the privacy policy, and confirms the 3 TripAdvisor photos are his to use.

**KiTS**
- [ ] A native speaker reads the new Arabic and French (`src/i18n/REVIEW_NOTES.md`, entries from 2026-12-26 on).
- [ ] A real iPhone (also in low-power mode) and a mid-range Android: films, crossing, gallery, form. In Arabic,
      check how "send to a friend" reads in WhatsApp.
- [ ] One real booking from the staging site arrives in the owner's inbox (tests never send one).
- [ ] The Titan mailbox was renewed: it expires on 2026-12-27 (`docs/launch-log.md`), and bookings land there.
- [ ] Optional: `PUBLIC_META_PIXEL_ID`, `PUBLIC_TURNSTILE_SITE_KEY`.
- [ ] Upload to staging, then live (`docs/HOSTING_HOSTGATOR.md`), then Lighthouse, Rich Results test and the
      cookie banner on the live address.
- [ ] Copy the 150 MB master `horse-hero-v2/horse-lebflag.MOV` somewhere safe: this disk has the only one.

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
- [ ] Horse names + personalities + portrait photos — the Horses page shows one picture
      and one sentence until they arrive.
- [ ] Per-trail duration/distance/group size/age & weight limits (see also the ride pages item below).
- [ ] Multi-day trek logistics: sleeping arrangements, meals, luggage transport, guide ratio.
- [ ] Seasonality table (which trails run which months).
- [x] Brand-family footer logos — resolved this session: 4 logos received (Cedars Trail Riding,
      Cedars Xtreme, Cedars Cycling, Cedars Outdoors), now rendered in the footer strip
      (`src/components/Footer.astro`, sourced from `public/images/brand/`). **Still needed:**
      confirm this is the complete list, and get the URL/Instagram handle for Cedars Cycling and
      Cedars Outdoors (currently shown unlinked — see
      `brief/05_site_facts.json` → `build_decisions.brand_family_footer`).
- [ ] Team photos/names (guide "Robin" is the only confirmed name so far).
- [ ] Optional: photos per ride, and of groups and company days, to replace the representative frames
      (`brief/15_media_asset_list.md` has the shot list).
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
- [ ] Confirm usage rights for the 3 TripAdvisor photos currently live in the gallery
      (`public/images/gallery/`, sourced from `brief/assets/`) — see `brief/07_image_assets.md`
      section A. Assumed to belong to the client but not yet confirmed in writing. Asked in the
      sign-off pack, `docs/OWNER_SIGNOFF.md` item 5.10.
- [x] AR/FR translations approved 2026-10-01 (all strings in the locale files). Original note: MT-quality drafts from
      `brief/12_translation_pack.md`, plus a handful of build-added strings noted in
      `src/i18n/REVIEW_NOTES.md`. Any key not present in `src/i18n/locales/{ar,fr}.json`
      currently falls back to English by design — extend those files as translations are approved.

## Films and loading speed
- [x] Real CTR footage — 2026-10-01: the v2 hero and ambient loops now use the
      client's own vertical footage (`horse-hero-v2/horse-lebflag.MOV`, since 2026-12-26 cut by
      `scripts/encode-ride.sh`). The AI clip is no longer in the site
      (git tag `hero-v1`). The homepage films are now `src/data/rideMedia.ts` (2026-12-26).
- [x] Footage rights: settled 2026-12-09, all footage and photos are CTR's own and free to use (no
      written rider consent required; a courtesy word with recognisable riders is optional, see
      `docs/SETUP_WALKTHROUGH.md` § 11 item 17).
- [x] Footage location: settled 2026-12-09, it does not need to be stated or confirmed per clip.
- [ ] Keep the 150 MB master `horse-hero-v2/horse-lebflag.MOV` somewhere durable — it is
      git-ignored (over GitHub's 100 MB limit) and is the only source for re-encoding v2.
- [x] AR/FR hero translations (`hero.*`, `hero.v2.*`, `loader.*`) — approved 2026-10-01.
- [ ] Lighthouse on the live address after the upload (LCP < 2.5 s, CLS < 0.1). Local numbers of the current
      look are in `docs/redesign/PLAN.md` § "Ride with us"; the history of the earlier hero is in git.
- [x] Site-wide LCP work — resolved 2026-09-20: cause was oversized eager brand logos (~545 KB -> ~50 KB after resize, lazy footer images, width/height). Local Lighthouse mobile LCP now 1.8 s `/`, 1.8 s `/ar/`, 2.0 s `/fr/`, 1.3 s `/faq/`; re-verify on the Vercel build. (Original note: render-blocking CSS/fonts and a preload of
      the LCP poster in the `BaseLayout` head. The hero is not the cause (hero-free `/faq/` control
      measures the same mobile LCP.)

## Technical QA before going live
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

## Mobile UX (2026-09-20 pass)
- [x] Sticky bottom WhatsApp/Call bar (mobile), compact collapsible menu, 44px tap targets, booking-form input hints (autocomplete/inputmode/+961 placeholder), LTR phone numbers in AR, theme-color + viewport-fit.
- [x] `nav.menu` AR/FR label — approved 2026-10-01.
- [x] Favicon/apple-touch-icon/manifest icons generated from the CTR badge (replaced the default Astro favicon); hero small text raised to 13px.

## i18n completeness (2026-09-20)
- [x] All 142 EN keys now exist in AR and FR (46 + trail descriptors/durations added as drafts; no more silent English fallback on `/ar/` and `/fr/`).
- [x] AR/FR review of all newly added strings — approved 2026-10-01 (listed in `src/i18n/REVIEW_NOTES.md`).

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
