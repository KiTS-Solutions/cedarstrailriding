# Redesign v2: build plan to launch-ready

> **Launched 2026-12-15** on HostGator, not Vercel (`docs/launch-log.md`, `docs/HOSTING_HOSTGATOR.md`).
> This plan is kept as the build record; its Vercel and DNS steps no longer apply. The owner items at
> the end are still open unless the launch log or `PRELAUNCH_CHECKLIST.md` says otherwise.

Living plan for the 2026-10 → 2026-12 redesign of cedarstrailriding.com. It replaces the original
phase plan, which was kept outside the repo and is lost; phases 1–3 below match what was actually
shipped, and phases 4–7 are a reconstruction agreed with KiTS on 2026-12-09.

**Definition of done:** launch-ready on the `/v2/` GitHub Pages preview — everything built,
tested and QA'd, plus a sign-off pack for the owner. Going live (merge to `main`, Vercel, DNS)
is a separate step that needs owner sign-off, a client-owned Vercel account and HostGator DNS
access (see `PRELAUNCH_CHECKLIST.md` § Hosting).

**Working rules:** every phase is a branch off `redesign/v2` with a PR into `redesign/v2`, never
into `main`. Claude pushes, opens PRs and (since 2026-12-09) merges them itself once `npm run check`,
`npm run build` and the full Playwright suite pass; KiTS reviews after the fact. Facts come only from
`brief/` (latest owner answers: `brief/18_client_answers_2026-12-04.md`); never invent them.

| # | Phase | Status | Where |
|---|---|---|---|
| 1 | Foundation: self-hosted fonts, tokens, loader removal | Merged 2026-10-02 | PR #18 |
| 2 | Page bands, trail cards, designed empty states | Merged 2026-10-02 | PR #20 |
| — | Owner content: price list, renamed trails, rider rules, map pin | Merged 2026-12-09 | PR #21 |
| 3 | CSS-first motion system (reveals, ribbon, view transitions) | Merged 2026-12-09 | PR #22 |
| 4 | Client footage and photos (2026-12 media drop) | Merged 2026-12-09 | PR #25 |
| 5 | Trust and legal: privacy page, consent for GA4/Pixel | Merged 2026-12-09 | PR #24 (+ setup walkthrough #23) |
| 6 | QA fixes: per-page metadata, OG, 404, i18n chrome, a11y | Merged 2026-12-09 | PR #26 |
| 7 | Owner sign-off pack (go-live runbook = `docs/SETUP_WALKTHROUGH.md` § 10) | Merged 2026-12-09; awaiting owner reply | PR #27, `docs/OWNER_SIGNOFF.md` |
| 8 | Performance and hardening: hero LCP, lighter phone clip, Arabic font trim, CSP, gzip test server | Merged 2026-12-09 | PR #29 |
| 9 | Smoother scrolling (no per-frame compositor work over footage) + fill image placeholders from footage | Merged 2026-12-10 | PR #35, #36, #37 |
| 10 | Home motion, depth and 3D: scroll-driven depth layer, stats row, ride steps, lazy WebGL cedar and ridge scenes | In review 2026-12-10 (`redesign/p10-motion`); desktop DPR 1 frame bar met, retina and phone not verified | Spec `docs/superpowers/specs/2026-12-10-home-motion-depth-design.md`, plan `docs/superpowers/plans/2026-12-10-home-motion-depth.md` |

## Phase 4 — footage and photos

Source: `~/ghanem/0 Media for Website CTR/` (16 GB, 20 clips + 4 photos; outside the repo, never
committed). All clips are 8-bit Rec.709 (no log/HLG grading needed); most have no audio track.
Shortlist and proposed placement: [`footage-picklist.md`](footage-picklist.md).

1. KiTS approves or edits the pick list.
2. `scripts/encode-footage.sh` (new, modelled on `scripts/encode-hero-v2.sh`): trims each picked
   range to a short seamless loop, encodes H.264 MP4 at 1080p and 720p (landscape) or 1080×1920
   and 720×1280 (portrait), no audio, `+faststart`, plus a WebP poster. Masters stay outside git.
3. Wire-up: a landscape hero variant for wide screens (the vertical v2 hero stays on phones),
   page-band clips, gallery tiles and the OG image from the photos.
4. Rule kept from phase 2: trail cards only ever show a photo **of that trail**. No clip is
   assigned to a named trail until the owner says where it was filmed.
5. Re-run Lighthouse after encoding: the video weight changes LCP and bytes.

## Phase 5 — trust and legal (needs input)

- Privacy policy page in EN/AR/FR. Lebanon's Law 81/2018 (electronic transactions and personal
  data) applies; GDPR applies to EU visitors; Meta requires a policy for the Pixel. Needs the
  registered business name and a privacy contact (questionnaire Q6, unanswered).
- Consent for GA4 and the Meta Pixel (both off until their IDs exist).
- Testimonials on AR/FR pages: keep English with a label, or commission translations (open).

## Phase 6 — QA

Baseline audit on the phase 3 build, then a final pass after phase 4: Lighthouse at 375 px and
1440 px on `/`, `/ar/`, `/fr/` (LCP < 2.5 s, CLS < 0.1), accessibility (WCAG AA), RTL overflow and
bidi checks on every `/ar/` page, JSON-LD validation (Google Rich Results Test), real iPhone
Safari and mid-range Android on mobile data.

## Phase 7 — sign-off pack

One document for the owner: preview link, screenshots per page and language, every assumption
made on his behalf (see `brief/18` § 5), the open questions, and the rights confirmations needed
for footage, photos and testimonials. Plus a go-live runbook (merge to `main`, Vercel project,
env vars, HostGator `A` + `www` records only).

## Phase 8 — performance and hardening

Keeps autoplay on every device (KiTS decision, 2026-12-09). Hero clip starts after poster paint +
`load` + idle, and the video layer sits 1 px inside the poster so the poster stays the LCP element;
phone clip re-encoded at CRF 34 (1.18 -> 0.70 MB); IBM Plex Sans Arabic 700 dropped; CSP header in
`vercel.json`, enforced in e2e via `scripts/static-server.mjs` (which also gzips text now). Not
doable from here: real-device pass and Google's Rich Results Test on the production domain.

## Phase 9 — smoothness and media fill

- **Smoothness (PR #35):** the jank was compositor-side (blend modes, CSS blur and an animated
  light-shaft layer over playing video), not main-thread. Removed the shafts and blends, baked the
  section-backdrop blur into 180×320 `-soft.mp4` clips, canvas-side blur for mirrored backdrops,
  no header `backdrop-filter`. Dropped frames while scrolling at 1440×900: home 41–49% → 0–6%.
- **Media fill (PR #36):** every trail card and groups experience card now shows a representative
  still from CTR's footage (`scripts/encode-card-stills.sh`); the gallery's "coming soon" tile is a
  muted footage loop. Horses stay placeholders by decision (KiTS, 2026-12-10). The stills are not
  claims about where each trail goes — the owner should replace them with per-trail photos.

## Phase 10 — home motion, depth and 3D

Goal: give the home page depth and scroll-driven motion without breaking Phase 9's smoothness work.
Spec and plan are in `docs/superpowers/`; the engine rules are in `CLAUDE.md` § Home motion & 3D.

**What shipped (home page, EN/AR/FR):**
- Motion and depth primitives: scroll-driven word reveals, count-up numbers, pointer tilt cards (not
  over video), a trail thread that draws down the page, star-row fill, FAQ/contact polish, a hero
  scroll cue and exit. Transform, opacity and SVG `stroke-dashoffset` only; reduced motion shows the
  finished state.
- New sections: a stats row (`StatsRow`) and "your ride, step by step" (`RideSteps`), plus a
  multi-day trek scale (`TrekScale`) and a groups bento. Numbers come from `src/data/homeStats.ts`
  (`brief/05_site_facts.json`), not from locale strings.
- Two WebGL scenes on the home page only, a cedar (About panel) and a trail ridge (Trails band), built
  with OGL in a lazy chunk: one canvas reparented between `Scene3D` mounts, a loader gate (nothing
  before hero play or 4 s after load, none under reduced motion / Save-Data / low memory / no WebGL),
  two quality tiers with a frame-time governor, SVG fallbacks that fade out under `data-ready`, and
  `ctr-3d-off` for the session when 3D bails. The lazy chunk is 19,579 B gz against a 51,200 B budget
  (`npm run check:3d-budget`).
- Arabic line-height and spacing for headings and copy were adjusted site-wide (Task 10), checked on the
  inner `/ar/` pages before and after.

**Rulings made on the way** (recorded so they are not re-opened by accident):
- **Scene progress is measured on the mount box**, not the closest section as the plan said: section
  progress left ridge lines at most ~77% drawn and the cedar ~60% assembled at phone centre; the spec's
  "cedar assembled when centred, lines draw as it scrolls" is met only by mount-box progress. The SVG
  fallback fades out under `data-ready` for the same reason.
- **Governor drop test uses 28 ms frames, not 30 ms:** the plan's own 30 ms test input sat inside the
  governor's capped band and contradicted its algorithm; the algorithm (spec-derived) is unchanged.
- **Hero panel tilt stays dormant:** the live `HERO_VARIANT` is "v3" (bleed, landscape drone loop), not the
  v2 portrait panel the spec assumed. The tilt exists for v2 and is skipped under v3; the scroll cue and
  exit are live on all layouts. (User decision, 2026-12-10.)
- **`overflow-hidden` -> `overflow-clip`** on #trails, #treks, #about, #horses and testimonials:
  `overflow-hidden` makes a scroll container and froze `view()` timelines at a static mid-state.
- **Cedar outline reshaped** into wider drooping cloud-like tiers after the first visual review
  (user-approved).
- **Trek days 1 / 3 / 8** (`offerings.trek_days`) stays; the owner must confirm the minimum
  (`OWNER_SIGNOFF.md` 4.22).
- **Tier-0 without a flag fixed:** a failed engine chunk fetch now sets `ctr-3d-off` (shared
  `session-off.ts`), so it disables 3D for the rest of the tab session. That is a deliberate judgement
  call: a deploy swapping hashed files should not retry per scroll.
- **Idle-sliced scene builds (Task 12a, user option A):** scene geometry and programs are built in idle
  slices ahead of need and warmed off screen. Output is byte-identical (frozen sha1 hashes in
  `tests/unit/three-d.test.ts`). No dpr or visual change.

**Measurement** (`scripts/measure-frames.mjs`, PR #35 method: scroll at 1,200 px/s, one `scrollTo` per
frame, rAF interval > 25 ms = dropped, > 50 ms counted; headless Chromium on **software WebGL
(SwiftShader)**; local static server with the real CSP and gzip; **DPR 1 unless stated**). The host is
shared and was loaded in every batch (1-minute load average 4 to 20), so these numbers are pessimistic for
software GL and noisy; before/after rows were interleaved in the same batch. "Before" = `redesign/v2`
(no 3D) and `8fd887e` (before Task 12a); "after" = Task 12a (`0bae85d`, same code as HEAD apart from tests).
Median [min-max] of 6 runs per row.

| Viewport | Build | Dropped frames | Runs > 8% | Frames > 50 ms | Runs > 2 |
|---|---|---|---|---|---|
| 1440x900, DPR 1 | redesign/v2 (no 3D) | 4.73% [4.72-5.31] | 0 | 0 [0-1] | 0 |
| 1440x900, DPR 1 | before 12a, governor on | 6.46% [5.89-6.67] | 0 | 2 [2-3] | 2 |
| 1440x900, DPR 1 | **after 12a, governor on** | **6.09% [5.90-6.10]** | 0 | **2 [1-2]** | **0** |
| 1440x900, DPR 1 | after 12a, governor off | 6.36% [5.87-7.26] | 0 | 0 [0-1] | 0 |
| 375x812, 4x CPU | redesign/v2 (no 3D) | 2.10% [1.63-2.34] | 0 | 0 [0-1] | 0 |
| 375x812, 4x CPU | before 12a, governor on | 3.53% [2.57-7.77] | 0 | 3.5 [1-4] | 4 |
| 375x812, 4x CPU | **after 12a, governor on** | **2.96% [2.21-13.88]** | 1 | 1.5 [0-11] | 1 |
| 1440x900, **DPR 2** | before / after 12a | 6.58% [5.74-7.10] / 5.67% [5.45-7.14] | 0 | 5.5 [4-8] / 6 [2-13] | not recorded |

The one 13.88% phone run coincided with an external load spike. Before Task 12a the desktop > 50 ms bar
FAILED (pooled over 18 runs: dropped median 6.99%, 2 of 18 runs over 8%, frames > 50 ms median 3, 10 of
18 runs over 2). Task 12a (user option A) spread scene start-up across idle slices; the first-ready long
frame fell from 83-117 ms to 50-67 ms.

**Verdicts, honest about load and software GL:**
- **Desktop, DPR 1: bar met after 12a** (dropped <= 8% on every run; frames > 50 ms median 2, no run over 2).
  The remaining 50-67 ms frame is the ridge's first full-size draw: a ~54 ms GPU-process task behind a
  synchronous `ReadPixels` in headless software GL (Chrome trace). On a real GPU that readback does not
  exist, but there is no real-GPU number.
- **Retina (DPR 2): NOT met.** About 6 frames > 50 ms per run (canvas fill is 2.25x), measured at host load
  9-20, so it needs a quiet host and ideally a real GPU. Tier 2 caps dpr at 1.5. No dpr change was approved.
- **Phone: UNVERIFIED.** 375x812 at 4x CPU throttle on software GL is not evidence for phone GPUs. The
  dropped-frame median passes (2.96%); the single 13.88% run was under a load spike. A real mid-range
  Android and an iPhone (including low-power mode) pass is still owed by KiTS.
- **Lighthouse (mobile, local server, median of 3, `0bae85d`):** `/` performance 100, `/ar/` 99, `/fr/` 99-100;
  LCP 1.73-1.88 s on `/` and `/fr/`, 2.03 s on `/ar/`; CLS 0; TBT 0-3 ms; accessibility 97 on all three,
  identical on `redesign/v2`. Lighthouse does not scroll, so the 3D chunk is not loaded in these runs; they
  measure the page, not the 3D cost. The accessibility 97 is a pre-existing contrast failure
  (`<figcaption>` gold `#d6ac29` on cream `#fbf7ee`, 2.0:1), not fixed here.
- **Known gaps:** retina > 50 ms (above); a failed chunk fetch disables 3D for the tab; `warmUp` and the
  one-frame settle are untested on a real GPU, Safari (no `requestIdleCallback`) and iOS; the tier 2 -> 1
  change frame (67-83 ms) is untouched.

**Open after this phase:** owner approval of the new copy (`OWNER_SIGNOFF.md` 4.21) and the trek-day minimum
(4.22); the sign-off pack PDF must be re-sent (the old one, 2026-12-09, no longer matches the home page or
the Arabic spacing); KiTS' real-phone smoothness check.

## Ride with us (2026-12-26, branch `feat/ride-with-us`)

The visual overhaul after launch, in three stages: homepage, then ride pages and booking, then the other
pages and the live upload. Design: `docs/superpowers/specs/2026-12-26-ride-with-us-design.md`; stage 1 plan:
`docs/superpowers/plans/2026-12-26-ride-with-us-stage-1-homepage.md`.

**Stage 1 (homepage) is built.** It replaces the Phase 3 and Phase 10 homepage: the hero, stats, ride steps,
3D scenes and OGL are gone (tag `v2-launch` keeps the launched version). The live site is unchanged until
a new build is uploaded after stage 3.

- **Lighthouse (mobile profile, local server, 3 runs of `/`):** performance 100 / 100 / 100, LCP 1.05 s each,
  CLS 0.000, blocking time 0 ms. `/ar/` and `/fr/`, one run each: the same. Accessibility, best practices
  and SEO 100 in all three languages.
- **Film downloaded on a full scroll:** 8.2 MB at 1440 px (limit 12), 4.5 MB at 390 px (limit 5).
- **Not checked yet:** a real iPhone and a real mid-range Android.
- **Before it goes live:** the owner's approval of the recognisable people (the waving rider, the riders
  and guides in the pine clip), and a native read of the new Arabic and French.

**Stage 2 (ride pages and booking) is built** (branch `feat/ride-pages`; plan:
`docs/superpowers/plans/2026-12-26-ride-with-us-stage-2-rides-and-booking.md`). 36 ride pages (12 rides, three
languages), `/trails/` as one list with filters, a booking form with six questions and the ride already chosen.

- **Lighthouse (mobile profile, local server, median of 3):** `/trails/` 99, LCP 2.25 s;
  `/trails/wild-pines/` and `/trails/barouk-cedars-trail/` 100, LCP 0.90 s; `/contact/` 100, LCP 1.58 s.
  CLS 0.000 on all four; accessibility, best practices and SEO 100. On a ride page the measured element is
  the name, because Chrome does not count a picture that fills the screen; the picture itself (up to
  200 KB on phones) arrives a little later.
- **Not checked yet:** a real iPhone and Android, and one real booking arriving in the owner's inbox.

**Stage 3 (the other pages and the cleanup) is built** (branch `feat/remaining-pages`; plan:
`docs/superpowers/plans/2026-12-27-ride-with-us-stage-3-pages-and-cleanup.md`). About, groups, treks, horses,
gallery, FAQ, contact, privacy and the 404 have the new look, each under one sharp full-width picture; horses
is one picture and one sentence; the gallery opens full screen; the earlier look, its fonts, films, pictures
and scripts are gone (tag `v2-launch` and commit `35e500c` keep them).

- **Lighthouse (mobile profile, local server, median of 3):** `/horses/` 100, LCP 1.80 s; `/contact/` 100, 1.65 s;
  `/trails/` 99, 2.25 s; `/gallery/` 98, 2.40 s; `/ar/groups/` 97, 2.48 s. CLS 0.001 at most; accessibility, best
  practices and SEO 100. `/` came out at 3.3 / 1.05 / 3.3 s: an error of the estimate. With the slow line really
  applied (`--throttling-method=devtools`) it is 1.65 / 1.64 / 1.60 s, and `/ar/groups/` 2.16 / 2.11 / 2.11 s.
- **Next: the live upload**, once the first section of `PRELAUNCH_CHECKLIST.md` is done.

## Where we stopped before that (2026-12-10)

Redesign preview is complete: Phase 10 merged into `redesign/v2` (PR #39) and `/v2/` is redeployed with it.
Final gate on the branch head (0840e70, host load 12-19): `npm run check` 0 errors, `npm run test:unit` 65 passed,
`npm run check:3d-budget` 19,579 B gz of 51,200, Playwright 238 passed / 5 skipped / 1 failed (an `/ar/` reveal
test caught a heading mid-fade; it passed 12/12 alone at the same load). Task 13's earlier gate: 235 passed /
5 skipped / 0 failed on its second full run. Mobile Lighthouse (local build): `/` 100, `/ar/` 99, `/fr/` 99-100.
Open items:

- **Owner:** reply to the sign-off pack (`docs/OWNER_SIGNOFF.md` items 4.1–4.22 to approve,
  5.1–5.11 to send — 4.21 and 4.22 are new with Phase 10: the home stats and ride-step copy, and the
  trek-day range 1 to 8). **KiTS must re-send the PDF**: `docs/signoff/CTR-website-signoff-pack-2026-12-10.pdf`
  replaces the 2026-12-09 copy the owner has.
- **KiTS:**
  - real-device pass (iPhone Safari incl. low-power mode, mid-range Android on mobile data), including the
    scroll-smoothness check of the Phase 10 3D scenes on a real phone (software-GL numbers are not evidence);
  - keep `horse-hero-v2/horse-lebflag.MOV` (150 MB, git-ignored) somewhere durable;
  - decide whether the three text-only cards get photos too ("Lebanon By Saddle" on /trails/,
    "The 8-Day Trek" on /treks/, the About body) — left as styled text cards on purpose.
- **Launch:** follow `PRELAUNCH_CHECKLIST.md` § Hosting and `docs/SETUP_WALKTHROUGH.md` § 10 (client-owned
  Vercel, env keys, apex `A` + `www` `CNAME` only at HostGator, merge `redesign/v2` into `main`), then
  the post-launch checks (consent banner with real IDs, Rich Results Test, Lighthouse with real photos).

## Still owed by the owner

Deposit and weather-cancellation terms · minimum rider age · Lebanon By Saddle schedule link ·
registered business name and privacy contact · privacy policy review · founder story, horses,
team · verbatim testimonial approval · approval of the new EN copy and AR/FR drafts
(`src/i18n/REVIEW_NOTES.md`) · GA4 and Meta Pixel IDs · Vercel account and DNS access.

Settled 2026-12-09: brand spelling "Cedars Xtreme"; all footage and photos are CTR's own and free to
use; the site never states where footage was filmed (so no per-location confirmation is needed).
