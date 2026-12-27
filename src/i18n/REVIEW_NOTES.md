# Translation review notes

> **All AR/FR translations approved — 2026-10-01.** This covers every string currently in
> `ar.json` / `fr.json`, both the translation-pack transcriptions and the build-added strings
> listed below (the list stays as provenance). Strings added after this date need their own
> review: log them here. Not covered (copy, not translation): client sign-off on the new
> **EN** hero Act II/III and v2 ridge/loader copy (`hero.*`, `hero.v2.*`, `loader.*`).

Most `ar.json` / `fr.json` strings are transcribed verbatim from
`brief/12_translation_pack.md` (client-review drafts, MT-quality per that file).

Strings below were **added by the build** (not present in the translation pack); they were
approved in the same 2026-10-01 pass:

- `form.success` (AR/FR) — the brief's success message promised a 24h WhatsApp reply
  ("Request sent! We'll reply on WhatsApp within 24 hours."). The build shipped a softer,
  no-fixed-SLA version instead (per this session's decision), so the AR/FR wording here is
  a fresh translation of that softer EN string, not from the brief.
- `footer.explore`, `footer.company`, `footer.contact`, `footer.follow`,
  `footer.siteLanguage`, `footer.lebanonMapLabel` (AR/FR) — footer chrome labels have no
  entry in the translation pack; these are straightforward draft translations.
- `home.eyebrow`, `home.trustBar`, `label.ratedGoogle`, `label.languages`,
  `label.operateAllLebanon` (AR/FR) — hero trust-bar/chip microcopy, added so the hero
  doesn't visually mix English fragments into an AR/FR page; draft translations, not from
  the brief.
- `nav.menu`, `nav.close`, `a11y.skip` (AR/FR) — mobile menu button/drawer labels and the
  skip-to-content link, added by the mobile pass; draft translations.
- `hero.*` (AR/FR, all 14 keys) — scroll-hero chapter labels, Act II/III story copy, skip link,
  location caption and scroll cue. Not in the translation pack; fresh draft translations.
  EN Act II/III copy is also new (not in the brief) and needs client sign-off.

Any key NOT present in `ar.json`/`fr.json` at all (e.g. most `about.*`, `treks.*`, gallery
copy) intentionally falls back to English via `useTranslations()` — per the translation
pack's own instruction #3, don't ship broken/half-translated AR or FR. Extend the locale
files as the client approves more translated copy.
- `nav.menu` (AR/FR) — mobile menu label added by the mobile UX pass.
- 46 strings added to AR/FR by the mobile/i18n pass (2026-09-20): home rides/treks/groups cards, trails intro, about, gallery, contact.hours, all form select options + consent/disclaimer, treks/horses placeholders. Draft-quality; needs native review. "REAF"/"Berytech" kept untranslated.
- `trail.<id>.descriptor` for pine/beit-eddine/panoramic/rocky/custom and `trail.<id>.duration` (AR/FR) — drafts.
- `hero.v2.chapter2`, `hero.v2.act2.body`, `loader.welcome`, `loader.skip` (EN/AR/FR, 2026-10-01) —
  v2 hero footage (ridge, not river) and the welcome screen. New EN copy, not in the brief: needs
  client sign-off; AR/FR are drafts. The v1 `hero.chapter2` / `hero.act2.body` ("River") stay for
  the fallback variant.
- `hero.pause`, `hero.play` (EN/AR/FR, 2026-10-01) — accessible labels for the autoplaying
  hero's pause/play button (replaces the removed `hero.scrollCue`). AR/FR are drafts.
- `footer.credit.by`, `footer.credit.pitch`, `footer.credit.whatsapp` (EN/AR/FR, 2026-10-01) — the
  KiTS agency credit in the footer (`SiteCredit.astro`). Agency copy, not client copy; AR/FR are
  drafts.
- `nav.trailsDesc`, `nav.treksDesc`, `nav.groupsDesc`, `nav.aboutDesc`, `nav.galleryDesc`,
  `nav.faqDesc` (EN/AR/FR, 2026-10-01) — one-line descriptions under each item in the mobile menu
  drawer. Trails/treks/groups/about are trimmed from existing brief copy (`home.*CardDesc`,
  positioning) and their existing AR/FR translations; gallery and FAQ lines are new EN copy.
  **Approved 2026-10-01** (EN copy and AR/FR wording) — no further review needed for these six keys.
- `cta.exploreTreks` (EN/AR/FR, 2026-10-01) — replaces the home treks band's generic "Learn more"
  (Lighthouse link-text). Built from the existing `nav.treks` wording; AR/FR are drafts.
- `nav.horsesShort`, `nav.horsesDesc` (EN/AR/FR, 2026-10-02, redesign Phase 1) — Horses added to the
  main nav. `horsesShort` is the compact desktop label (AR/FR reuse the approved `nav.horses`
  wording); `horsesDesc` is the mobile-drawer line, trimmed from the approved `home.horsesIntro`.
  AR/FR `horsesDesc` are drafts.
- Removed 2026-10-02: `loader.welcome`, `loader.skip` (welcome screen dropped in the redesign).
- Redesign Phase 2 (EN/AR/FR, 2026-10-03) — **new EN copy needs client sign-off; all AR/FR are drafts**:
  - `a11y.breadcrumb` (page-band breadcrumb label), `trail.ask`, `trail.askMessage` (per-trail
    WhatsApp prefill, `{trail}` = trail name), `trail.level`, `trail.duration` (screen-reader labels).
  - `about.valuesHeading` + `value.<slug>` ×7 — the brief's value list (05_site_facts.json `values`),
    now translated instead of rendered in English on every locale. "inclusivity" → "Open to everyone",
    "safety" → "Safety first" (EN wording is new).
  - `gallery.soon`, `gallery.alt.*` ×8 — alt text moved from `src/data/gallery.ts` into i18n; the 5
    footage stills are described from the frames themselves.
  - `contact.mapTitle` — the map iframe title was hard-coded English.
  - Rewritten (client-facing leaks): `gallery.intro` (said "More imagery is on the way from the
    client") and `treks.feature.body` (said details were "being finalized with the client").
- **Pricing & rider rules (EN/AR/FR, 2026-12-04, redesign only).** Built from the owner's WhatsApp
  price list and rider rules (`brief/18_client_answers_2026-12-04.md`). **New EN copy needs owner
  sign-off; all AR/FR are drafts.**
  - Added: `duration.*` (AR always uses total minutes, e.g. "90 دقيقة"), `price.*`, `trail.price`,
    `trails.shouf.*`, `trails.historical.*`, `trails.saddle.*` ("Lebanon By Saddle" is kept as the
    owner's English programme name in every locale, like trail names), `trails.more.heading`,
    `treks.priceNote`, `groups.events.*`, `faq.8`–`faq.14` (cost, weight limit, helmet, waiver,
    arrival time, deposit, horse welfare).
  - New trail descriptors: `mini-trail`, `pines-wild-pines`, `green-fields`, `mir-amin-palace`,
    `north-to-south`. Moved from the renamed trails: `wild-pines` (was `pine-trail`),
    `beiteddine-palace` (was `beit-eddine-trail`, reworded), `private-tours` (was `custom-trails`).
    EN `barouk-cedars-trail` / `marj-bisri-trail` added (EN used to come from `trails.ts`).
  - Removed: `trail.pine-trail.descriptor`, `trail.beit-eddine-trail.descriptor`,
    `trail.custom-trails.descriptor`, `trail.custom-trails.duration`.
  - Rewritten: `nav.trailsDesc`, `home.ridesDesc`, `home.heroSub`, `meta.desc` ("1 hour" → "40
    min/minutes"); `faq.6.a` (dropped the refund promise); `form.disclaimer` (no longer says "no
    prices are shown"; mentions the deposit); `home.customNote` / `trails.customNote` (Private
    Tours).
  - Prices are written as "$40" (Latin digits, dollar sign first) in all three locales, as
    Lebanese customers expect. A French reviewer may prefer "40 $".
- **Privacy policy and analytics consent (EN/AR/FR, 2026-12-09, redesign Phase 5).** **New EN copy
  needs owner/lawyer review; all AR/FR are drafts** (formal register, plain language; the AR/FR legal
  terms in particular want a native legal reviewer).
  - Added: `privacy.*` (page: `title`, `lead`, `meta`, `updated`; sections `who`, `collect`, `grounds`,
    `cookies`, `sharing`, `transfers`, `retention`, `rights`, `children`, `changes`, each with `.h`,
    `.p1..` and, for the term lists, `<item>.t` / `<item>.d`), `consent.*` (`title`, `body`, `more`,
    `accept`, `decline`, `open`, `savedGranted`, `savedDenied`), `footer.privacy`, `form.privacy.lead`,
    `form.privacy.link`.
  - `{email}` / `{address}` placeholders in `privacy.*` are expanded from `siteSettings` by
    `RichText.astro`; keep them when editing. The postal address stays in English in every locale
    (same as the footer).
  - Wording to confirm: legal grounds paragraph, "under 18" guardian rule, "nothing loads before Accept" disclosure
    (`privacy.cookies.p2`, rewritten 2026-12-09 when GA4 moved to basic Consent Mode), no stated response deadline for rights requests, "Last updated: 9 December
    2026". AR month is "كانون الأول"; FR uses "Pixel Meta" and "RGPD".

- **Phase 6 QA: per-page metadata, 404, chrome labels (EN/AR/FR, 2026-12-09, redesign only).**
  **New EN copy needs owner sign-off; all AR/FR are drafts.**
  - Added: `meta.brand` (title suffix and `og:site_name`; AR uses the Arabic transliteration already
    used in `contact.mapTitle`), `meta.ogImageAlt` (describes the OG photo; deliberately names no
    place), `meta.<page>.title` and `meta.<page>.desc` for trails, treks, groups, horses, about,
    gallery, faq, contact and notFound (wired per route in `src/data/pageMeta.ts`; privacy keeps
    `privacy.title` / `privacy.meta`), `notFound.eyebrow`, `notFound.heading`, `notFound.body` (404
    pages), `a11y.language` (language switcher group), `a11y.navPrimary` / `a11y.navPrimaryMobile`
    (nav landmark names; EN unchanged, AR/FR were English), `a11y.topBar` (top strip landmark),
    `a11y.quickContact` (phone action bar landmark), `footer.location` (copyright line, was
    hard-coded English).
  - Rewritten: `meta.title` (home title, keyword first and ≤ 60 characters in EN: "Horseback Riding
    in Lebanon — Cedars Trail Riding"; AR/FR follow the same pattern; replaces the 2026-10-01
    approved AR/FR wording).
  - Reused, no new string: the footer positioning line now renders `nav.aboutDesc` (approved) instead
    of the English `brand.positioning` fact.
  - Descriptions mention no prices (prices only reach copy through `src/data/trails.ts`) and, for
    the gallery/OG alt, no filming location. Trek copy names Marj Bisri (1 to 3 days, riverside
    camping) and North to South (Akkar to Tyre) from `05_site_facts.json`.
  - Testimonials stay in the reviewers' English on AR/FR pages, now marked `lang="en"` `dir="ltr"`;
    translating them remains an owner decision (`PRELAUNCH_CHECKLIST.md` § i18n).

- **Phase 9 media fill (2026-12-10, redesign only).** No new strings: the new card stills are
  decorative (`alt=""`, the card heading names the trail or experience).
  - Removed: `gallery.soon` (EN/AR/FR) — the "more from the trails" tile at the end of the gallery
    is now a muted footage loop.

- **2026-12-10 (Phase 10): home stats row and ride steps (EN/AR/FR, redesign only).**
  **New EN copy needs owner sign-off; all AR/FR are drafts.**
  - Stats labels: `home.stats.google`, `home.stats.trails`, `home.stats.trekDays`,
    `home.stats.shortestRide`. The numbers are never in the strings; they come from
    `src/data/homeStats.ts` (Google rating, count of home trails, longest trek in days, shortest ride
    in minutes).
  - Ride steps: `home.steps.heading` and `home.steps.{1,2,3,4}.title` / `.body`. Step 4 body keeps a
    `{shortest}` token, filled at render time with the shortest home ride via `formatDuration()`.
  - Facts claimed in the copy, all already in `05_site_facts.json`: WhatsApp or form booking with a
    reply on availability, routes and pricing; base in Samqaniyeh, Beiteddine and rides across
    Lebanon; free safety gear and horse matched to experience; first-timers and seasoned riders.
  - New fact: `offerings.trek_days` (min 1, river_max 3, max 8) from the social bio ("Trails 1hr to
    8 days", `brief/01_research_findings.md`) and the Marj Bisri trek ("1 to 3 days"). Owner to
    confirm the 8-day maximum is still current.
  - AR/FR to check: AR step 2 "التقِ بنا في الشوف" and step 4 "انطلق"; FR "En selle" (step 4 title),
    "nous chevauchons partout au Liban", "parcours choisis avec soin" (stats label).

- **2026-12-10 (Phase 10): horses ring, testimonials, FAQ/contact polish, trail thread (redesign only).**
  No new strings. The star row, the quote mark, the horse ring, the FAQ rule and the field underline
  are decorative (`aria-hidden`); the rating text is the existing `home.testimonialsSource`, and the
  number behind the star fill is `homeStats.googleRating`.

- **2026-12-13 (site audit, redesign only).** Copy fixes from `docs/redesign/AUDIT-2026-12-13.md`.
  - `chip.feature` EN "Feature" → "Featured" (AR "مميّز" and FR "À la une" already read correctly).
  - `about.credential` (EN/AR/FR): dropped the trailing "(per Berytech)" / "(بحسب Berytech)" /
    "(selon Berytech)": it was the brief's source note, not copy. The fact itself is unchanged.
  - `form.experience.none` EN "None" → "No experience yet", FR "Aucune" → "Aucune expérience",
    to match AR "لا خبرة" (the bare "None" read as "nothing selected"). FR change needs review.

- **2026-12-26 ("Ride with us" homepage).** New `ride.*` strings (EN/AR/FR), wording approved by KiTS on
  2026-12-26 with the stage 1 plan; **AR/FR still to be read by a native speaker before launch.**
  - Numbers are `{tokens}`: `{min}`/`{days}` from `src/data/homeStats.ts`, the crossing's `{km}`/`{days}`
    from `src/data/crossing.ts`. `{days}` is preceded by a no-break space so the number and its unit never split.
  - `ride.share.message` in Arabic is Lebanese dialect on purpose (it is sent from one friend to another).
  - The guest quote in the crew chapter stays in English on AR/FR pages (`lang="en" dir="ltr"`).
  - `hero.pause` / `hero.play` renamed `film.pause` / `film.play`. All other `hero.*` strings, and the
    `home.*` strings only the previous homepage used, are gone; so are `cta.explore`, `cta.exploreTreks`,
    `cta.readStory` and `cta.viewFullFaq`.

- **2026-12-26 (ride pages, ride list and booking form).** 44 new strings and one changed (EN/AR/FR): `ride.page.*`,
  `ride.included.*`, `ride.rule.*`, `trail.see`, `trails.page.title`, `trails.filter.*`, `form.ride*`,
  `form.more`, `form.sending`, `form.failed*`, `meta.ride.*`; `ride.cross.cta` changed. Wording approved by KiTS on 2026-12-26 with
  the stage 2 plan; **AR/FR still to be read by a native speaker before launch.**
  - `ride.page.share` in Arabic is Lebanese dialect on purpose (one friend to another).
  - Numbers are tokens filled from `05_site_facts.json` (`{maxWeight}`, `{arriveEarly}`) or counted (`{n}`).
  - Ride names stay in English in every language.
  - Gone because nothing uses them: `form.interest*`, `form.trailOrDuration`, `home.trailsHeading`.

- **2026-12-27 (the other pages in the new look).** New: `horses.line`, `gallery.alt.snow`, `gallery.viewer`,
  `gallery.prev`, `gallery.next`, `gallery.close`. Changed: `meta.gallery.desc` ends "in photos" (the page has no
  film any more). `/treks/` now says `ride.page.meals` ("Meals and lodging: ask us when you book.") instead of
  "… coming soon". Wording approved by KiTS on 2026-12-27 with the stage 3 plan; **AR/FR still to be read by a
  native speaker before launch.**
  - `horses.line` is the second sentence of the approved `home.horsesIntro`, on its own, in all three languages.
  - The quote on `/about/` uses each language's own quotation marks.
  - The plain WhatsApp buttons now open with a message in the page's language (`form.failed.message`).
  - Gone because nothing uses them: `horses.comingSoon`, `home.horsesIntro`, `treks.inclusionsPending`,
    `about.storyPending`, `gallery.alt.gallop`, `gallery.alt.ridge`, `cta.contact`, `cta.bookNow`, `cta.learnMore`,
    `label.ratedGoogle`, `label.languages`, `label.operateAllLebanon`, `brand.hero`, `brand.sub`, `brand.operate`,
    `brand.tagline`, `chip.feature`, `trail.ask`, `trail.level`, `trail.duration`, `trail.price`, `trail.see`,
    `a11y.topBar`, `a11y.breadcrumb`.
