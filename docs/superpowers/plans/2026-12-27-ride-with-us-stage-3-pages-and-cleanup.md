# "Ride with us" Stage 3: Remaining Pages and Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (KiTS chose: one session, one independent reviewer at the end). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every remaining page the "Ride with us" look, open gallery photos full screen, fix what stages 1 and 2 left, and delete the earlier look.

**Architecture:** One `PageTop.astro` (sharp picture + title) replaces `PageBand` and the top of `/trails/`. The ride look becomes the only look, so `BaseLayout` turns it on by default and the old styles, fonts, cards, clips and scripts are deleted last, once nothing uses them. The gallery viewer is a native `<dialog>` over plain links.

**Tech Stack:** Astro 7 static, Tailwind v4, TypeScript strict, ffmpeg, node:test, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-26-ride-with-us-design.md` (§ 7 to 12)

## Global Constraints

- Branch `feat/remaining-pages` from `redesign/v2`. Never touch `main`, the live site or the staging folder.
- Approved wording stays. The only changes are the ones in "Copy" below.
- All copy goes through `src/i18n/locales/{en,ar,fr}.json`. Log new AR/FR strings in `src/i18n/REVIEW_NOTES.md`.
- Never say where a picture was taken. Never name a rider or a horse. Page-top pictures have `alt=""`; gallery photos keep a described `alt`.
- Words never cross a rider, horse or face, at any supported size or language.
- LCP < 2.5 s, CLS < 0.1. Page tops: wide ≤ 250 KB, phone ≤ 80 KB. Gallery: small ≤ 90 KB, full ≤ 350 KB.
- No blur, no beige cards, no gold, no fade-in on every block. Orange `#e0662f` only for the route and small accents.
- Without JavaScript: all text, all links, and every gallery photo still opens.
- Addresses, redirects, structured data, consent behaviour, tracked events, prices and form field names do not change. Anchors keep working: `/groups/#hiking`, `/groups/#event-prices`, `/treks/#<ride-id>`, `/contact/#booking-form`, `/privacy/#<section>`.
- Tests never send to the real Web3Forms.
- `horse-hero-v2/`, `client/`, `horse-hero/`, `image-search/`, `logo/` and `brief/` are not part of the cleanup.

## Review Focus

1. Gallery on a slow line: the next photo must not appear under the previous photo's number, and closing must work before it has loaded. → Task 5
2. Gallery in Arabic: the left arrow key and the left button go forward. → Task 5
3. Long French and Arabic titles wrapping onto a rider on small or low screens. → Task 2
4. Following an anchor (`/groups/#event-prices`) must not land under the header. → Task 3
5. A window resized, or a tablet turned, in the middle of the homepage: films keep playing and can be paused. → Task 6

---

### Task 1: The pictures

**Files:**
- Create: `scripts/encode-pages.sh`, `public/images/pages/<page>-{wide,phone}.webp`, `public/images/gallery/<id>{,-800}.webp`, `public/images/groups/{hiking,events,custom}{,-s}.webp`
- Modify: `src/data/rideMedia.ts`, `src/data/gallery.ts`, `scripts/check-ride-media.mjs`

**Interfaces:**
- `type PageId = "trails" | "treks" | "groups" | "horses" | "about" | "gallery" | "faq" | "contact" | "privacy" | "404"`; `type PagePicture = Omit<RidePicture, "card" | "cardSmall" | "clipWide" | "clipPhone">`; `pagePictures: Record<PageId, PagePicture>` (replaces `listPicture`; an empty trail has `riders: { wide: [], phone: [] }`).
- `threeRiders` photo constant moves from `heroMedia.ts` to `rideMedia.ts`.
- `GalleryImage = { id: string; src: string; thumb: string; altKey: string; width: number; height: number }`.

| Page | Picture (trial crops checked 2026-12-27) |
|---|---|
| horses | photo `9P5A7938`, close on the two horses seen from the side |
| about | photo `9P5A7956`, five riders crossing a rocky slope |
| groups | `DJI_20250323165133_0029_D` 23.5, seven riders in a line |
| treks | `DJI_20260115115824_0103_D` 20, two riders from behind in snow |
| gallery | `DJI_20260723100527_0004_D` 19.7, riders at the river |
| faq | `DJI_20250323164059_0019_D` 15.7, one rider on green ground (crop out the white building) |
| contact | `DJI_20250323162356_0007_D` 71.4, riders waiting on both sides of a path |
| privacy | `DJI_20251109122235_0005_D` 55.5, a rider on a path (crop out the town) |
| 404 | `DJI_20251109122235_0005_D` 33.3, the same path, empty (crop out the town) |

Gallery, 15 photos: `still-crest`, `still-caravan`, `still-stream`, `still-descent`, `photo-flag-jeep`, `photo-group-line`, `photo-three-riders`, `photo-rocky-climb`, `flag-sunset`, `group`, `aerial`, `tripadvisor-01..03`, and new `snow` (`DJI_20260115115155_0096_D` 7.6). Re-cut from the masters at up to 1600 px, except the TripAdvisor ones, which stay at their own size. Dropped as near-repeats of the same sunset: `gallop`, `ridge`. Dropped: the looping snow clip.

- [ ] **Step 1:** Extend `check-ride-media.mjs`: every `PageId` has both pictures within the limits; every gallery photo has both sizes within the limits; no two gallery photos, and no gallery photo and the gallery's top, are alike (64-bit difference hash from an ffmpeg 9×8 grey frame, distance > 10). Run `npm run check:media`. Expected: FAIL, files missing.
- [ ] **Step 2:** Write the script with the same grade and size loop as `encode-ride-pages.sh`. Phone tops are 4:5, 720 px. Riders sit in the upper 60% with plain ground below. Keep the share image (`og-image.jpg`) recipe from `encode-footage.sh`.
- [ ] **Step 3:** Look at every picture; record the `riders` boxes, `side`, `room` and `focus`.
- [ ] **Step 4:** Run `npm run check:media`. Expected: PASS. Commit `feat(pages): sharp pictures for the remaining pages`.

### Task 2: The page top, on every page

**Files:**
- Create: `src/components/PageTop.astro`
- Modify: `src/layouts/BaseLayout.astro`, `src/sections/*Section.astro` (all but Home and Ride), `src/styles/ride.css`, `tests/ride.spec.ts`, `tests/smoke.spec.ts`

**Interfaces:**
- `PageTop` props: `{ page: PageId; title: string; height?: "tall" | "short" }`, default `tall` (76svh, as `/trails/` today); `short` is 52svh, for contact, privacy and 404, so the form or text starts on the first screen. Default slot: one line under the title (used by `/trails/`). It renders `[data-page-top] [data-hero] [data-sticky-yield]` with one `h1.ride-lg`. One line on wide screens; up to three balanced lines on upright ones.
- `BaseLayout`: `look` and `overlay` default to the ride look, and `preloads` default to the picture of `route` in `pagePictures`.
- `.ride-lead` in `ride.css`: the large opening sentence on snow, taken from `RideSection`'s `.lead`. Each page's existing lead line goes there, not on the picture.

- [ ] **Step 1: Failing tests** in `ride.spec.ts`: (a) all 10 pages × 3 languages have `data-look="ride"`, one `h1` with the approved title, no `[data-page-band]`, and exactly one preloaded picture per screen type that is the one shown; (b) for every page × 3 languages at every size in `screens`, `faults(words("[data-page-top] h1, p"), ridersOn(...))` is `[]`, and at least one rider is in view where there are riders; (c) the lead line is below the picture and unchanged.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Build `PageTop` out of the top of `TrailsSection`, and use it there too. Replace `PageBand` in all nine sections.
- [ ] **Step 4:** Rewrite the tests that pinned the old band: `opens with a page band`, `band clip stays off phones`, `Ambient clips`, `inner pages: solid header with the location/contact strip`, `top bar and phone action bar sit inside landmarks`, `home uses the ride look; inner pages keep theirs`. Run both files. Expected: PASS. Commit `feat(pages): a sharp full-width picture on top of every page`.

### Task 3: Treks, groups and contact

**Files:**
- Create: `src/components/ride/RideCard.astro` (the list item now inside `TrailsSection`)
- Modify: `src/sections/{Trails,Treks,Groups,Contact}Section.astro`, `src/components/{BookingForm,WhatsAppButton}.astro`, both spec files

**Interfaces:**
- `RideCard` props: `{ trail: Trail; locale: Locale; heading?: 2 | 3 }`; renders the `<li id data-ride data-time data-level>` that `filters.ts` moves around, unchanged.
- `WhatsAppButton` `message` becomes required; the plain buttons pass `t("form.failed.message")`, so Arabic and French visitors get their own language.

- [ ] **Step 1: Failing tests:** (a) `/treks/` shows the 8-Day Trek block with its WhatsApp button, then Marj Bisri, North to South and Private Tours, each linking to its ride page with the owner's length and price, no short ride, and no "coming soon"; (b) `/groups/` shows three pictures with the approved names, the four event prices, the meals and camping lines, and the button to `/contact/?ride=group#booking-form`; the table fits at 320 px; (c) opening `/groups/#event-prices`, `/groups/#hiking` and `/treks/#marj-bisri-trail` puts the target fully below the header; (d) `/contact/` at 390×844 and 1440×900 shows the first form field without scrolling past one screen, both phones, the map, the email and the hours; (e) plain WhatsApp buttons on `/ar/` and `/fr/` carry the translated greeting; (f) all existing booking tests still pass unchanged.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Build. Pictures without cards, facts under them as on `/trails/`; price table as ruled rows in large figures; the form on snow with plain dark borders and an orange focus line; the error box border in orange (3:1 or better).
- [ ] **Step 4:** Run. Expected: PASS. Commit `feat(pages): treks, groups and contact in the new look`.

### Task 4: About, FAQ, horses, privacy and 404

**Files:** Modify `src/sections/{About,Faq,Horses,Privacy,NotFound}Section.astro`, `src/components/FaqAccordion.astro`, locale files, both spec files. Delete `src/components/HorseCard.astro`, `src/data/horses.ts`.

- [ ] **Step 1: Failing tests:** (a) `/horses/` in three languages has the picture, the title, exactly one sentence (`horses.line`), the "Plan my ride" button, and no `[data-horse-card]` and no "coming soon"; (b) `/about/` keeps both paragraphs, the quote, who can ride, the credential and all seven values, translated; (c) FAQ keeps 14 questions, one open at a time, works by keyboard and without JavaScript; (d) privacy keeps every section id, heading and the date, with lines of at most 75 characters at 1440 px; (e) the 404 keeps its four links and `noindex`.
- [ ] **Step 2:** Run. Expected: FAIL. Build: large condensed lettering for the quote, values and questions, ruled lines instead of boxes. Run. Expected: PASS.
- [ ] **Step 3:** Commit `feat(pages): about, FAQ, horses, privacy and 404 in the new look`.

### Task 5: The gallery

**Files:** Create `src/components/PhotoViewer.astro`, `src/scripts/ride/viewer.ts`. Modify `src/sections/GallerySection.astro`, `tests/ride.spec.ts`.

**Interfaces:**
- Each photo is `<a href={full} data-photo={index}><img src={thumb} alt></a>`; the script opens it in one `<dialog data-viewer>`. `initViewer(dialog: HTMLDialogElement, photos: HTMLAnchorElement[]): void`.

- [ ] **Step 1: Failing tests:** (a) 15 photos, every `alt` translated, all sources different; (b) a click opens the photo full screen with "1 / 15", its description, and previous, next and close buttons of at least 44 px; (c) arrow keys and buttons move and wrap round, reversed in Arabic; Escape and close put the focus back on the photo last shown; (d) a swipe moves on a touch screen; (e) with the next photo held back by `page.route`, the old one is gone, the number is right and close works; (f) the whole photo fits at 320×568, 844×390 and 1920×1080, and after turning the phone; small photos are not enlarged beyond their own size; (g) the page behind does not scroll; (h) without JavaScript a click opens the image itself; (i) only neighbours of the open photo are fetched in full size.
- [ ] **Step 2:** Run. Expected: FAIL. Build. Run. Expected: PASS.
- [ ] **Step 3:** Commit `feat(gallery): photos open full screen`.

### Task 6: Small issues left from stages 1 and 2

**Files:** Modify `src/scripts/ride/{film,scrub}.ts`, `src/components/ride/Crossing.astro`, `tests/ride.spec.ts`.

- [ ] **Step 1: Failing tests:** (a) at 320×568, after scrolling back up inside the crossing until the header shows, the middle caption starts below the header; (b) resizing 1440 → 700 px on the crew scene leaves a playing film and a visible pause button, and 700 → 1440 px makes scrolling move the film again, without a reload and without console errors; (c) low-power phone: with `play()` refused for any video that has not had `load()` or `play()` called during a tap, one press of play lets every later film start by itself.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Fix. (a) The caption's top is never less than the header's height on narrow screens. (b) `film.ts` and `scrub.ts` both listen to `SCRUB_MEDIA` and hand the crew film over. (c) The toggle's tap calls `load()` on every film that has no source yet, which costs no data and lifts the browser's block.
- [ ] **Step 4:** Run all homepage tests. Expected: PASS. Commit `fix(home): header over the crossing, resized windows, low-power phones`.

### Task 7: Remove the earlier look

**Files:**
- Delete: `src/components/{PageBand,AmbientBackdrop,AmbientVideo,TopBar,TrailCard,ExperienceCard}.astro`, `src/data/heroMedia.ts`, `src/scripts/{ambient-video,tilt,motion-math}.ts`, `tests/unit/motion-math.test.ts`, `src/styles/depth.css`, `scripts/{encode-hero-v2,encode-footage,encode-card-stills}.sh`, `public/images/{cards,footage,hero,photos}/` except the files still used (moved to `public/images/pages/`)
- Modify: `src/styles/{global,ride}.css`, `astro.config.mjs`, `src/layouts/BaseLayout.astro`, `src/components/{Header,Footer,StickyCta,ConsentBanner,SiteCredit,LebanonMap}.astro`, `src/scripts/header-scroll.ts`, `src/data/trails.ts`, page files, locale files, tests

**Interfaces:**
- Tailwind colours become `night`, `olive`, `snow`, `ink`, `route`; the names `cedar-*`, `sand`, `warm-white`, `gold*`, `terracotta*` go. The rules under `html[data-look="ride"]` become plain rules; the `look` and `overlay` props and `data-look` go.
- Fonts left: Sofia Sans Extra Condensed, Sofia Sans, Lalezar, IBM Plex Sans Arabic.

- [ ] **Step 1: Failing test** "nothing of the earlier look is shipped": the built CSS and HTML contain none of `Fraunces`, `Inter`, `El Messiri`, `#c9a227`, `#fbf7ee`, `#f5efe2`, `data-tilt`, `data-reveal`, `gold-rule`; every file in `dist/images/` is named somewhere in the built HTML, CSS or JS; every key in `en.json` is used, counting keys built from a prefix (`nav.`, `faq.`, `trail.`, `value.`, `privacy.`, `ride.shot.`, `ride.town.`, `groups.events.`), and AR and FR have exactly the same keys.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Restyle footer, menu drawer, phone bar and cookie banner to night, olive and snow (Accept and Decline stay equal; the KiTS credit stays small and quiet). Then delete, one group at a time, running `npm run check` after each. Page transitions between pages stay.
- [ ] **Step 4:** Delete the tests of deleted things (tilt, reveals, gold underline, horse placeholders, footage stills, El Messiri). Every other test stays. Run everything. Expected: PASS. Commit `chore: remove the earlier look`.

### Task 8: Prove it and put it on the preview

- [ ] **Step 1:** Extend the whole-page tests (sideways scroll from 320 px, heading order, named controls, broken links) to every page in three languages.
- [ ] **Step 2:** Screenshots of every page at 375, 768, 1440 and 1920 px in EN, AR and FR, plus the open gallery, menu and cookie banner; look at them. Run the `rtl-audit` skill on the Arabic pages.
- [ ] **Step 3:** Lighthouse, mobile profile, median of three on `/`, `/trails/`, `/horses/`, `/gallery/`, `/contact/`, `/ar/groups/`: LCP < 2.5 s, CLS < 0.1.
- [ ] **Step 4:** Update `CLAUDE.md` (one look, page tops, gallery, no placeholder horses, new scripts; remove what no longer exists), `README.md`, `docs/redesign/PLAN.md`, `REVIEW_NOTES.md` and `PRELAUNCH_CHECKLIST.md` (drop items about deleted things; the list of what is missing before launch comes from here). Keep decisions in `client/pages-stage-3-decisions.md`.
- [ ] **Step 5:** Run `npm run check`, `npm run test:unit`, `npm run check:media`, `npm run test:e2e` (split into shards that run together), `npm run build:hostgator`. Expected: all pass.
- [ ] **Step 6:** One independent reviewer (Sonnet, per KiTS's rule for reviews) checks the whole branch against the spec and this plan. Fix findings, rerun Step 5.
- [ ] **Step 7:** Push, open a pull request into `redesign/v2`, merge, wait for the Pages deploy, then check `/v2/` online in three languages: every page, the gallery viewer, a preselected ride. Send no booking. Do not upload anywhere.
- [ ] **Step 8:** Report, ending with what is still missing before launch.

---

## Copy

Everything not listed keeps its approved wording.

| Key | EN | AR | FR |
|---|---|---|---|
| `horses.line` (the second sentence of the approved intro, on its own) | Our horses are steady, well-trained, and loved — matched to your experience and pace. | خيولنا هادئة ومدرَّبة جيداً ومحبوبة — نختار لك الحصان الأنسب لخبرتك ووتيرتك. | Nos chevaux sont calmes, bien dressés et choyés — choisis selon votre expérience et votre rythme. |
| `/treks/` meals line: `treks.inclusionsPending` ("… coming soon.") gives way to the existing `ride.page.meals` | Meals and lodging: ask us when you book. | الوجبات والإقامة: اسألونا عند الحجز. | Repas et hébergement : demandez-nous lors de la réservation. |
| `meta.gallery.desc` | ends "in photos." instead of "in photos and video." | same change | same change |
| `gallery.alt.snow` | Riders cross a snowy slope between bare bushes | فرسان يعبرون منحدراً مغطى بالثلج بين شجيرات عارية | Des cavaliers traversent une pente enneigée entre des buissons nus |
| `gallery.viewer` | Photo viewer | عارض الصور | Visionneuse de photos |
| `gallery.prev` | Previous photo | الصورة السابقة | Photo précédente |
| `gallery.next` | Next photo | الصورة التالية | Photo suivante |
| `gallery.close` | Close photo | إغلاق الصورة | Fermer la photo |

Removed because nothing uses them: `horses.comingSoon`, `home.horsesIntro`, `treks.inclusionsPending`, `about.storyPending`, `gallery.alt.gallop`, `gallery.alt.ridge`, `cta.contact`, `cta.bookNow`, `cta.learnMore`, `label.ratedGoogle`, `label.languages`, `label.operateAllLebanon`, `brand.hero`, `brand.sub`, `brand.operate`, `chip.feature`, `trail.ask`, `trail.level`, `trail.duration`, `trail.price`, `a11y.topBar`, `a11y.breadcrumb`.
