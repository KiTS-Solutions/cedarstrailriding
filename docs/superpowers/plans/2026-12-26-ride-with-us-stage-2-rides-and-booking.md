# "Ride with us" Stage 2: Ride Pages and Booking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (KiTS chose: one session, one independent reviewer at the end). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give each of the 12 rides its own shareable page in three languages, turn `/trails/` into a filterable list, and shorten the booking form with the ride already chosen.

**Architecture:** One dynamic route per language (`trails/[ride].astro`) renders `RideSection.astro` from the existing trail data plus a small media table. The list is server-rendered in full; a script only filters it. Booking stays on `/contact/`, which reads `?ride=<id>`.

**Tech Stack:** Astro 7 static, Tailwind v4, TypeScript strict, ffmpeg, node:test, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-26-ride-with-us-design.md` (§ 5, 6, 8, 9, 11)

## Global Constraints

- Branch `feat/ride-pages` from `redesign/v2`. Never touch `main` or the live site.
- Facts, prices and lengths come only from `brief/05_site_facts.json` through `src/data/trails.ts`. No level given = no level shown; no price = "Price on request".
- Never say where a picture was taken. Never name a rider. Footage has `alt=""`. No route map (the owner has supplied none).
- Ride names stay in English in every language, inside `<bdi dir="ltr">`.
- All copy goes through `src/i18n/locales/{en,ar,fr}.json`. Log new AR/FR strings in `src/i18n/REVIEW_NOTES.md`.
- Words never cross a rider, horse or face, at any supported size or language.
- LCP < 2.5 s, CLS < 0.1. Still pictures ≤ 250 KB wide and ≤ 200 KB phone; share images ≤ 300 KB.
- Without JavaScript: full list, all facts, working links, a form that still posts.
- Form field names stay: `access_key subject from_name botcheck name phone email interest trail date riders experience language_preference message consent`.
- Tests never send to the real Web3Forms: every submit test intercepts `https://api.web3forms.com/**` with `page.route`.
- New look on `/trails/` and ride pages (`look="ride"`). `/treks/` and `/contact/` keep the earlier look until stage 3.

## Review Focus

1. An invalid email inside the closed "Add details" block: the browser would refuse to send and show nothing. The block must open at the field. → Task 5
2. `/contact/?ride=` with an unknown id, or changing language on the form: no error, and the chosen ride survives the language change. → Task 5
3. Going back from a ride page to a filtered list: the filters are still on. → Task 4
4. A slow or dropped connection while sending: the form must not stay on "Sending…" forever, or send twice. → Task 5
5. Rides whose length or level is unknown must not silently vanish when a filter is on. → Task 4

---

### Task 1: The pictures

**Files:**
- Create: `scripts/encode-ride-pages.sh`, `src/data/rideMedia.ts` additions, `public/images/rides/<id>-{wide,phone}.webp`
- Modify: `scripts/check-ride-media.mjs`, `src/scripts/ride/film.ts`

**Interfaces:**
- Produces: `type RidePicture = { wide: string; phone: string; clipWide?: string; clipPhone?: string; side: "left" | "right"; riders: { wide: Box[]; phone: Box[] } }` with `type Box = [left: number, top: number, right: number, bottom: number]` in shares of the picture; `ridePictures: Record<string, RidePicture>` keyed by trail id. A trail without an entry fails the build.

| Ride | Picture (media folder, second) | Film |
|---|---|---|
| mini-trail | `DJI_20250323163750_0015_D` 65 | |
| wild-pines | `DJI_20250329232256_0027_D` 32 | |
| pines-wild-pines | `DJI_20250329232256_0027_D` 24, mirrored | |
| rocky-trail | `DJI_20250309095855_0001_D` 30 | |
| green-fields | `DJI_20250323163750_0015_D` 50 | |
| panoramic-trail | poster of `ridge` | `ridge`, wide and phone, words on the right |
| mir-amin-palace | `DJI_20250309095855_0001_D` 20 | |
| beiteddine-palace | `DJI_20251109122235_0005_D` 90 | |
| barouk-cedars-trail | poster of `open`; phone: `DJI_20250323164858_0026_D` near 12 | `open`, wide only |
| marj-bisri-trail | poster of `river`; phone: `DJI_20260723100527_0004_D` 50 | `river`, wide only, words on the right |
| north-to-south | `DJI_20250323162356_0007_D` 5 | |
| private-tours | photo `9P5A8051` | |

- [ ] **Step 1:** Extend `check-ride-media.mjs`: every trail id has both pictures and they fit the size limits. Run `npm run check:media`. Expected: FAIL, files missing.
- [ ] **Step 2:** Write the script (wide 1920×1080, phone 900×1600, same grade as `encode-ride.sh`). Crop so riders sit in the upper 60% with plain ground below. No town or landmark as the subject. Move a timestamp by a few seconds, or replace a film with a still, where a picture fails this.
- [ ] **Step 3:** Look at every picture, and at first, middle and last frame of each film; record the `riders` boxes (for films: covering the whole loop).
- [ ] **Step 4:** `film.ts` ignores a film that has no source for the current screen, and keeps the pause button hidden when none is left.
- [ ] **Step 5:** Run `npm run check:media`. Expected: PASS. Commit `feat(rides): a picture for every ride`.

### Task 2: The ride page

**Files:**
- Create: `src/pages/{,ar/,fr/}trails/[ride].astro`, `src/sections/RideSection.astro`, `src/components/ride/RideHero.astro`, `src/data/ridePage.ts`, `tests/unit/ride-page.test.ts`
- Modify: `src/data/trails.ts`, `src/layouts/BaseLayout.astro`, `src/components/{Header,StickyCta}.astro`, `src/components/ride/YourTurn.astro`, `src/components/TrailCard.astro`, `src/scripts/ride/track.ts`, `src/data/jsonld.ts`, the three `index.astro` home pages, locale files

**Interfaces:**
- `trails.ts` gains `lengthText(trail: Trail, t: T): string | null`, `levelText(trail: Trail, t: T): string | null` (replacing the copies in `YourTurn` and `TrailCard`), `rideHref(trail: Trail): string` → `/trails/<id>/`, `bookHref(rideId?: string): string` → `/contact/?ride=<id>#booking-form`, or `/contact/` without an id. `yourTurn.ts` drops its own `rideHref`.
- `ridePage.ts`: `rideMeta(trail: Trail, locale: Locale): { title: string; description: string; image: string; imageAlt: string }`; `rideRules(trail: Trail): string[]` (string keys; the deposit rule only when `durationMinutes !== null`); `moreRides(trail: Trail): Trail[]` (the next three in the owner's order, wrapping).
- `BaseLayout` props: `meta?: ReturnType<typeof rideMeta>` (used instead of `PAGE_META`), `overlay?: boolean` (header over the picture, as on home), `bookRoute?: string` (header and phone bar), `preloads?: { href: string; media: string }[]` (replaces `heroPreload`).
- `jsonld.ts`: `rideSchema(trail: Trail, locale: Locale)` → `TouristTrip`; an `Offer` only when there is a price.
- `trackCtas` also sends `ride` when the link has `data-ride`.

- [ ] **Step 1: Failing unit tests**

```ts
assert.equal(rideHref(byId("wild-pines")), "/trails/wild-pines/");
assert.equal(bookHref("wild-pines"), "/contact/?ride=wild-pines#booking-form");
assert.ok(rideRules(byId("mini-trail")).includes("ride.rule.deposit"));
assert.ok(!rideRules(byId("north-to-south")).includes("ride.rule.deposit"));
assert.deepEqual(moreRides(byId("private-tours")).map((r) => r.id), ["mini-trail", "wild-pines", "pines-wild-pines"]);
```

- [ ] **Step 2: Failing e2e tests** in `ride.spec.ts`: (a) all 36 pages return 200 with one `h1` holding the ride name; (b) Wild Pines shows `1 h`, `Beginner-Friendly`, `$40`; Mini Trail shows no level; Barouk Cedars shows "Price on request", no `$`, no length; (c) "Book this ride", the header button and the phone bar all go to that language's `/contact/?ride=<id>#booking-form`; (d) the WhatsApp message names the ride; the share message holds the page's own address and no phone number; (e) the rules contain `100 kg` and `15 minutes` and no unfilled `{token}`; (f) for every ride × 3 languages at 320×568, 390×844, 667×375, 768×1024, 1440×900, 1920×1080, no word or button touches a `riders` box, using the existing `words`, `boxes` and `faults` helpers; (g) reduced motion requests no `.mp4`; (h) with JavaScript off, all facts and links are there.
- [ ] **Step 3:** Run both. Expected: FAIL.
- [ ] **Step 4:** Build the page:
  1. Full-screen picture or film (`data-hero data-sticky-yield`): name in `ride-lg`, one line with length, level and price, then Book, WhatsApp, Send to a friend, at the bottom on `side`.
  2. Snow section: the ride's existing description, "What's included", "Before you ride", the picture note, a link to the FAQ. Multi-day and private rides add the meals line.
  3. "More rides": three rows and a link to the full list.
- [ ] **Step 5:** Run both. Expected: PASS. Commit `feat(rides): a page for every ride`.

### Task 3: Titles and share images

**Files:** Create `scripts/share-images.mjs` (`npm run share-images`), `public/images/share/<id>.jpg`. Modify `scripts/check-ride-media.mjs`, `BaseLayout.astro`, `tests/smoke.spec.ts`.

- [ ] **Step 1: Failing tests:** the existing title, description and Open Graph tests also cover all 36 ride pages (EN titles ≤ 60 characters, descriptions unique, AR in Arabic script); each `og:image` is its own `/images/share/<id>.jpg`, exists, and is 1200×630.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** The script opens each built EN ride page at 1200×630 in Playwright, stills the film, hides everything except picture, logo and ride name, and saves a JPEG ≤ 300 KB. No price on the image, so it cannot go out of date. One image serves all three languages because ride names do not change.
- [ ] **Step 4:** Look at all 12. Run the tests. Expected: PASS. Commit `feat(rides): share image, title and description per ride`.

### Task 4: The list and its filters

**Files:**
- Rewrite: `src/sections/TrailsSection.astro`
- Create: `src/scripts/ride/filters.ts`, `tests/unit/filters.test.ts`
- Modify: `src/pages/{,ar/,fr/}trails/index.astro` (`look="ride"`, `overlay`), tests that used `/trails/` as the sample of the earlier look (move them to `/groups/`, tilt tests to `/treks/`)

**Interfaces:**
- `type Time = "short" | "long" | "days"`; `type Level = "beginner" | "scenic" | "adventure"`; `timeOf(trail): Time | null` (≤ 60 min, > 60 min, `multiday` group, otherwise null); `levelOf(trail): Level | null`; `fit(ride: { time: Time | null; level: Level | null }, want: { time: Time | null; level: Level | null }): "yes" | "ask" | "no"` — "no" when a known value differs, otherwise "ask" when a wanted value is unknown, otherwise "yes".

- [ ] **Step 1: Failing unit tests**

```ts
assert.equal(fit({ time: "short", level: "beginner" }, { time: "short", level: "beginner" }), "yes");
assert.equal(fit({ time: "short", level: null }, { time: "short", level: "beginner" }), "ask");
assert.equal(fit({ time: "short", level: null }, { time: "days", level: "beginner" }), "no");
assert.equal(fit({ time: null, level: null }, { time: null, level: null }), "yes");
```

- [ ] **Step 2: Failing e2e tests:** (a) 12 rides, each linking to its own page, with the owner's prices and lengths; (b) "1 hour or less" shows Mini Trail and Wild Pines, and the "ask us" list shows Barouk Cedars and Private Tours; (c) adding "Beginner-Friendly" leaves Wild Pines and moves Mini Trail to "ask us"; (d) opening a ride and going back keeps both filters, and `/trails/?time=days` opens filtered; (e) an unknown value in the address is ignored; (f) filters work by keyboard and the count is announced; (g) without JavaScript there are 12 rides and no filter controls; (h) the price rules and Lebanon By Saddle block remain; (i) the headline stays off the riders at the Task 2 sizes.
- [ ] **Step 3:** Run both. Expected: FAIL.
- [ ] **Step 4:** Build: a sharp picture (`photos.groupLine`) with the headline and the existing `ride.open.sub` line; two rows of radio buttons (hidden until the script runs); then rides under the existing group headings as sharp pictures with name, length, level and price beneath, no cards. The script moves rides between their group and the "ask us" list, hides empty groups, and writes the filters to the address with `replaceState`. Each ride keeps `id={trail.id}` so old `#` links land. The existing `trails.intro`, `price.note` and `trails.customNote` texts move below the list.
- [ ] **Step 5:** Run both. Expected: PASS. Commit `feat(trails): the full list, with filters for time and level`.

### Task 5: The shorter form

**Files:** Modify `src/components/BookingForm.astro`, `tests/smoke.spec.ts`. Create `src/scripts/booking.ts`.

**Interfaces:** `<select name="trail">` options carry `data-ride` (the id) and `data-interest`. Values sent stay the ride's English name. `interest` becomes a hidden field, default `unsure`, set at submit from the chosen option: `trek` for multi-day, `custom` for private, `group` for the group option, otherwise `trail`.

- [ ] **Step 1: Failing tests** (all with Web3Forms intercepted): (a) visible at first: name, phone, ride, date, riders, consent; the other four appear after "Add details"; (b) `?ride=wild-pines` preselects it on all three languages, `?ride=nope` leaves "Not sure yet" with no page error, `?ride=group` picks the group option; (c) the body sent for Marj Bisri has every existing field name, `trail=Marj Bisri Trail`, `interest=trek`; (d) for a 500, a `200 {"success":false}`, an aborted request and no answer in 20 s (fake clock): the message shows and takes focus, every typed value remains, the button works again, and the WhatsApp link contains ride, date, riders and name; (e) a bad email in the closed block opens it and focuses the field; (f) a double click sends once; (g) switching language keeps `?ride=`; (h) success shows the existing thank-you message and moves focus to it.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. "Add details" is a native `<details>`. Success needs `response.ok` and `success !== false`. The WhatsApp text is built from what is in the form when the link is tapped. The date cannot be in the past. Reset Turnstile, when present, after a failure.
- [ ] **Step 4:** Run, plus the existing booking, mobile and privacy-link tests. Expected: PASS after replacing the old `interest` select test. Commit `feat(booking): shorter form, chosen ride, clear failure message`.

### Task 6: Every link to the right page

**Files:** Modify `src/components/ride/Crossing.astro`, `src/components/TrailCard.astro`, `src/sections/GroupsSection.astro`, `tests/ride.spec.ts`.

- [ ] **Step 1: Failing tests:** homepage ride rows go to `/trails/<id>/`; the crossing button goes to `/trails/north-to-south/`; the three `/treks/` cards link to their ride pages; the button on `/groups/` goes to `/contact/?ride=group#booking-form`; every internal link on home, trails, treks and all ride pages returns < 400.
- [ ] **Step 2:** Run. Expected: FAIL. Then change the links and the crossing button's words. Run. Expected: PASS.
- [ ] **Step 3:** Commit `feat(home): links go to the ride pages`.

### Task 7: Prove it and put it on the preview

- [ ] **Step 1:** Sideways-scroll, heading-order and named-control tests also cover `/trails/`, one priced ride and one on-request ride, in three languages.
- [ ] **Step 2:** Take screenshots of all ride pages, the list and the form at 375, 768, 1440 and 1920 px in EN, AR and FR, and look at them. Run the `rtl-audit` skill on the Arabic pages.
- [ ] **Step 3:** Lighthouse, mobile profile, three runs each on `/trails/`, `/trails/barouk-cedars-trail/`, `/trails/wild-pines/`, `/contact/`: median LCP < 2.5 s, CLS < 0.1.
- [ ] **Step 4:** Update `CLAUDE.md`, `README.md`, `docs/redesign/PLAN.md`, `REVIEW_NOTES.md`; keep decisions in `client/ride-pages-stage-2-decisions.md`.
- [ ] **Step 5:** Run `npm run check`, `npm run test:unit`, `npm run check:media`, `npm run test:e2e`, `npm run build:hostgator`. Expected: all pass.
- [ ] **Step 6:** One independent reviewer checks the whole branch against the spec and this plan. Fix findings, rerun Step 5.
- [ ] **Step 7:** Push, open a pull request into `redesign/v2`, merge, wait for the Pages deploy, then check `/v2/` online: 36 ride pages, a share image, filters, preselected ride, Arabic. Do not send a real booking.

---

## Copy

Ride names, descriptions, lengths, levels and prices already exist and do not change. `{tokens}` are filled from the facts file.

| Key | EN | AR | FR |
|---|---|---|---|
| `ride.page.book` | Book this ride | احجزوا هذه الرحلة | Réserver cette balade |
| `ride.page.ask` | Ask on WhatsApp | اسألونا على واتساب | Nous écrire sur WhatsApp |
| `ride.page.share` | Want to do this ride with me? {ride}: {url} | شو رأيك نعمل رحلة {ride} سوا؟ {url} | On fait cette balade ensemble ? {ride} : {url} |
| `ride.page.included` | What's included | ماذا تشمل الرحلة | Ce qui est inclus |
| `ride.included.guide` | A trained guide | مرشد مدرَّب | Un guide formé |
| `ride.included.horse` | A well-trained horse | حصان مدرَّب جيداً | Un cheval bien dressé |
| `ride.included.gear` | A helmet and riding gear | خوذة وعتاد الركوب | Un casque et l'équipement |
| `ride.included.briefing` | A safety briefing before you ride | إرشادات السلامة قبل الانطلاق | Un briefing de sécurité avant le départ |
| `ride.page.meals` | Meals and lodging: ask us when you book. | الوجبات والإقامة: اسألونا عند الحجز. | Repas et hébergement : demandez-nous lors de la réservation. |
| `ride.page.rules` | Before you ride | قبل الانطلاق | Avant de monter |
| `ride.rule.weight` | Riders can weigh up to {maxWeight} kg. | الحد الأقصى لوزن الفارس {maxWeight} كلغ. | Poids maximum du cavalier : {maxWeight} kg. |
| `ride.rule.helmet` | Helmets stay on at all times. | الخوذة إلزامية طوال الرحلة. | Le casque est obligatoire pendant toute la balade. |
| `ride.rule.early` | Arrive {arriveEarly} minutes early. | احضروا قبل الموعد بـ{arriveEarly} دقيقة. | Arrivez {arriveEarly} minutes en avance. |
| `ride.rule.waiver` | Every rider signs a waiver first. | يوقّع كل فارس إقرار إخلاء مسؤولية قبل الركوب. | Chaque cavalier signe une décharge avant de monter. |
| `ride.rule.horse` | We stop the ride if a horse is pushed too far. | نوقف الرحلة إذا تعرّض الحصان لإجهاد زائد. | On arrête la balade si un cheval est trop sollicité. |
| `ride.rule.deposit` | Short rides are confirmed with a deposit. | تُؤكَّد الجولات القصيرة بدفع عربون. | Les balades courtes sont confirmées par un acompte. |
| `ride.page.pictures` | Pictures are from our own rides, not always from this one. | الصور من رحلاتنا، وليست بالضرورة من هذه الرحلة. | Les images viennent de nos balades, pas forcément de celle-ci. |
| `ride.page.faq` | More questions? Read the FAQ. | أسئلة أخرى؟ اقرأوا الأسئلة الشائعة. | D'autres questions ? Lisez la FAQ. |
| `ride.page.more` | More rides | رحلات أخرى | D'autres balades |
| `ride.cross.cta` (changed) | See the North to South ride | شاهدوا رحلة الشمال إلى الجنوب | Voir la traversée du nord au sud |
| `trail.see` | See this ride | تفاصيل الرحلة | Voir cette balade |
| `trails.page.title` | Find your ride. | اختاروا رحلتكم. | Trouvez votre balade. |
| `trails.filter.time` | How long? | كم من الوقت؟ | Combien de temps ? |
| `trails.filter.level` | Which level? | أي مستوى؟ | Quel niveau ? |
| `trails.filter.any` | Any | الكل | Peu importe |
| `trails.filter.short` | 1 hour or less | ساعة أو أقل | 1 heure ou moins |
| `trails.filter.long` | Over 1 hour | أكثر من ساعة | Plus d'une heure |
| `trails.filter.days` | Several days | عدة أيام | Plusieurs jours |
| `trails.filter.count` | Rides shown: {n} | الرحلات المعروضة: {n} | Balades affichées : {n} |
| `trails.filter.none` | No exact match. | لا توجد رحلة مطابقة تماماً. | Aucune balade ne correspond exactement. |
| `trails.filter.ask` | We haven't listed the length or level of these yet. Ask us. | لم نحدّد بعد مدة هذه الرحلات أو مستواها. اسألونا عنها. | La durée ou le niveau de ces balades n'est pas encore indiqué. Demandez-nous. |
| `trails.filter.clear` | Clear filters | إلغاء التصفية | Effacer les filtres |
| `form.ride` | Which ride? | أي رحلة؟ | Quelle balade ? |
| `form.ride.unsure` | Not sure yet, help me choose | لم أقرر بعد، ساعدوني في الاختيار | Je ne sais pas encore, conseillez-moi |
| `form.ride.group` | A group ride or event | رحلة جماعية أو فعالية | Une sortie de groupe ou un événement |
| `form.more` | Add details (optional) | إضافة تفاصيل (اختياري) | Ajouter des détails (facultatif) |
| `form.sending` | Sending… | جارٍ الإرسال… | Envoi en cours… |
| `form.failed` | Your request didn't go through. Everything you typed is still here. Try again, or send it on WhatsApp. | لم يصل طلبك. كل ما كتبته ما زال هنا. حاول مرة أخرى أو أرسله عبر واتساب. | Votre demande n'est pas partie. Tout ce que vous avez saisi est encore là. Réessayez, ou envoyez-la par WhatsApp. |
| `form.failed.whatsapp` | Send it on WhatsApp | أرسله عبر واتساب | L'envoyer par WhatsApp |
| `form.failed.message` | Hello Cedars Trail Riding! I'd like to book a ride. | مرحباً سيدارز تريل رايدينغ! أودّ حجز رحلة. | Bonjour Cedars Trail Riding ! J'aimerais réserver une balade. |
| `meta.ride.title` | {ride} on Horseback | {ride} على ظهر الخيل | {ride} à cheval |
| `meta.ride.length` | Length: {length}. | المدة: {length}. | Durée : {length}. |
| `meta.ride.price` | {price} per person. | {price} للشخص. | {price} par personne. |
| `meta.ride.included` | Guide, horse, helmet and safety briefing included. | تشمل المرشد والحصان والخوذة وإرشادات السلامة. | Guide, cheval, casque et briefing de sécurité inclus. |
| `meta.ride.imageAlt` | Riders on horseback, with the name of the ride: {ride} | فرسان على ظهور الخيل، مع اسم الرحلة: {ride} | Cavaliers à cheval, avec le nom de la balade : {ride} |

Removed once nothing uses them: `form.interest*`, `form.trailOrDuration`, `home.trailsHeading`. (`trail.ask` stays: the `/treks/` cards use it.)
