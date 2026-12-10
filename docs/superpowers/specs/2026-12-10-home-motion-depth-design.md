# Home page: motion, depth and a 3D centrepiece (redesign Phase 10)

Date: 2026-12-10 · Branch: `redesign/p10-motion` off `redesign/v2`, PR into `redesign/v2` (never `main`).
Approach chosen by KiTS: **A — CSS-first motion everywhere + one lazy-loaded WebGL centrepiece.**

## 1. Intent

KiTS's read of the current preview: the hero is premium, everything below it is "plain and dry,"
lacking animation, movement and 3D. They want the page taken to a clearly higher visual and UX
level, and asked for all three ingredients: a real 3D scene, depth and movement built from CTR's
own footage, and a page that stops repeating itself.

Diagnosis (from `src/sections/HomeSection.astro` and `docs/signoff/full/en-home-1440.jpg`): below
the hero, 9 sections share one recipe — centered serif h2, then a grid of cream cards, alternating
with dark-green video-backdrop bands. Motion today is limited to scroll-linked fade-rise on h2s,
gold-rule draw, the trail-name ribbon drift, and card hover. The monotony of layout is as much the
problem as the lack of motion, so this phase changes **section shapes** as well as adding motion.

Success = a visitor scrolling the home page on a laptop feels a guided, cinematic journey with one
"wow" 3D moment, and a visitor on a mid-range Android phone over mobile data still gets a fast,
smooth page.

## 2. Goals

1. Every home section gets a distinct layout and its own motion idea (section-by-section in § 6).
2. One real WebGL scene (two mount points sharing one engine, § 5): a stylised low-poly ridge with
   gold trail lines drawing across it, and a particle cedar that assembles.
3. Depth from footage: 3D-tilt cards, layered parallax built from existing stills/posters.
4. Hero additions (§ 6.1): pointer-reactive tilt on the portrait panel, a scroll cue, and an exit
   that hands off into the page instead of ending at a hard edge.
5. A gold "trail thread" that visually connects sections as the page scrolls.

## 3. Non-goals and anti-goals

Non-goals:
- No smooth-scroll library (no Lenis/Locomotive), no scroll hijacking, no horizontal pinned galleries.
- No GSAP / Three.js / Framer Motion. No new features (filters, booking flow changes, new pages).
- Inner pages are out of scope except where a shared component changes (TrailCard tilt, `data-reveal`).
- No new facts. No change to prices, contact facts, or copy meaning.

Anti-goals (a failure even if it "works"):
- Mobile Lighthouse on `/` drops below 95, LCP ≥ 2.5 s, or CLS ≥ 0.1.
- Scrolling jank returns: dropped frames while scrolling `/` at 1440×900 above ~8%
  (Phase 9 measured 0–6%; same method, see PR #35).
- Expensive compositing over playing video (what Phase 9 / PR #35 actually measured): no CSS
  `filter`, `backdrop-filter`, `mix-blend-mode`, large/full-bleed layers that repaint every frame,
  pointer-driven highlight gradients, or a transparent WebGL canvas directly over footage (a canvas
  inside an opaque panel is fine). `transform`/`opacity` on cards, text and small SVG draws are
  fine — the existing h2 reveals already do this. *(Clarified 2026-12-10 during planning.)*
- Motion that animates on its own for more than 5 s without a pause control (WCAG 2.2.2). All new
  motion is scroll-driven, pointer-driven, or a one-shot ≤ 1.5 s.
- Content hidden until JS runs. Server-rendered HTML must show the finished state.
- The 3D terrain reads as a real map or route. It is a stylised, generic ridge; the site never
  states where footage was filmed and never shows trail routes it doesn't have.
- Arabic text broken by per-letter animation (letter joining). Text reveals are per word or per line.

## 4. Constraints (from the project, not negotiable here)

- Astro static, Tailwind v4, minimal client JS; copy only via `src/i18n/locales/*.json` +
  `useTranslations()`. Any new string is drafted in EN/AR/FR and logged in
  `src/i18n/REVIEW_NOTES.md` (strings after 2026-10-01 need their own review).
- Facts only from `brief/05_site_facts.json` via `siteSettings`/`trails.ts`. Numbers shown in any
  stat/count-up must come from data (e.g. 4.9 Google, 5.0 TripAdvisor, trail count from
  `trailsIn(...)`, 8-day trek, 40-min shortest ride) — never typed into a component.
- RTL: every effect mirrors correctly under `html[dir="rtl"]` (line draw starts at inline-start,
  tilt/parallax directions, pinned layouts). No horizontal overflow on any `/ar/` viewport.
- Reduced motion: under `prefers-reduced-motion: reduce` nothing moves; WebGL doesn't load;
  the static fallback shows. Same for `Save-Data`, no WebGL support, and very-low-end hints
  (`navigator.deviceMemory <= 2` — builder may tune, but must not exclude typical mid-range phones).
- **3D runs on phones too (KiTS decision, 2026-12-10: "our audience primarily uses phones").**
  Phones are the primary target for the 3D, not an afterthought — see § 5 "Phones".
- Browser support follows Phase 3: scroll-driven CSS (`animation-timeline`) where supported,
  finished content elsewhere (Firefox). Behaviour that must work everywhere (pinned step state)
  uses IntersectionObserver, not view timelines.
- CSP in `vercel.json`: the 3D chunk is self-hosted, so no new origins. No `unsafe-eval`
  (shaders are strings compiled by WebGL — fine). Smoke test must stay violation-free.
- Fonts via the `--font-display` / `--font-body` tokens only.
- Animate `transform`/`translate`/`scale`/`rotate`/`opacity` only; never layout properties.

## 5. The 3D engine

- **Library:** a small WebGL library — OGL is the default pick — or hand-written WebGL2 if that
  comes out smaller. Budget: **≤ 50 KB gzipped for the entire 3D chunk** (library + scene code +
  shaders). Verify OGL's current size/API with Context7 at plan time; if it can't meet budget, go raw.
- **Loading:** one dynamic `import()` triggered by an IntersectionObserver with a generous
  rootMargin (~1 viewport) on either mount point. Nothing 3D in the initial bundle. Must not
  delay LCP (hero poster) or the hero clip start.
- **Rendering:** render only while a mount point is on screen (pause rAF otherwise); DPR capped at
  1.5; canvas sized to its box with ResizeObserver; context loss handled (fall back to static).
  Scene state is a pure function of scroll progress of its section (scrubbed, not autoplayed);
  a gentle pointer parallax (≤ 3°) is allowed on fine pointers.
- **Placement rule:** neither canvas sits over or under a playing `<video>`.
- **Scene 1 — "The ridge" (Trails section header):** low-poly ridge mesh (procedural heightmap,
  seeded, deterministic), warm palette from the site tokens (cedar-deep, sand, gold), soft
  fog/depth gradient. Gold polylines lie on the surface — one per trail card shown below (count
  from data, not meaningful as routes) — and draw in as the section scrolls through; the camera
  dollies slowly along the ridge with scroll. Faceted flat shading, no textures (keeps bytes tiny).
- **Scene 2 — "The cedar" (About band, § 6.3):** a few thousand points scattered at scroll start
  converge into a Lebanon-cedar silhouette (sampled from an SVG path or point set shipped as a
  small typed array), gold on cedar-deep. Fully assembled by the time the section is centered.
- **Fallback (both):** a static inline SVG / WebP rendered from the same data (layered ridge
  silhouettes with gold lines; a cedar silhouette), shown by default in the HTML. The canvas
  fades in over it only after its first frame renders. No layout shift — the mount box has a
  fixed aspect ratio either way.
- `aria-hidden="true"` on both; purely decorative.
- **Phones (coarse pointer / below `md`) get both scenes**, tuned for them:
  - lower DPR cap (≈1.0–1.25), lighter mesh and fewer cedar points (builder sets tiers);
  - scroll-driven only (no device-orientation tilt — iOS would prompt for permission);
  - at most one scene renders at a time, and only while on screen;
  - **runtime bail-out:** the engine measures frame time over its first ~60 frames and then
    continuously; if it can't hold ~45 fps (builder tunes the threshold), it drops a quality
    tier, then falls back to the static illustration for the rest of the visit (remembered in
    `sessionStorage`);
  - the 3D chunk still loads only near the section, after the hero clip has started.

## 6. Section-by-section design

Shared primitives (new, in `global.css` + one small script):
- `tilt-card`: pointer-driven 3D tilt (max ~6°) with an inner image layer translated in Z for
  depth and a soft moving highlight; fine pointers only; RTL-safe. Used by pathway, trail,
  groups and horse cards.
- `stagger`: children of a grid reveal in sequence (CSS `--i` index + scroll timeline delay).
- `word-reveal`: per-word opacity/rise tied to scroll, server-rendered as plain text; words wrapped
  at build time in Astro, never per letter.
- `count-up`: renders the final value in HTML; on first view animates from 0 (one-shot ≤ 1.2 s),
  respects locale digits as the site already renders them; `aria-label` holds the final value.
- `trail-thread`: one SVG gold path running down the page margin between sections, drawn with
  scroll (stroke-dashoffset on a view timeline); hidden below `lg`. *(Builder-check call:)* it
  runs only through light sections and is clipped/hidden across the dark video-backdrop bands, so
  nothing animated sits over playing video.

### 6.1 Hero (`ScrollHero.astro`)
- Pointer-reactive tilt/parallax on the portrait panel (wide screens, fine pointers): panel rotates
  ≤ 4°, its poster/video layer counter-shifts slightly. Transform only — no filters over the video.
- Scroll cue at the bottom edge (animated chevron/line, one-shot loop ≤ 5 s then rests).
- Exit hand-off: as the hero scrolls out, the content column scales to ~0.96 and fades, the panel
  lifts slightly — scroll-driven CSS, transform/opacity only.
- No change to LCP strategy (poster stays LCP; clip starts after load + idle, per Phase 8).

### 6.2 Pathways (3 cards)
- Become `tilt-card`s with depth image layer; staggered reveal. Replace the current hover
  blur-recede of siblings with opacity-only recede (cheaper, pairs with tilt).

### 6.3 About band → split layout + cedar + stats
- Two columns on `md+`: the particle cedar (Scene 2) on one side; on the other the heading, body,
  and the quote as a large `word-reveal` pull-quote.
- A stats row under it with `count-up`: Google rating (4.9), number of trails, longest trek in
  days (8), shortest ride in minutes (40) — all from data. *(Builder-check call:)* "number of
  trails" = the trails shown on home (`trailsIn("shouf","historical","special")`), the same
  count that drives the ridge's gold lines; TripAdvisor 5.0 stays out of the headline stats (it
  rests on 6 reviews) and keeps its place in the testimonials line. Reuses existing strings where possible; any label that
  doesn't exist yet is a new string (logged).
- The gallop soft-loop backdrop stays, but the cedar canvas sits in its own opaque/solid panel
  area — not over the video (placement rule). Builder decides exact composition.

### 6.4 Trails
- Ridge scene (Scene 1) as a wide header band above the cards, heading overlaid on it.
- Cards: `tilt-card` + `stagger`. Phone carousel unchanged (no tilt on coarse pointers).

### 6.5 "Your ride, step by step" (new, after Trails, before the ribbon)
- Sticky pinned block: a fixed visual on one side (a footage still per step, crossfading), and
  4 short steps scrolling past on the other; the active step highlights (IntersectionObserver).
- Steps are built **only from existing facts**: book (WhatsApp/form), meet at the base in
  Samqaniyeh, gear up (free safety gear), ride (40 min to full day, any experience level). Step
  titles/one-liners are **new strings** → EN/AR/FR drafts + REVIEW_NOTES entry.
- On phones: no pinning; a simple vertical timeline with the gold thread.

### 6.6 Trail ribbon
- Keep; add a second, smaller row drifting in the opposite direction (trail groups or the same
  names), still scroll-driven only.

### 6.7 Treks
- Keep the sharp ridge clip + mirrored backdrop. Add depth: the text column and the clip panel
  move at different scroll speeds (parallax), and the "1–3 days → 8-day" range is visualised as a
  small gold scale/timeline drawn on scroll (values from data).

### 6.8 Groups → bento
- Replace the video + stacked text cards with an asymmetric bento: the group clip as the large
  tile, the three experience types as tiles using the existing `exp-*` stills, `tilt-card` on each.
  *(Builder-check call:)* the video tile gets transform-only tilt — no moving highlight layer over
  the playing clip.

### 6.9 Horses
- Placeholders stay (decision 2026-12-10). Give them presence: the medallion gets a slow
  scroll-linked rotation and the cards `tilt-card` + stagger. No invented names.

### 6.10 Testimonials
- Larger editorial treatment: oversized gold quote mark that draws in, quotes `stagger` in.
  No autoplay carousel. *(Builder-check call, KiTS to confirm:)* no per-quote stars —
  `Testimonial` has no rating field and inventing one breaks the no-invented-facts rule. Instead,
  the existing aggregate line ("Rated 4.9 on Google · 5.0 on TripAdvisor") gets one star row
  that fills on view.

### 6.11 FAQ and Contact
- FAQ: keep; add a rotating +/× icon and a gold rule draw on open.
- Contact: the heading block gets the `word-reveal`; form fields get a gold underline that draws
  on focus. No change to form behaviour, honeypot, Turnstile or Web3Forms.

## 7. Testing and verification

- Extend `tests/smoke.spec.ts` (no new suite):
  - no 3D chunk is requested before the Trails section nears the viewport;
  - with reduced motion: no canvas, fallback SVG visible, all section text visible;
  - with WebGL unavailable: fallback visible, no console errors;
  - count-up elements contain the data-derived final value in the HTML;
  - `/ar/`: no horizontal overflow at 375 and 1440; new strings render in Arabic;
  - CSP: zero violations (existing guard).
- `npm run check`, `npm run build`, full Playwright suite green.
- Lighthouse mobile on `/`, `/ar/`, `/fr/` ≥ 95; LCP < 2.5 s; CLS < 0.1.
- Dropped-frames measurement at 1440×900 per the PR #35 method, ≤ ~8%, **and on phone emulation
  (375 px, 4× CPU throttle) through both 3D sections**, same bar.
- Real-device check on a mid-range Android and an iPhone (incl. low-power mode) before merge is
  recommended; it's already on KiTS's open list from Phase 9.
- Manual: Chrome, Safari, Firefox desktop; 375 px emulation; RTL visual pass (`rtl-audit` skill).
- Regenerate the home screenshots in `docs/signoff/` (the owner pack references them).

## 8. Delivery

Sub-phases, each its own commit series (one PR into `redesign/v2`, or one PR per sub-phase —
builder's call):
1. Shared primitives (tilt-card, stagger, word-reveal, count-up, trail-thread) + hero additions.
2. Layout reshapes: About split + stats, Step-by-step section, Groups bento, Treks scale,
   Testimonials, FAQ/Contact polish.
3. WebGL engine + ridge + cedar + fallbacks.
4. Measurement, tests, RTL pass, screenshots, docs (`PLAN.md` Phase 10, CLAUDE.md hero/motion notes).

## 9. Left to the builder

Exact easing/durations (use existing `--ease-*` / `--dur-*` tokens), precise tilt angles, the
cedar point count, heightmap seed and mesh resolution, which footage stills back each step, the
second ribbon's content, OGL vs raw WebGL2 (within budget), and whether sub-phases ship as one PR
or several.
