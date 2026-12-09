# Cedars Trail Riding: account and access setup walkthrough

Audience: the KiTS owner. Purpose: set up every account, ID and access the website still
needs so `redesign/v2` can go live on `cedarstrailriding.com`.

Prepared 2026-12-09. Console menus change often, so every service section links the official
documentation and says "menu names may differ slightly" where the doc and the live console
could disagree. Facts that could not be confirmed from official sources are collected in
§ 13 (Open points).


---

## 1. Executive summary

**What is left.** The redesign is built and previews on GitHub Pages
(`https://kits-solutions.github.io/cedarstrailriding/v2/`, redesign; root, v1). It is not live
because these things do not exist yet:

1. A **client-owned Vercel account** and project (production hosting).
2. A **Google Analytics 4** property (`PUBLIC_GA4_ID`) and a **Meta Pixel** (`PUBLIC_META_PIXEL_ID`).
3. Optionally a **Cloudflare Turnstile** widget (`PUBLIC_TURNSTILE_SITE_KEY`). See § 6: on the
   free Web3Forms plan Turnstile does not actually filter anything, so the recommendation is to
   skip it.
4. **HostGator DNS access** to point the apex `A` record and the `www` `CNAME` at Vercel.
5. **Google Search Console** and **Google Business Profile** access (sitemap, website link).
6. Several **content answers from the CTR owner** (§ 11).

The Web3Forms key (`PUBLIC_WEB3FORMS_ACCESS_KEY`) already exists and is already set as a GitHub
repo variable for the Pages preview. It only needs copying into Vercel and a delivery test.

**Time estimate.** About 4.5 hours of hands-on work in total, excluding the owner's content
answers (add 15 minutes if Turnstile is done despite the recommendation):

| Who | Hands-on time | Notes |
|---|---|---|
| KiTS | about 3.5 hours | about 2 hours of preparation, then about 1.5 hours on go-live day plus 30 minutes after |
| CTR owner | about 1 hour | logging in, approving, handing over access, sign-off |
| Elapsed | 2 to 5 days | dominated by the owner's response time, not by the work |

**Order to do it in.** The numbers in the checklist table are step IDs, not a strict sequence.
Do the steps in this order:

1. Settle Vercel ownership and plan (step 1). **Pro is required** (see § 4.1), so the owner must
   agree to a paid plan first; it gates everything else.
2. In parallel: create GA4 (3) and the Meta Pixel (4) and collect the IDs; verify Search Console
   (8); get HostGator access and the zone screenshot (9).
3. Import the repo and get a preview deploy (2); set the env vars (7); test the form (5).
   **Sequencing rule: do not put `PUBLIC_GA4_ID` or `PUBLIC_META_PIXEL_ID` into Vercel until the
   consent-banner work has merged into `redesign/v2`** (see § 3). As of 2026-12-09 the layout on
   `redesign/v2` still loads both tags as soon as an ID is set, with no banner.
4. Collect the content answers (§ 11). They gate sign-off, which gates the merge.
5. Go-live day (§ 10): sign-off, merge, attach domain, change two DNS records, verify, submit the sitemap.

**Blocked on the CTR owner** (KiTS cannot do these alone): creating or approving the Vercel
account; owning the GA4 property and Meta business portfolio (or explicitly delegating them);
HostGator login or delegated DNS access; Google Business Profile access; the content answers
in § 11; final sign-off to merge `redesign/v2` into `main`.

**KiTS can do alone:** the Web3Forms delivery test, Vercel project import and env vars (once
KiTS has access), Search Console sitemap submission (once verified), the Rich Results Test, and
all code changes.

---

## 2. Checklist table

"Claude needs back" is the exact value to paste into the hand-back message (§ 12).

| # | Step | Who | Time | Claude needs back |
|---|---|---|---|---|
| 1 | Vercel account owned by CTR on the **Pro** plan; KiTS added as member | CTR owner + KiTS | 20 min | Confirmation, team slug (e.g. `ctr`), plan chosen |
| 2 | Import `KiTS-Solutions/cedarstrailriding` into Vercel, first deploy | KiTS | 20 min | Preview URL (`https://….vercel.app`) |
| 3 | GA4 property and web data stream (create now; set the ID in Vercel only after the consent work merges) | CTR owner or KiTS (owner as Administrator) | 20 min | Measurement ID `G-XXXXXXXXXX` |
| 4 | Meta Pixel in Events Manager (same sequencing rule as step 3) | CTR owner or KiTS (owner's business portfolio) | 25 min | Pixel ID (numeric, about 15 to 16 digits) |
| 5 | Web3Forms: verify delivery to `info@cedarstrailriding.com` | KiTS | 15 min | "Delivered, not in spam: yes/no" |
| 6 | Cloudflare Turnstile widget (optional, usually skip) | KiTS | 15 min | Site key, or the word "skip" |
| 7 | Set env vars in Vercel (Production + Preview); the analytics IDs wait for the consent merge | KiTS | 10 min | Confirmation; redeploy URL |
| 8 | Search Console: Domain property verified (additive DNS `TXT`) | KiTS + HostGator access | 20 min | "Verified: yes", owner Google account email |
| 9 | HostGator DNS access confirmed, zone screenshot saved | CTR owner + KiTS | 15 min | Who holds the login; screenshot filed |
| 10 | Google Business Profile: owner and website link | CTR owner (or KiTS as Manager) | 10 min | Who is the verified owner |
| 11 | Content answers (§ 11) | CTR owner | owner's time | The answers themselves |
| 12 | Go-live day (§ 10): sign-off, merge, domain, DNS, tests | KiTS (owner approves) | 1.5 h | "Live", plus any failures |
| 13 | After go-live: sitemap, Rich Results Test, GBP link, Lighthouse | KiTS (+ owner for GBP) | 30 min | Results |

---

## 3. Before you start

- **Plan for a client-owned Vercel account.** The existing dormant KiTS Vercel project
  (`cedarstrailriding`, team "casio699's projects", SSO protection on) is not the production
  home. Ignore it, and delete it once the client project exists and the domain is attached
  there (Project Settings, General, Delete Project). Never attach `cedarstrailriding.com` to it.
- **Record a rollback anchor.** Tag `v1-baseline` marks the approved v1 site on `main`. Do not
  move or delete it.
- **Never touch these at HostGator:** `MX`, `SPF`, `DKIM`, `DMARC` records, and the nameservers.
  At launch only the apex `A` and the `www` `CNAME` change. There are two deliberate,
  owner-approved exceptions that do not alter any existing record's value: lowering the TTL on
  those same two records the day before launch (§ 10.1), and one additive `TXT` record for
  Search Console (§ 9.1). Both are optional: URL-prefix verification in Search Console needs
  no DNS record, but it only works once the domain serves this site, that is after cutover, and
  a longer TTL only makes rollback slower. Get the owner's explicit yes to each.
- **Keep secrets out of the repo.** The four `PUBLIC_*` values are public by design (they ship
  in the HTML), but still set them in the platform, not in committed files. `.env.example`
  lists them with no values. Any Turnstile or Web3Forms *secret* key stays in that vendor's
  dashboard, never in the repo or Vercel.
- **Consent gating and sequencing (important).** The consent work is being built in parallel
  and is **not on `redesign/v2` yet**: `src/layouts/BaseLayout.astro` currently runs
  `gtag("config", …)` and `fbq("init", …)` as soon as an ID is present. Setting either ID in
  Vercel before the consent PR merges would ship ungated tracking to real visitors, and Preview
  deployments would send hits too. So: create the accounts and collect the IDs now, but add
  `PUBLIC_GA4_ID` and `PUBLIC_META_PIXEL_ID` to Vercel only after the consent PR is merged, and
  confirm by reading `BaseLayout.astro` (it must reference a consent state before `gtag("config"`
  and `fbq("init"`) or by seeing the banner on a Preview.
- **What consent gating will look like (explains the empty reports).** With an ID set, a
  consent banner appears. GA4 runs under Google Consent Mode v2 with everything denied by
  default. The Meta Pixel does not load until the visitor clicks Accept. So while testing,
  **GA4 Realtime and Meta Test events can look empty until you click Accept on the banner**. This
  is intended, not a bug. With consent denied, Google still receives anonymised, cookieless
  pings used for modelling, but the standard reports will not show you as a user; do not use
  "nothing in Realtime" as the pass/fail test before accepting. (Visitors from Europe are a
  real share of CTR's tourists, and the site has FR content, which is why a banner and Consent
  Mode v2 are the right default.)

---

### 3.1 HostGator DNS access (step 9)

1. Ask the CTR owner who holds the HostGator login (cPanel or the HostGator customer portal).
   Prefer a **delegated** login or a screen-share session over passing the owner's password in
   chat. Never store the credentials in the repo or in this document.
2. Open the DNS zone editor (cPanel, Zone Editor, Manage; menu names may differ slightly) and
   take a full screenshot of every record with its TTL, dated. File it with the project
   records. It is the DNS rollback reference.
3. Confirm the zone is served by HostGator's nameservers (a public lookup on 2026-12-09 showed
   `hgns1.hostgator.com` and `hgns2.hostgator.com`). If it is not, stop and ask, because the
   edits in § 10 would then have to be made elsewhere.
4. Nothing is edited at this stage. The only early DNS change is the additive Search Console
   `TXT` record in § 9.1 and the TTL reduction in § 10.1.

---

## 4. Vercel (steps 1, 2, 7 and the domain in § 10)

Official docs:
- Create a project: https://vercel.com/docs/projects/managing-projects
- Vercel for GitHub (app install, missing repo, roles): https://vercel.com/docs/git/vercel-for-github
- Environment variables: https://vercel.com/docs/environment-variables
- Custom domains: https://vercel.com/docs/domains/working-with-domains/add-a-domain
- Deployment Protection: https://vercel.com/docs/deployment-protection
- Plans: https://vercel.com/docs/plans/hobby
- Git and private repositories (Hobby limits): https://vercel.com/docs/git
- Terms of Service, Hobby plan clause: https://vercel.com/legal/terms

### 4.1 Account ownership and plan (step 1)

1. The CTR owner signs up at `vercel.com/signup` with an email CTR controls (suggested:
   `admin@cedarstrailriding.com`, so the account is not tied to a KiTS personal address).
   Team name suggestion: "Cedars Trail Riding"; slug such as `cedars-trail-riding`.
2. Add KiTS: team **Settings, Members, Invite** (menu names may differ slightly). Role:
   **Member**. Vercel's docs say an Owner or Member can create projects; confirm in the
   access-roles table (https://vercel.com/docs/rbac/access-roles) that Member can also edit
   environment variables and domains, and grant Owner only if it cannot and the CTR owner agrees.
3. **Plan: Pro is required, not optional.** Two facts from Vercel's own documentation rule
   Hobby out for this project: (i) the Terms of Service state that the Hobby plan may be used
   "only ... for your personal or non-commercial use", and CTR is a business; (ii) Vercel's Git
   documentation states "You cannot deploy to a Hobby team from a private repository in a
   GitHub organization", and this repo (`KiTS-Solutions/cedarstrailriding`) is private and owned
   by an organisation. The Hobby comparison also lists team collaboration as Pro-only. So the
   CTR owner must put the team on **Pro** under CTR's own billing (Settings, Billing, Upgrade;
   the Hobby page quotes developer seats at USD 20 per user per month, viewer seats free). Get
   the owner's explicit agreement to the recurring cost before anything else. Do not run
   production on KiTS's own account.
   - **Committers need seats.** On Pro, Vercel only deploys a private-repo commit if the commit
     author is a member of the team and their GitHub login is linked to their Vercel account.
     Every person or tool pushing to the repo (KiTS staff, and the GitHub account Claude pushes
     under) therefore needs to be a team member, normally a paid Developer seat. In team
     Settings, Members, Collaboration, choose **Manual Approval** so seats are not added
     automatically (menu names may differ slightly).
4. The Vercel GitHub App must be installed on the GitHub organisation `KiTS-Solutions`. If the
   person importing is not a GitHub organisation Owner, GitHub sends the install request to
   an Owner for approval. The repo is private; the importing Vercel user needs to be an
   Owner, or a Member with write/admin on the repo. Outside collaborators cannot import.
   KiTS (as org owner) approves the install, choosing **Only select repositories** and ticking
   `cedarstrailriding`.
5. **Pitfall:** the Vercel account that imports the repo must be connected to a GitHub login
   that can see the repo. The owner's own Vercel login normally has no GitHub link to
   `KiTS-Solutions`, so KiTS performs the import while a member of the client's team (the
   project then lives in the client's team). The alternative, moving the repo to a client-owned
   GitHub organisation, is not planned and is an owner decision.

### 4.2 Import the project (step 2)

1. In the client's team, **Create New, Project** (also reachable at `vercel.com/new`).
2. Select the Git account `KiTS-Solutions` in the account selector (top left of the repo
   list), then import `cedarstrailriding`. If it is missing, click **Adjust GitHub App
   Permissions** and add it.
3. Settings on the import screen:
   - Project name: `cedarstrailriding`
   - Framework preset: **Astro** (auto-detected)
   - Build command: `npm run build` (default); output directory: `dist` (default)
   - Root directory: repository root
   - Node.js version: **22.x or later** (`package.json` requires `>=22.12.0`). Check
     Project Settings, General, Node.js Version after import.
4. **Production branch.** While the redesign is not signed off, Vercel's production branch is
   `main` (v1). The redesign shows up as a **Preview** deployment of `redesign/v2`. Leave the
   production branch as `main`; do not change it to `redesign/v2`. Going live is merging
   `redesign/v2` into `main` (§ 10).
5. Skip adding env vars on the import screen if you prefer; step 4.3 does it deliberately.
6. Click **Deploy**. Then open Project, **Deployments**, find the latest build of
   `redesign/v2` and open its preview URL.

**Deployment Protection (important).** New projects usually have Vercel Authentication on, so
preview URLs ask visitors to log in to Vercel. Under Settings, **Deployment Protection**, the
**Standard Protection** scope protects everything except production domains, which is what
you want: the owner can open previews while logged in to Vercel, and the production domain is
public. If a production domain still shows a Vercel login at launch, the scope is set to
**All Deployments**; change it to Standard Protection (or turn Vercel Authentication off).

### 4.3 Environment variables (step 7)

Project, **Settings, Environment Variables, Add** (menu names may differ slightly). Add each
variable once, with **Production** and **Preview** ticked (leave Development unticked).
Type: **Config** (the values are public and appear in the HTML; "Secret" is unnecessary).

| Key | Value | Notes |
|---|---|---|
| `PUBLIC_WEB3FORMS_ACCESS_KEY` | the key already created (copy from the GitHub repo variable of the same name) | required for booking |
| `PUBLIC_GA4_ID` | `G-XXXXXXXXXX` from step 3 | **only after the consent PR has merged (§ 3)**; enables the banner and GA4 |
| `PUBLIC_META_PIXEL_ID` | numeric ID from step 4 | **only after the consent PR has merged (§ 3)**; enables the Pixel after Accept |
| `PUBLIC_TURNSTILE_SITE_KEY` | only if § 6 says yes | leave **unset** otherwise |

Rules and pitfalls:

- **Redeploy after every change.** Env var changes apply to new deployments only. Use
  Deployments, the three-dot menu on the latest build, **Redeploy**.
- **Do not set `PUBLIC_NOINDEX`** on Production. The code adds `noindex, nofollow` whenever it
  equals `"true"`; the GitHub Pages demo sets it deliberately. Setting it on Production would
  hide the live site from Google. It is a reasonable extra safety to set `PUBLIC_NOINDEX=true`
  on **Preview only**.
- **Preview traffic shares the same IDs.** Preview deployments will send consented hits to the
  production GA4 property and Pixel. Either leave `PUBLIC_GA4_ID` and `PUBLIC_META_PIXEL_ID`
  unset on Preview, or filter by hostname in GA4 (the `Hostname` dimension) when reading
  reports. Setting them on Preview is what lets you test the banner before the domain moves.
- **The GitHub Pages preview reads only one value.** `.github/workflows/pages.yml` passes
  `PUBLIC_WEB3FORMS_ACCESS_KEY` (a repo **variable**, Settings, Secrets and variables, Actions,
  **Variables** tab) plus `PUBLIC_NOINDEX=true`. It does **not** read `PUBLIC_GA4_ID`,
  `PUBLIC_META_PIXEL_ID` or `PUBLIC_TURNSTILE_SITE_KEY`, so the Pages preview never loads
  analytics or Turnstile. Leave it that way: the preview is noindex and for client review.
  The workflow file must stay identical on `main` and `redesign/v2`, so do not edit it for
  this. Test analytics on a Vercel Preview instead.

**Verify:** open the preview URL, open DevTools, **Network** tab, reload, and filter for
`googletagmanager` and `facebook`. View-source is not a reliable test: the consent-gated tags
are added by script after load, so they will not appear in the page HTML. Expected on a build
that includes the consent work: the banner shows; no `facebook.com/tr` request before Accept;
after Accept a `facebook.com/tr` request fires. For GA4, the `googletagmanager.com/gtag/js`
request may appear on load (Consent Mode loads the library with everything denied), but
`collect` hits that carry full identifiers should follow only after Accept. No GA4 or Pixel
requests at all, even after Accept, means the variable was not set for that environment or the
deployment predates the variable.

---

## 5. Web3Forms: booking delivery (step 5)

Official docs:
- API reference: https://docs.web3forms.com/getting-started/api-reference
- Spam protection: https://docs.web3forms.com/getting-started/customizations/spam-protection
- Pro features: https://docs.web3forms.com/getting-started/pro-features

State today (from `PRELAUNCH_CHECKLIST.md`): the access key exists, registered to
`info@cedarstrailriding.com`, set as a GitHub repo variable, and a test booking from the Pages
demo reached the `admin@` inbox (not spam). Vercel still needs its own copy (§ 4.3).

**How the form works** (`src/components/BookingForm.astro`): it posts a `fetch` request to
`https://api.web3forms.com/submit` from the visitor's browser with the hidden fields
`access_key`, `subject` ("New booking request — Cedars Trail Riding"), `from_name` and the
honeypot `botcheck`. Web3Forms documents browser-side use as the recommended mode (server-side
use needs a paid plan and server IP whitelisting).

**Verification steps (do this on the Vercel preview, then again on production after go-live):**

1. Open the preview `/contact/` (and `/ar/contact/`, `/fr/contact/`).
2. Fill the form with a real-looking test: name, a `+961 70 XXX XXX` phone, your own email,
   a message containing the word TEST and the date. Submit.
3. Expect the on-page success message (the form hides its fields and shows it).
4. Within a few minutes, confirm the mail lands in the `admin@cedarstrailriding.com` mailbox
   with subject "New booking request — Cedars Trail Riding". Check **Spam/Junk** too.
5. If it is in spam, mark it "not spam" and add the Web3Forms sender to the allow-list in
   whichever panel runs the mailbox (see the note below).
6. Click the reply: the Reply-To should be the test visitor's email.
7. Also submit once with the honeypot filled (DevTools: tick the hidden `botcheck` box); no
   mail should arrive. This confirms the spam trap.

**Where the mailbox lives (check before blaming Web3Forms).** A public DNS lookup on
2026-12-09 showed the domain's `MX` records pointing at `mx1.titan.email` / `mx2.titan.email`
(Titan Email), with SPF `include:spf.titan.email`. The checklist describes the
`info@` to `admin@` route as a cPanel forwarder. Confirm in which panel (Titan webmail admin
or cPanel) that routing and the spam allow-list actually live, so you look in the right place
when mail goes missing. Do not change any of these records.

**Pitfalls:**

- The access key is public (it is in the page HTML). On the free plan anyone could post to it
  from another site. The honeypot and Web3Forms' own server-side spam check are the defence;
  restricting submissions to a domain is a paid feature ("Restrict to Domain" is listed under
  Pro). Do not treat the key as secret, and do not paste it anywhere private-only.
- 429 means rate-limited: wait and retry rather than resubmitting repeatedly.

---

## 6. Cloudflare Turnstile (step 6, optional, usually skip)

Official docs:
- Get started: https://developers.cloudflare.com/turnstile/get-started/
- Create a widget in the dashboard: https://developers.cloudflare.com/turnstile/get-started/widget-management/dashboard/
- Web3Forms + Turnstile (Pro): https://docs.web3forms.com/getting-started/pro-features/cloudflare-turnstile-captcha

**Recommendation: skip Turnstile on the free Web3Forms plan, and leave
`PUBLIC_TURNSTILE_SITE_KEY` unset.** Reason: Cloudflare states that server-side validation of
the Turnstile token is mandatory, otherwise the setup is incomplete. The site posts straight
from the browser to Web3Forms and has no server of its own to validate tokens. Web3Forms
validates Turnstile only as a **Pro** feature, where you paste the Turnstile *secret key* into
the Web3Forms form settings. On the free plan the widget would appear but nothing would check
the token, giving a false sense of protection and one more third-party script.

Enable it only if the owner or KiTS subscribes to Web3Forms Pro. Then:

1. In the Cloudflare dashboard, go to **Turnstile** and select **Add widget** (a free
   Cloudflare account is enough; Turnstile works on sites not proxied by Cloudflare).
2. Widget name: `CTR booking form`.
3. Region: **Rest of World** (cannot be changed later).
4. Hostname management, add exactly: `cedarstrailriding.com` and `www.cedarstrailriding.com`.
   Add `kits-solutions.github.io` only if you later change `pages.yml` to pass the key to the
   Pages preview (it currently does not). To test on a Vercel preview, also add that preview
   hostname, or test on production only.
5. Widget mode: **Managed**. Click **Create**.
6. Copy the **sitekey** into `PUBLIC_TURNSTILE_SITE_KEY` (Vercel, § 4.3). Copy the
   **secret key** into the Web3Forms dashboard (form Settings, captcha provider "turnstile").
   Never put the secret key in Vercel or the repo.
7. Redeploy. **Verify:** the widget appears above the form; a submission with it still arrives
   (§ 5); a submission with the widget blocked (e.g. a script blocker) is rejected.

---

## 7. Google Analytics 4 (step 3)

Official docs:
- Create a property and web data stream: https://support.google.com/analytics/answer/9304153
- Consent Mode: https://support.google.com/analytics/answer/13802165

1. Sign in at `analytics.google.com` with the Google account that should **own** the data
   (recommended: a CTR-controlled Google account, so the property survives a change of
   agency). If KiTS creates it, immediately add the owner as **Administrator** (Admin, Account
   access management, Add users; menu names may differ slightly).
2. **Admin, Create, Property.** Property name: `Cedars Trail Riding website`. Reporting time
   zone: Beirut (GMT+02:00 / Asia/Beirut; the list wording may differ). Currency: **US dollar**
   (all site prices are USD).
3. Choose the closest industry category (Travel or Sports; wording differs) and business
   size "Small", then the objectives offered, then **Create**.
4. **Admin, Data collection and modification, Data streams, Add stream, Web.**
   - Website URL: `https://cedarstrailriding.com`
   - Stream name: `cedarstrailriding.com`
   - Enhanced measurement: leave **on**.
5. Click **Create stream**. On the stream details page copy the **Measurement ID**; it starts
   with `G-`. That is the value for `PUBLIC_GA4_ID`.
6. Optional hygiene: Admin, Data collection and modification, **Data retention**: 14 months.
   Do not enable features that send more personal data than needed.

**Pitfalls:**

- Use the web stream's `G-…` ID, not a Universal Analytics `UA-…` ID (retired) and not an
  `AW-…` ID (Ads).
- Because Consent Mode v2 defaults everything to denied, Realtime can lag or stay empty until
  consent is granted (see § 3). Test by clicking **Accept**.
- Cross-domain measurement and Google Signals are not needed for a single-domain site like this one (recommendation, not a Google requirement).

**Verify:** only after the consent work has merged and the variable is set and redeployed (§ 3, § 4.3), open the site in a fresh private
window, click **Accept**, then GA4 **Reports, Realtime** should show one active user. In the
stream details, "Data collection" status shows data flowing within 24 to 48 hours.

---

## 8. Meta Pixel (step 4)

Official doc: https://www.facebook.com/business/help/952192354843755

1. The pixel must live in a **business portfolio owned by CTR** (not a KiTS personal profile).
   If CTR has none, the owner creates one at `business.facebook.com` using the CTR Facebook
   Page's admin account. The owner then adds KiTS as a **partner** or gives named people
   access to the dataset (Business settings; menu names may differ slightly).
2. Open **Meta Events Manager** (`facebook.com/events_manager2`).
3. **Connect data**, choose **Web**, **Connect**.
4. Name the Pixel (Meta may call it a dataset): `Cedars Trail Riding website`. Click
   **Create pixel**. A numeric ID is created and shown in Events Manager.
5. Meta then asks for the website URL and an install method. The code is **already in the
   site**, so choose the manual route only to read the ID, then do not paste any code. Select
   **Meta Pixel only** if offered (the site does not use the Conversions API).
6. Copy the numeric **Pixel ID** into `PUBLIC_META_PIXEL_ID`.

**Pitfalls:**

- Do not paste Meta's base code snippet anywhere: the layout already includes it (loaded only
  after consent once the consent work has merged, § 3).
- If Meta later asks for **domain verification** when ads start, use the HTML meta-tag method
  (Claude can add the tag) rather than a DNS change, to keep the zone untouched. Menu names
  may differ.

**Verify:** install the Meta Pixel Helper browser extension, open the site, click **Accept**;
the helper should show a `PageView`. In Events Manager, **Test events** also shows it (enter the
site URL there). Before Accept, no Meta request should fire.

---

## 9. Search Console, Business Profile and structured-data test

### 9.1 Google Search Console (steps 8 and 13)

Official docs:
- Verify ownership: https://support.google.com/webmasters/answer/9008080
- Sitemaps report: https://support.google.com/webmasters/answer/7451001

**Verify (before launch, step 8):**

1. Go to `search.google.com/search-console`, sign in with the Google account that will own it
   (recommended: a CTR-controlled account such as the one used for GA4), then **Add property**.
2. Choose **Domain** and enter `cedarstrailriding.com` (no `https://`, no `www`). A Domain
   property covers `http`/`https` and `www` or not, and only DNS verification works for it.
3. Search Console shows a `TXT` record string. At HostGator, Zone Editor, **add a new `TXT`
   record**: name `cedarstrailriding.com.` (or `@`, per the editor), value the string
   Search Console gave. **Add, never edit:** the existing `TXT` records (SPF, DMARC) must stay
   exactly as they are. Multiple `TXT` records at the apex are normal.
4. Return to Search Console and click **Verify**. It can take minutes to a couple of days. Keep
   the `TXT` record permanently; deleting it removes ownership.
5. Add KiTS: **Settings, Users and permissions, Add user** (menu names may differ slightly).

*Alternative if the owner prefers no DNS change at all:* a **URL-prefix** property for
`https://cedarstrailriding.com` verified by HTML file or HTML tag. That requires a code change
to commit the file or tag (ask Claude), and it only covers that exact prefix.

**Submit the sitemap (after go-live, step 13):** open the Sitemaps report, in **Add a new
sitemap** enter `sitemap-index.xml` (full URL `https://cedarstrailriding.com/sitemap-index.xml`),
click **Submit**. Expect status **Success**. The Astro sitemap integration produces
`sitemap-index.xml`, which `robots.txt` already references. Pitfall: submit only on the
production domain property; sitemap URLs on another host are "not allowed".

### 9.2 Google Business Profile website link (step 10)

Official doc: https://support.google.com/business/answer/3039617

The Google listing for CTR exists (the 4.9-star pin `MHQQ+FQ9`), but this document could not
confirm who the **verified owner** is. Find out first; only an owner or manager can edit.

1. Signed in as that owner or manager, go to `business.google.com` and open the CTR profile.
2. Select **Edit profile**, then the website field (under contact or business information;
   menu names may differ slightly).
3. Enter the full URL including `https://`: `https://cedarstrailriding.com`. Save. Google
   reviews edits, so the change is not instant.
4. Make sure Googlebot is not blocked (it is not; `robots.txt` allows everything) and that the
   phone number on the profile matches the site (`+961 70 211 041`).
5. If KiTS should manage it, the owner adds KiTS as a **Manager** in the profile's access
   settings rather than sharing the owner login.

### 9.3 Google Rich Results Test (step 13)

Official doc: https://developers.google.com/search/docs/appearance/structured-data

1. Go to `search.google.com/test/rich-results`.
2. Test the **URL** (once live; before then, use the tool's code-paste option with the preview's
   rendered HTML, menu names may differ) for: `https://cedarstrailriding.com/` (LocalBusiness and TouristTrip), `/contact/`
   (LocalBusiness), `/faq/` (FAQPage), and one inner page (BreadcrumbList).
3. Expect "Page is eligible" or valid items with no errors. Warnings for optional fields are
   acceptable. `aggregateRating` was deliberately removed.
4. For generic schema checking use the Schema Markup Validator (`validator.schema.org`).
5. Record the result in `PRELAUNCH_CHECKLIST.md` (the item is currently open: only static
   validation has been done).

---

## 10. Go-live runbook (day of launch)

Do this on a weekday morning Lebanon time, with the CTR owner reachable. Allow 1.5 hours plus
DNS propagation. Nothing here needs the owner except sign-off and the Google Business Profile
step.

### 10.1 Day before

1. **Lower the TTL** of the two records you will change (apex `A`, `www` `CNAME`) to 300
   seconds in the HostGator zone editor, at least 24 hours before cutover (cPanel zone defaults
   are often 4 hours, so a rollback would otherwise take hours; check the actual TTL in the
   editor). Change only those two records and only the TTL.
2. **Screenshot the whole zone** (every record, with TTLs) and save it with the date. This is
   the DNS rollback reference.
3. **Back up the current WordPress site** on HostGator (cPanel, Backup, full backup) if it is
   still serving: until cutover it is the live site, and it is the DNS rollback target.
4. **Consent gate.** Confirm the consent PR is merged into `redesign/v2` (and therefore into the
   release) before `PUBLIC_GA4_ID` and `PUBLIC_META_PIXEL_ID` are active on Production (§ 3). If it
   is not, either delay launch or launch with those two variables unset and add them afterwards.
5. Confirm § 4.3 env vars are set and a `redesign/v2` preview passes: pages render in EN, AR
   (RTL) and FR; the booking form delivers (§ 5); the consent banner appears; WhatsApp links open.
6. Confirm Search Console Domain verification is done (§ 9.1, step 8) and who the verified
   owner is.

### 10.2 The sequence

1. **Sign-off.** The CTR owner approves the preview in writing (WhatsApp is fine; save it).
   Agree with the owner which § 11 items must be answered before launch
   (recommended minimum: items 1 to 3 on deposit, weather and rider age, and items 5 and 6 on the
   legal name and privacy policy) and which are consciously deferred to "coming soon" states.
2. **Merge.** Open the PR `redesign/v2` into `main`, confirm checks pass, and merge. This is the
   production release. Keep tag `v1-baseline` untouched; it is the content rollback.
3. **Production deploy check.** Vercel builds `main` automatically. In Deployments, confirm
   the new production deployment is **Ready**. Open its `…vercel.app` production URL (logged
   in to Vercel if protection is on) and re-check home, `/ar/`, `/fr/`, `/contact/`.
4. **Attach the domain.** Project, **Settings, Domains, Add Existing**. Add
   `cedarstrailriding.com` first, accept Vercel's prompt to also add `www.cedarstrailriding.com`.
   Make the **apex** the primary domain and set `www` to **redirect to the apex** (canonical
   URLs, JSON-LD and `robots.txt` all use `https://cedarstrailriding.com`). Vercel shows the
   exact DNS values for each; copy them exactly. Do not use values from another project or
   from this document.
   - Apex: an `A` record (Vercel shows the IP address).
   - `www`: a `CNAME` (Vercel shows a project-specific target such as `…vercel-dns-0xx.com`).
   - Vercel's docs state the apex uses an `A` record and a subdomain a `CNAME`. Menu names may
     differ slightly; use "Edit" on the domain to find the redirect option.
5. **HostGator: change only those two records.** cPanel, **Zone Editor**, **Manage** (menu
   names may differ slightly; Titan/HostGator may host the zone editor in the HostGator
   customer portal instead). Edit the existing apex `A` record's value to Vercel's IP; edit the
   existing `www` `CNAME`'s target to Vercel's CNAME value. Do not add duplicates: a hostname
   cannot have both a `CNAME` and an `A`; edit, do not append.
   **Hard stops:** do not edit any existing `MX`, `TXT` (SPF, DKIM, DMARC, Search Console) or `NS` record; do not
   change nameservers; do not delete records you do not recognise.
   - **Mail-safety check before saving.** A public lookup on 2026-12-09 showed apex `A`
     `66.235.200.171`, `www` `CNAME` to the apex, `MX` at `mx1/mx2.titan.email`, and SPF
     `include:spf.titan.email` with no `a` or `mx` mechanism. That means changing the apex `A`
     does not redirect inbound mail and does not break SPF. Re-check on the day: if the `MX`
     target or SPF ever depends on the apex (for example `MX` pointing at `cedarstrailriding.com`
     itself, or SPF containing `a`), **stop and ask**; moving the apex would then break email and
     fixing it means touching `MX`, which needs an explicit owner decision.
6. **Wait and check propagation.** In Vercel, Domains shows **Valid Configuration** once DNS
   resolves. Meanwhile run `dig +short A cedarstrailriding.com` and
   `dig +short CNAME www.cedarstrailriding.com` from a couple of networks (Lebanese mobile and
   fixed line behave differently; an `8.8.8.8` lookup is a useful second opinion).
7. **SSL check.** Vercel issues the certificate automatically once DNS is valid. Open
   `https://cedarstrailriding.com` and `https://www.cedarstrailriding.com` (the latter must
   redirect to the apex). Browser padlock, no warnings. If the certificate is pending after an
   hour, re-check the records in the domain's troubleshooting table (conflicting `A`/`AAAA`/
   `CNAME` for the same hostname is the usual cause).
8. **Disable protection on production** if a login appears (§ 4.2, Deployment Protection).
9. **Live tests** on `https://cedarstrailriding.com`:
   - Booking form on EN, AR and FR: submit one real test; confirm the mail arrives (§ 5).
   - WhatsApp deep links: the header, sticky mobile bar and contact page links open
     `wa.me/96170211041` with the prefilled message; test on a phone. Also confirm the
     click-to-call `tel:` links dial `+961 70 211 041`.
   - Analytics and consent: open in a fresh private window. The banner appears. **Before
     Accept**, the Network tab should show no `facebook.com/tr` request. **Click Accept**, then
     GA4 Realtime (Reports, Realtime) should show you within about a minute, and the Meta
     Pixel Helper extension or Events Manager's **Test events** tab should show `PageView`.
     (If Realtime stays empty before Accept, that is the consent design, not a failure.)
   - Old WordPress URLs redirect (`/sample-page/`, `/hello-world/`, `/category/uncategorized/`
     all go to `/`, per `vercel.json`).
   - `https://cedarstrailriding.com/robots.txt` shows `Sitemap: https://cedarstrailriding.com/sitemap-index.xml`
     and `https://cedarstrailriding.com/sitemap-index.xml` loads.
   - View source: no `noindex` meta tag on production.
10. **Submit the sitemap** in Search Console (§ 9.1).
11. **Update the Google Business Profile website** to `https://cedarstrailriding.com` (§ 9.2).
12. **Lighthouse** on `/`, `/ar/`, `/fr/` at mobile and desktop on the real domain (targets:
    LCP under 2.5 s, CLS under 0.1). Log the numbers in `PRELAUNCH_CHECKLIST.md`.
13. **Tell the owner it is live**, and tell Claude (hand-back message, § 12) so the checklist is
    updated.
14. **Raise the TTL** back to a normal value (for example 4 hours) after 48 hours of stability.

### 10.3 Rollback

Decide quickly: the clock starts when real bookings are affected.

| Problem | Action | Time |
|---|---|---|
| Bad content or bug on the new site, DNS fine | In Vercel, Deployments, promote the previous production deployment to roll back instantly, or revert the merge on `main` with a new PR (`git revert -m 1 <merge commit>`; never force-push `main`). To restore v1 exactly, use tag `v1-baseline`. | minutes |
| New site unreachable or SSL broken, cause unclear | Restore the two records from the zone screenshot: apex `A` back to the old HostGator IP and `www` `CNAME` back to the old target (observed 2026-12-09: `66.235.200.171` and `cedarstrailriding.com`; the screenshot is authoritative). The old WordPress site must still be running, so **do not cancel or downgrade the HostGator hosting plan** until the new site has been stable for several weeks. | about 5 min plus propagation (short thanks to the lowered TTL) |
| Booking form silent | Check the key in Vercel, redeploy, test per § 5; booking meanwhile continues by WhatsApp and phone, which are independent of the form | 15 min |
| Email stopped arriving | Mail uses Titan `MX`, which this runbook never touches. Compare the zone with the screenshot for an accidental edit and restore it | 15 min |

Vercel's GitHub integration serves the previous production deployment instantly when a bad
commit is reverted (see the Vercel for GitHub doc, "Updating the Production Domain").

---

## 11. Content still owed by the CTR owner (step 11)

Sources: `PRELAUNCH_CHECKLIST.md`, `brief/06_open_questions.md`,
`brief/18_client_answers_2026-12-04.md`. These do not block the accounts above but they block
sign-off.

**Settled (do not re-ask):**

- The brand spelling is **Cedars Xtreme**.
- All footage and photos are CTR's own and free to use (owner-confirmed). That closes the
  "rights unconfirmed" item for the three TripAdvisor photos. It does not by itself record
  consent from individual riders who are recognisable in the footage; that remains an
  assumption, flagged as item 17 below.
- Prices (the owner's full list, USD per person) are approved for the redesign. `main` (v1)
  stays price-free until the redesign is merged.
- Trail renames confirmed: Pine Trail to Wild Pines, Beit Eddine Trail to Beiteddine Palace,
  Custom Trails to Private Tours. The meeting point is the Google pin `MHQQ+FQ9`.

**Still needed from the owner:**

| # | Item | Why it matters | Where it lands |
|---|---|---|---|
| 1 | **Deposit and cancellation terms** in plain words (his "non-refundable within 72h, 3 months credit" is ambiguous), and accepted **payment methods** | FAQ and booking copy; today the site only says short rides need a deposit | `faq.*` strings, booking disclaimer |
| 2 | **Weather cancellation policy** (reschedule, credit, or refund) | FAQ currently says "we'll reschedule with you", no refund promise | `faq.6.a` |
| 3 | **Minimum rider age** | FAQ still says "to confirm" | `faq.2.a` |
| 4 | **Lebanon By Saddle yearly schedule link** | Trails and treks pages need a destination | link in trails/treks data |
| 5 | **Registered legal name** of the business and a **privacy contact** (email) | Privacy policy and consent banner copy | privacy page, footer |
| 6 | **Review of the privacy policy** text once drafted | Legal sign-off before the banner goes live | privacy page |
| 7 | **Founder name, story and founding year** | About page currently shows mission copy only | `about.storyPending` |
| 8 | **Horse names, personalities, portrait photos** | Horses page shows "coming soon" cards | `src/data/horses.ts` |
| 9 | **Team names and photos** (only guide "Robin" is confirmed) | About page | team data |
| 10 | **Verbatim approval of each testimonial** (current quotes are paraphrased from public reviews) | Attribution accuracy | `src/data/testimonials.ts` |
| 11 | Per-trail **group size, age and weight limits**; multi-day trek logistics (sleeping, meals, luggage, guide ratio); seasonality | Trail and trek pages | trails/treks data |
| 12 | Confirm "including meals & transportation" applies to **half and full day only** | Groups page shows it that way | groups copy |
| 13 | Owner review of new EN trail descriptions (Mini Trail, Pines-Wild Pines, Green Fields, Mir Amin Palace, North to South) and new AR/FR strings | Copy accuracy | `src/i18n/REVIEW_NOTES.md` |
| 14 | Confirm the **brand-family list** is complete; URLs or handles for Cedars Cycling and Cedars Outdoors | Footer currently shows them unlinked | `siteSettings.brandFamily` |
| 15 | **Final logo** approval | Header uses the logo received directly | brand assets |
| 16 | Keep the 150 MB master `horse-lebflag.MOV` somewhere durable | Only source for re-encoding the hero | owner's media drive |
| 17 | Confirm that riders recognisable in the hero and loop footage are happy to appear (assumption; written confirmation was an open checklist item) | Consent and goodwill; low effort to confirm | none (confirmation only) |

Never invent any of these. Where an answer is missing at launch, the site keeps its "coming
soon" states.

---

## 12. Handing it back to Claude (final step)

Copy the block below into one message, fill every blank, and finish with "finish the site".
Leave a blank empty and write the word `skip` only where marked optional.

```
FINISH THE SITE - CTR setup hand-back (date: ____________)

VERCEL
- Vercel team slug: ______________________
- Plan chosen (must be Pro): ______________
- Production project URL (.vercel.app): ______________________
- Latest preview URL of redesign/v2: ______________________
- Env vars set for Production and Preview (yes/no): ______
- Dormant KiTS Vercel project deleted (yes/no): ______
- Consent-banner PR merged into redesign/v2 (yes/no, PR number): ______

IDS (paste exactly)
- PUBLIC_GA4_ID: G-__________
- PUBLIC_META_PIXEL_ID: ________________
- PUBLIC_TURNSTILE_SITE_KEY (or "skip"): ______________
- Web3Forms delivery test passed, not in spam (yes/no): ______
- Which panel holds the info@ -> admin@ routing (Titan / cPanel): ______

ACCESS CONFIRMED
- HostGator DNS login held by: ______________  Zone screenshot saved at: ______________
- Search Console Domain verified (yes/no): ____  Owner Google account: ______________
- Google Business Profile verified owner: ______________  KiTS added as Manager (yes/no): ____
- Owner sign-off to merge redesign/v2 (date and how): ______________
- Owner OK for the two DNS exceptions (TTL lowering, Search Console TXT) (yes/no): ______

OWNER CONTENT ANSWERS
- Deposit and cancellation terms (plain words): ______________________________
- Accepted payment methods: ______________________________
- Weather cancellation policy: ______________________________
- Minimum rider age: ______
- Lebanon By Saddle schedule link: ______________________
- Registered legal name: ______________________________
- Privacy contact email: ______________________
- Privacy policy approved (yes/no, edits): ______________________
- Founder name / story / founding year: ______________________________
- Horses (names + personality + photo files): ______________________________
- Team (names, roles, photos): ______________________________
- Testimonials approved verbatim (list which): ______________________________
- Per-trail group size / age / weight limits: ______________________________
- Multi-day trek logistics and seasonality: ______________________________
- "Meals & transportation" only on half and full day (yes/no): ______
- Brand family complete (yes/no); Cedars Cycling URL / handle: ______; Cedars Outdoors URL / handle: ______
- Final logo approved (yes/no): ______
- Riders in the footage OK with appearing on the site (yes/no): ______

GO-LIVE (fill after the day)
- Merge commit on main: ______________
- Domain valid in Vercel and SSL padlock on apex and www (yes/no): ______
- Booking test, WhatsApp and call links, consent banner and analytics checked (yes/no each): ______
- Sitemap submitted, status: ______
- Rich Results Test result: ______
- Lighthouse mobile LCP / CLS on / : ______ / ______
- GBP website link updated (yes/no): ______
- Anything that failed: ______________________________

Please finish the site: write the content into the data and locale files, update
PRELAUNCH_CHECKLIST.md, and open the PRs.
```

---

## 13. Open points (facts that could not be verified)

1. **Pro-plan mechanics.** Pro is required (Hobby bars commercial use in the Terms of Service and
   bars deploying private organisation repos; both read from Vercel's pages on 2026-12-09). Not
   checked: the exact current price and seat rules at the time of purchase, and whether Member
   can edit env vars and domains without Owner (confirm in the access-roles table). Vercel community
   threads suggested the private-org-repo block was enforced from mid-2025; the
   official Git page is the source used here.
2. **Exact console menu labels.** Reconfirmed from official docs: Vercel (Create New, Project;
   Settings, Domains, Add Existing; Deployment Protection), GA4 (Create, Property; Data streams,
   Add stream, Web; Measurement ID), Meta (Connect data, Web, Create pixel), Cloudflare
   (Turnstile, Add widget, hostname management, widget mode), Search Console (Domain vs URL
   prefix, DNS `TXT`, Add a new sitemap), Google Business Profile (Edit profile). Anything
   marked "menu names may differ slightly" was not confirmed against the live console.
3. **HostGator Zone Editor path and default TTL.** Standard cPanel names were used from general
   knowledge, not HostGator documentation. The live zone may be managed in cPanel or the
   HostGator portal.
4. **Where the `info@` forwarding lives.** DNS shows Titan Email `MX` records while the
   checklist describes a cPanel forwarder. Not reconciled.
5. **GA4 Realtime behaviour under denied consent.** Google's page says cookieless pings are
   sent; whether they appear in Realtime was not stated. Test after Accept.
6. **Who owns the Google Business Profile**, and whether CTR already has a Meta business
   portfolio or a Google account suitable to own GA4. Unknown.
7. **Privacy page.** No privacy page exists on `redesign/v2` at the time of writing; the consent
   work running in parallel may add one. Confirm the final route before the owner reviews it.
8. **The Vercel apex `A` IP address** is deliberately not written here: use the value Vercel
   shows for the project on the day.
