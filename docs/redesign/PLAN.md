# Redesign v2: build plan to launch-ready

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

## Where we stopped (2026-12-10)

Redesign preview is complete and green (check 0 errors, 153 e2e passed / 4 skipped; mobile
Lighthouse on the preview: home 99–100, trails 100). Nothing is in progress. Open items:

- **Owner:** reply to the sign-off pack (`docs/OWNER_SIGNOFF.md` items 4.1–4.20 to approve,
  5.1–5.11 to send — 5.11 is new: OK the representative trail-card stills or send a photo per trail).
- **KiTS:**
  - real-device pass (iPhone Safari incl. low-power mode, mid-range Android on mobile data);
  - keep `horse-hero-v2/horse-lebflag.MOV` (150 MB, git-ignored) somewhere durable;
  - delete the stale remote branch `redesign/p4-footage`;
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
