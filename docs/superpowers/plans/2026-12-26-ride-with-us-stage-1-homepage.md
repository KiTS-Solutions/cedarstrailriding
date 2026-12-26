# "Ride with us" Stage 1: Homepage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the homepage with six full-screen chapters (opening, crew, ride, crossing, your turn, sunset) in English, Arabic and French.

**Architecture:** `HomeSection.astro` becomes a short list of chapter components in `src/components/ride/`. One small script plays and pauses every looping clip, one ties a chapter's scroll position to a clip or the map, and pure maths lives in its own tested module. The new look is scoped to the homepage with `data-look="ride"` until stage 3 makes it site-wide.

**Tech Stack:** Astro 7 static, Tailwind v4, TypeScript strict, ffmpeg, node:test, Playwright. No new runtime dependency; `ogl` is removed.

**Spec:** `docs/superpowers/specs/2026-12-26-ride-with-us-design.md`

Stages 2 (ride pages, booking) and 3 (other pages) get their own plans once this one is on the preview.

## Global Constraints

- Work on `feat/ride-with-us`. Never touch `main` or the live site.
- Colours: night `#232b0c`, olive `#59652f`, snow `#f6f8f4`, route `#e0662f` (route line and small accents only; never small text on snow).
- Latin headlines Sofia Sans Extra Condensed 900, text Sofia Sans. Arabic headlines **Lalezar** (weight 400, already heavy), text IBM Plex Sans Arabic. `font-synthesis: none`.
- All copy goes through `src/i18n/locales/{en,ar,fr}.json`. Log new AR/FR strings in `src/i18n/REVIEW_NOTES.md`.
- Prices and durations only through `src/data/trails.ts`. A null level shows no level.
- Never say or imply where a clip was filmed. Never name a rider. `alt=""` on footage.
- Crossing copy says "set out to"; the figures are labelled as planned; the line south of the Cedars is dashed.
- Text never crosses a rider, horse or face.
- LCP < 2.5 s, CLS < 0.1. Opening clip ≤ 3 MB wide, ≤ 1.2 MB phone. All home clips ≤ 12 MB wide, ≤ 5 MB phone. Nothing after the opening loads until the visitor is near it.
- Reduced motion, Save-Data, 2G and no JavaScript: posters, finished map, all text and links.
- Maps and footage are never mirrored in Arabic. WCAG AA. Every looping clip can be paused.
- Animate only `transform`, `opacity` and SVG `stroke-dashoffset` / `viewBox`. Use `overflow-clip`, never `overflow-hidden`, around sticky chapters.

## Review Focus

1. Autoplay refused (iPhone low-power mode): poster, text and a working play button. → Task 3
2. The crew clip fails or is slow to download: the poster stays, the text still changes, no error. → Task 4
3. Old shared links (`/#about`, `/#trails`, `/#treks`, `/#contact`) land on the matching chapter. → Task 8
4. A phone held sideways (667×375): headline and button both fit under the header. → Task 3
5. Rotating or resizing halfway through the crossing: the riders stay on the line. → Task 6

---

### Task 1: The look

**Files:**
- Modify: `astro.config.mjs` (fonts), `src/layouts/BaseLayout.astro`, `src/styles/global.css`, `src/components/Header.astro`, `src/pages/{index,ar/index,fr/index}.astro`
- Create: `src/styles/ride.css` (imported at the end of `global.css`)
- Test: `tests/ride.spec.ts` (new; `smoke.spec.ts` is already 3,500 lines, and this overrides the "one suite" note in `CLAUDE.md`)

**Interfaces:**
- Produces: `BaseLayout` prop `look?: "ride"`, rendered as `data-look` on `<html>`. CSS tokens under `html[data-look="ride"]`: `--night --olive --snow --route`, `--type-xl: clamp(6.6rem,22.5vw,27rem)`, `--type-lg: clamp(4.2rem,11.5vw,13rem)`, `--type-md: clamp(3.2rem,7.4vw,8.4rem)`. Classes `.ride-xl`, `.ride-lg`, `.ride-md`, `.ride-body`, `.ride-btn`, `.ride-chapter` (at least `100svh`, `overflow-clip`).

- [ ] **Step 1: Write failing tests**

```ts
test("home uses the ride look; inner pages keep theirs", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-look", "ride");
  expect(await page.locator("h1").evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Sofia Sans Extra Condensed");
  await expect(page.locator("[data-topbar]")).toHaveCount(0);
  await page.goto("/trails/");
  await expect(page.locator("html")).not.toHaveAttribute("data-look", "ride");
});
test("Arabic home headlines use Lalezar without tracking", async ({ page }) => {
  await page.goto("/ar/");
  const css = await page.locator("h1").evaluate((el) => { const c = getComputedStyle(el); return [c.fontFamily, c.letterSpacing]; });
  expect(css[0]).toContain("Lalezar");
  expect(css[1]).toMatch(/^(normal|0px)$/);
});
```

- [ ] **Step 2:** Run `npx playwright test tests/ride.spec.ts --project=chromium`. Expected: both FAIL.
- [ ] **Step 3:** Add the three fonts through the Astro Fonts API: `--font-sofia-cond` (900; latin, latin-ext), `--font-sofia` (400 700; latin, latin-ext), `--font-lalezar` (400; arabic, latin). Preload per page only the faces that page uses: on ride-look pages preload the new display and body faces and none of the old ones.
- [ ] **Step 4:** In `ride.css`, swap `--font-display` and `--font-body` under `data-look="ride"`, with an RTL override. Latin headlines: line-height .82, letter-spacing -.012em. Arabic headlines: line-height 1.15, letter-spacing 0, sizes × .72 (Lalezar is wider).
- [ ] **Step 5:** Drop `TopBar` on home. Restyle the header on home only: transparent over film, `--night` once solid, a snow "Book" button. Nav, languages, drawer and `data-state` behaviour are unchanged. Set `theme-color` to `#232b0c` on home.
- [ ] **Step 6:** Run the new tests plus `npx playwright test -g "Header|Language switcher|top bar"`. Expected: PASS, after changing the top-bar test to use `/trails/`.
- [ ] **Step 7:** Commit `feat(home): ride look, fonts and header`.

### Task 2: The footage

**Files:**
- Create: `scripts/encode-ride.sh`, `src/data/rideMedia.ts`, `public/images/ride/*`, `scripts/check-ride-media.mjs` (`npm run check:media`)

**Interfaces:**
- Produces: `rideClips: Record<"open" | "crew" | "canter" | "river" | "ridge" | "snow" | "sunset", RideClip>` (plus `"pines"` if it passes Step 3), with `type RideClip = { wide: string; phone: string; posterWide: string; posterPhone: string }`, all public paths without the base. `friendsPhoto` = `photos.threeRiders`, re-exported.

- [ ] **Step 1:** Write `check-ride-media.mjs`. It exits 1 if a file in `rideClips` is missing, a clip has an audio track, a poster is over 250 KB, or a clip is over budget:

| Clip | Source (media folder) | In–out | Wide | Phone |
|---|---|---|---|---|
| open | `DJI_20250323164858_0026_D.MP4` | 7–20 s | 3.0 MB | 1.2 MB |
| crew | `DJI_20260723123721_0027_D.MP4` | 3.6–10 s | 3.0 MB | 0.9 MB |
| canter | `JADZ1833.MOV` | 31.7–37.7 s | 1.4 MB | 0.6 MB |
| river | `DJI_20260723100445_0003_D.MP4` | best 6 s | 1.1 MB | 0.45 MB |
| ridge | `DJI_20250323165328_0032_D.MP4` | 10–16 s | 1.1 MB | 0.45 MB |
| snow | `DJI_20260115115155_0096_D.MP4` or `…115824_0103_D.MP4` | best 6 s | 1.1 MB | 0.45 MB |
| sunset | `horse-hero-v2/horse-lebflag.MOV` | best 6 s near 20–32 s | 0.9 MB | 0.45 MB |
| pines (optional) | `DJI_20250329232256_0027_D.MP4` | near 12–20 s | 0.4 MB | 0.45 MB |

- [ ] **Step 2:** Run `npm run check:media`. Expected: FAIL, files missing.
- [ ] **Step 3:** Write `encode-ride.sh "<media folder>"`: H.264, no audio, faststart, 24 fps, one shared grade. Wide is 1600×900 and phone 608×1080. `crew` uses `-g 4` so it can be scrubbed. `sunset` is 9:16 for both, because a full-screen wide crop leaves only 608 real pixels of height. `pines` is also vertical: crop the riders and trees to 16:9, stabilise with vidstab, and include it only if it holds up beside the ridge clip at 1440 px. Record the decision in the script header.
- [ ] **Step 4:** Make a contact sheet (first, middle, last frame of every wide and phone file) and look at it. Every phone crop keeps the riders in frame for the whole clip. Fix the crop offsets until true.
- [ ] **Step 5:** Run `npm run check:media`. Expected: PASS, with totals ≤ 12 MB wide and ≤ 5 MB phone.
- [ ] **Step 6:** Commit `feat(home): ride footage cuts`.

### Task 3: New homepage, opening chapter, old homepage removed

**Files:**
- Rewrite: `src/sections/HomeSection.astro`
- Create: `src/components/ride/Film.astro`, `src/components/ride/FilmToggle.astro`, `src/components/ride/Opening.astro`, `src/scripts/ride/film.ts`, `src/scripts/ride/track.ts`
- Modify: `src/components/StickyCta.astro`, `BaseLayout.astro` (poster preloads from `rideClips.open`), locale files, `package.json`, `tests/smoke.spec.ts`
- Delete: `ScrollHero`, `Scene3D`, `TrailRibbon`, `TrailThread`, `WordReveal`, `StarRow`, `TestimonialCard` and `components/home/*`; `scripts/{scroll-hero,hero-fx,hero-math,count-up,ride-steps}.ts`; `scripts/three-d/`; `scripts/check-3d-budget.mjs`; `scripts/measure-frames.mjs`; unit tests `hero-math` and `three-d`; the `ogl` dependency; CSS only they used in `depth.css`

**Interfaces:**
- Consumes: Task 1 classes, `rideClips`.
- Produces:
  - `Film.astro` props `{ clip: RideClip; eager?: boolean; class?: string }`: a poster `<picture>` plus `<video data-film>` that carries both sources. Portrait screens up to 767 px get `phone`.
  - `film.ts`: `initFilms(root: ParentNode): void` and `motionAllowed(): boolean`.
  - `FilmToggle.astro` props `{ locale }`: `<button data-film-toggle>`. All toggles share one state: pausing one pauses every film on the page.
  - `track.ts`: `track(name: string, params?: Record<string, string | number>): void`, moved from `scroll-hero.ts` with its try/catch.
  - `[data-sticky-yield]`: chapters where the phone action bar hides.

- [ ] **Step 1:** Tag the live version locally: `git tag v2-launch 8298b4a`.
- [ ] **Step 2: Write failing tests** in `ride.spec.ts`

```ts
test("opening: headline, promise and one button", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ride with us.");
  await expect(page.locator("[data-chapter=open]")).toContainText("from 40 minutes to 8 days");
  await expect(page.getByRole("link", { name: "Choose your ride" })).toHaveAttribute("href", "#trails");
  await expect(page.locator("[data-chapter=open] video")).toHaveAttribute("data-playing", "true");
});
test("refused autoplay keeps the poster and a working play button", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLMediaElement.prototype.play; let refused = false;
    HTMLMediaElement.prototype.play = function () { if (!refused) { refused = true; return Promise.reject(new DOMException("no", "NotAllowedError")); } return real.call(this); };
  });
  await page.goto("/");
  await page.locator("[data-chapter=open]").getByRole("button", { name: "Play video" }).click();
  await expect(page.locator("[data-chapter=open] video")).toHaveAttribute("data-playing", "true");
});
test("sideways phone: headline and button fit under the header", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/");
  const top = (await page.locator("#site-header").boundingBox())!;
  const h1 = (await page.locator("h1").boundingBox())!;
  const cta = (await page.getByRole("link", { name: "Choose your ride" }).boundingBox())!;
  expect(h1.y).toBeGreaterThanOrEqual(top.y + top.height - 1);
  expect(cta.y + cta.height).toBeLessThanOrEqual(375);
});
```

Add three more: with `reducedMotion: "reduce"`, no `.mp4` is requested; the clip is requested only after `load`; no `.mp4` other than `open` is requested before scrolling.

- [ ] **Step 3:** Run them. Expected: FAIL.
- [ ] **Step 4:** Add the strings (table at the end) to all three locale files and log them in `REVIEW_NOTES.md`. `{min}` and `{days}` come from `homeStats` through `fill()`. Rename `hero.pause` and `hero.play` to `film.pause` and `film.play`.
- [ ] **Step 5:** Build `Film`, `FilmToggle`, `film.ts`, `track.ts` and `Opening`. `film.ts` follows the rules already in `ambient-video.ts` (start after `load`, 300 px margin, play at 25% visible, pause when hidden) and adds the shared pause state. A refused `play()` sets the toggle to "Play video". Tracked events keep their names: `hero_cta_click` with `{ cta: "explore" }`, and `hero_video_toggle` with `{ state }`.
- [ ] **Step 6:** `Opening` is `<section data-chapter="open" data-hero data-sticky-yield>`, sticky so the next chapter slides over it. Headline in the sky (`--type-xl`, two lines on phones), sentence and button at the bottom.
- [ ] **Step 7:** Swap `HomeSection` to the new chapters and delete the old files. Before each deletion, `grep -r` for other users. Keep `tilt.ts`, `motion-math.ts`, `AmbientVideo`, `AmbientBackdrop`, `HorseCard`, `FaqAccordion`, `TrailCard` and `heroMedia.ts` clips: inner pages use them.
- [ ] **Step 8:** Retire or repoint `smoke.spec.ts` tests. Delete the describes that only cover removed features (Autoplay hero, Hero full-bleed, Hero panel, Hero motion, Ride steps and ridge band, Scene3D, 3D engine; the ribbon, thread, stats, bento and pathway tests). Point any test about a feature that still exists at an inner page. List every deleted test name in the commit body.
- [ ] **Step 9:** Run `npm run check`, `npm run test:unit` and `npm run test:e2e`. Expected: 0 errors, all PASS.
- [ ] **Step 10:** Commit `feat(home): opening chapter, retire the previous homepage`.

### Task 4: The crew

**Files:**
- Create: `src/components/ride/Crew.astro`, `src/scripts/ride/scrub.ts`, `src/scripts/ride/scroll-math.ts`, `tests/unit/scroll-math.test.ts`
- Modify: `vercel.json` (CSP `media-src 'self' blob:`)

**Interfaces:**
- Produces: `clamp(v: number, lo?: number, hi?: number): number`; `chapterProgress(top: number, height: number, viewport: number): number` (0–1, and 0 when the chapter is no taller than the screen); `fadeWindow(p: number, from: number, to: number): number`; `onChapterScroll(el: HTMLElement, cb: (p: number) => void): void` (runs only while the chapter is on screen).

- [ ] **Step 1: Failing unit tests**

```ts
assert.equal(chapterProgress(0, 3000, 1000), 0);
assert.equal(chapterProgress(-1000, 3000, 1000), 0.5);
assert.equal(chapterProgress(-5000, 3000, 1000), 1);
assert.equal(chapterProgress(-10, 800, 1000), 0);
assert.equal(fadeWindow(0.5, 0.2, 0.8), 1);
assert.equal(fadeWindow(0.05, 0.2, 0.8), 0);
```

- [ ] **Step 2: Failing e2e tests:** (a) at 1440 px, scrolling the pinned scene from start to end raises `currentTime` by more than 4 s; (b) at 390 px the clip plays by itself and is not pinned; (c) with the crew `.mp4` aborted, the poster is visible, "A family, their horses, and whoever rides along." becomes visible on scroll, and there is no page error; (d) the quote has `lang="en" dir="ltr"` on `/ar/`.
- [ ] **Step 3:** Run both. Expected: FAIL.
- [ ] **Step 4:** Implement. On screens ≥ 768 px with a fine pointer, fetch the clip whole as a blob when the chapter is within one screen and set `currentTime` from progress, waiting for `seeked` before the next seek. Elsewhere use `Film` as a loop. `Crew` is `<section id="about" data-chapter="crew">` with three scenes: the wave (pinned for 3 screens), the friends photo, and the canter with the guest quote. The friends photo sits low with the sky extended upward (`#92b1df`) so the text clears the riders' heads.
- [ ] **Step 5:** Run both suites. Expected: PASS, including the existing CSP test.
- [ ] **Step 6:** Commit `feat(home): crew chapter`.

### Task 5: The ride

**Files:** Create `src/components/ride/Ride.astro`. Test: `tests/ride.spec.ts`.

**Interfaces:** Consumes `Film`, `FilmToggle`, `rideClips`.

- [ ] **Step 1: Failing test:** `[data-chapter=ride] [data-shot]` appear in the order river, ridge, snow (with pines first if it was kept). Each contains its line of text and a film, and at 1440 px and 390 px each shot is at least as tall as the screen.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement as stacked sticky full-screen shots, each sliding over the last. One line per shot in `--type-lg`, placed in that shot's empty area through a per-shot `place: "top" | "bottom"` value. No scroll script.
- [ ] **Step 4:** Run. Expected: PASS. Commit `feat(home): ride chapter`.

### Task 6: The crossing

**Files:**
- Create: `src/data/crossing.ts`, `src/scripts/ride/route-math.ts`, `src/scripts/ride/crossing.ts`, `src/components/ride/Crossing.astro`, `tests/unit/route-math.test.ts`

**Interfaces:**
- Produces: `crossing = { plannedKm: 320, plannedDays: 41, riders: 5, outline: string, stops: Stop[] }` with `type Stop = { key: string | null; x: number; y: number; confirmed: boolean }`. `routePath(stops: Stop[]): string`; `planAt(t: number): { km: number; day: number }`; `camera(t: number, w: number, h: number): { x: number; y: number; w: number; h: number }`.

- [ ] **Step 1:** Copy the outline and stops from the mockup (`leb.json` and the `stops` array in `src.html`, both in `.superpowers/brainstorm/1840989-1798309447/content/`, git-ignored). Wadi Khaled through the Cedars are `confirmed: true`, everything south is `false`. Add a comment citing An-Nahar, 10 October 2026.
- [ ] **Step 2: Failing unit tests**

```ts
assert.deepEqual(planAt(0), { km: 0, day: 1 });
assert.deepEqual(planAt(1), { km: 320, day: 41 });
assert.ok(camera(1, 1440, 900).w > camera(0.5, 1440, 900).w); // pulls back at the end
for (const [w, h] of [[390, 844], [1440, 900]]) { const c = camera(0.5, w, h); assert.ok(Math.abs(c.w / c.h - w / h) < 0.01); }
```

- [ ] **Step 3: Failing e2e tests:** (a) with JavaScript off, and with reduced motion, the whole map, every town label and "about 320 km" are visible; (b) scrolling to the middle shows a km value between 100 and 220, and five riders; (c) after scrolling to the middle and resizing 1440×900 → 900×1200, every `[data-rider]` centre is within 3 px of the drawn route; (d) the dashed part begins at the Cedars; (e) `/ar/` does not mirror the map: Tyre is left of and below Wadi Khaled.
- [ ] **Step 4:** Run both. Expected: FAIL.
- [ ] **Step 5:** Implement as `<section id="treks" data-chapter="crossing">`, pinned for 5 screens on desktop and 4 on phones. The server renders the finished map; the script takes over by setting `data-live`. Riders are SVG circles in map coordinates, so they stay on the line when resized. Set line widths from the zoom (`non-scaling-stroke` breaks the dash drawing). The moving counter is `aria-hidden`; a plain sentence carries the facts for screen readers. The button goes to `/treks/`.
- [ ] **Step 6:** Run both. Expected: PASS. Commit `feat(home): crossing chapter`.

### Task 7: Your turn

**Files:**
- Create: `src/data/yourTurn.ts`, `src/components/ride/YourTurn.astro`
- Modify: `src/components/TrailCard.astro` (add `id={trail.id}` to the card root)

**Interfaces:**
- Produces: `yourTurn: { first: Trail[]; ride: Trail[]; group: GroupOffer[] }` with `type GroupOffer = { key: string; minutes: number | null; priceUsd: number | null; href: string }`; `rideHref(trail: Trail): string` → `/treks/#<id>` for `multiday` and `private`, otherwise `/trails/#<id>`. Stage 2 changes only this function.

Contents: **first** = `wild-pines`, `beiteddine-palace`, `mini-trail`. **ride** = `rocky-trail`, `barouk-cedars-trail`, `marj-bisri-trail`, `north-to-south`. **group** = every row of `pricing.events.per_person`, private tours, hiking with horses. An id missing from `trails` throws at build time.

- [ ] **Step 1: Failing tests:** (a) the three choices are "First time?", "I ride." and "We're a group.", with only the first open, and opening one closes the others; (b) Wild Pines shows `$40`, `1 h`, `Beginner-Friendly`; (c) Mini Trail shows `$30` and no level; (d) Barouk Cedars shows "Price on request"; (e) every link returns < 400 and its `#id` exists on the target page; (f) on `/ar/` prices sit in `<bdi dir="ltr">`; (g) with JavaScript off, each choice still opens.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement as `<section id="trails" data-chapter="turn">` on snow, using native `<details name="your-turn">` with `--type-lg` summaries and plain ruled rows (name, length, level, price), no cards. End with a link to all rides.
- [ ] **Step 4:** Run. Expected: PASS. Commit `feat(home): choose-your-ride chapter`.

### Task 8: Sunset and sharing

**Files:** Create `src/components/ride/Sunset.astro`, `src/components/ShareButton.astro`.

**Interfaces:** Produces `ShareButton.astro` props `{ locale: Locale; route: string; message: string; class?: string }`. It links to `https://wa.me/?text=` plus the encoded message, with `{url}` replaced by the page's canonical address in that language. Stage 2 reuses it.

- [ ] **Step 1: Failing tests:** (a) "Book Today" goes to `/contact/`, and to `/ar/contact/` on Arabic; (b) the decoded share link contains the canonical URL for the locale and no phone number; (c) `#about`, `#treks`, `#trails` and `#contact` each open with that chapter in view; (d) the phone action bar is hidden on the opening and sunset chapters and shown on "Your turn".
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement as `<section id="contact" data-chapter="sunset" data-sticky-yield>`. Phones: full-screen film with the headline in the sky. Wide: night background, the clip as a full-height 9:16 panel on the inline-end side, headline and buttons beside it, so type never crosses the rider.
- [ ] **Step 4:** Run. Expected: PASS. Commit `feat(home): sunset chapter and WhatsApp sharing`.

### Task 9: Prove it

**Files:** Modify `tests/ride.spec.ts`, `CLAUDE.md`, `README.md`, `docs/redesign/PLAN.md`.

- [ ] **Step 1:** Add tests: no horizontal overflow while scrolling the whole page at 320, 390, 768, 1440 and 1920 px in all three languages; heading and control basics hold (one `h1`, ordered headings, every button named); bytes of `.mp4` transferred on a full scroll ≤ 12 MB at 1440 px and ≤ 5 MB at 390 px.
- [ ] **Step 2:** Take screenshots of every chapter at 375, 768, 1440 and 1920 px in EN, AR and FR, and look at each. No text over a rider, horse or face. Fix and retake.
- [ ] **Step 3:** Run Lighthouse on the built home page (mobile profile) three times. The median must have LCP < 2.5 s and CLS < 0.1. Record the numbers in `PLAN.md`.
- [ ] **Step 4:** Update `CLAUDE.md` (hero, 3D, fonts, header, tests sections), `README.md` and `PLAN.md` to describe what now exists.
- [ ] **Step 5:** Run everything: `npm run check`, `npm run test:unit`, `npm run check:media`, `npm run test:e2e`, `npm run build:hostgator`. Expected: all pass.
- [ ] **Step 6:** Commit `docs: homepage stage 1`. Then use superpowers:finishing-a-development-branch.

---

## Copy

| Key | EN | AR | FR |
|---|---|---|---|
| `ride.open.title` | Ride with us. | اركبوا معنا. | Montez avec nous. |
| `ride.open.sub` | Horse riding in the mountains of Lebanon, from {min} minutes to {days} days. | ركوب الخيل في جبال لبنان، من {min} دقيقة إلى {days} أيام. | À cheval dans les montagnes du Liban, de {min} minutes à {days} jours. |
| `ride.open.cta` | Choose your ride | اختاروا رحلتكم | Choisissez votre balade |
| `ride.crew.title` | These are the guys. | تعرّفوا على الشباب. | Voici l'équipe. |
| `ride.crew.sub` | A family, their horses, and whoever rides along. | عائلة وخيولها، وكل من يركب معها. | Une famille, ses chevaux, et tous ceux qui les accompagnent. |
| `ride.crew.beginner` | Never ridden? We walk beside your horse. | أول مرة؟ نمشي إلى جانب حصانكم. | Jamais monté ? On marche à côté de votre cheval. |
| `ride.crew.quote` | The staff greeted us like old friends. | (English, marked `lang="en"`) | (English, marked `lang="en"`) |
| `ride.crew.quoteBy` | Google review, July 2025 | تقييم على Google، تموز 2025 | Avis Google, juillet 2025 |
| `ride.shot.pines` | Into the pines. | بين أشجار الصنوبر. | Entre les pins. |
| `ride.shot.river` | Along the river. | على ضفة النهر. | Au bord de la rivière. |
| `ride.shot.ridge` | Up on the ridge. | فوق، على الجبل. | Là-haut, sur la crête. |
| `ride.shot.snow` | Even in the snow. | وحتى في الثلج. | Même dans la neige. |
| `ride.cross.title` | Five riders set out to cross Lebanon. | خمسة فرسان انطلقوا لعبور لبنان. | Cinq cavaliers sont partis traverser le Liban. |
| `ride.cross.join` | In every region, local riders join in. | وفي كل منطقة، ينضم إليهم فرسان محليون. | Dans chaque région, des cavaliers locaux les rejoignent. |
| `ride.cross.plan` | The plan: about {km} km in {days} days, north to south. | الخطة: نحو {km} كلم في {days} يوماً، من الشمال إلى الجنوب. | Le plan : environ {km} km en {days} jours, du nord au sud. |
| `ride.cross.day` | km, day {day} | كلم، اليوم {day} | km, jour {day} |
| `ride.cross.title2` | Come ride your part of it. | تعالوا اركبوا حصّتكم من الطريق. | Venez en faire un bout avec nous. |
| `ride.cross.cta` | See the multi-day rides | شاهدوا الرحلات الطويلة | Voir les randonnées de plusieurs jours |
| `ride.town.*` | Wadi Khaled, Shadra, Andaket, Akroum, Qammouaa, The Cedars, Tyre | وادي خالد، شدرا، عندقت، أكروم، القموعة، الأرز، صور | Wadi Khaled, Chadra, Andaket, Akroum, Qammouaa, Les Cèdres, Tyr |
| `ride.turn.title` | Your turn. | حان دوركم. | À vous. |
| `ride.turn.first` | First time? | أول مرة؟ | Première fois ? |
| `ride.turn.ride` | I ride. | أنا أركب الخيل. | Je monte déjà. |
| `ride.turn.group` | We're a group. | نحن مجموعة. | Nous sommes un groupe. |
| `ride.turn.groupRide` | Group ride | رحلة جماعية | Balade en groupe |
| `ride.turn.all` | See all rides and prices | شاهدوا كل الرحلات والأسعار | Voir toutes les balades et les prix |
| `ride.sunset.title` | Come ride with us. | تعالوا اركبوا معنا. | Venez monter avec nous. |
| `ride.share.cta` | Send to a friend | أرسلوها لصديق | Envoyer à un ami |
| `ride.share.message` | Let's go on a horse ride with these guys, it looks amazing: {url} | شو رأيك نروح نركب خيل مع هالشباب؟ شكلها بتجنّن: {url} | On va faire du cheval avec eux ? Ça a l'air incroyable : {url} |
