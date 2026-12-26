# Hosting on HostGator (primary host)

**Decision (2026-12-15):** the live site is hosted on the owner's existing HostGator **Hatchling** plan,
which is paid until August 2028. The owner wants no new hosting cost. Vercel stays as an emergency backup only (see § 6).
This replaces the Vercel hosting described in `SETUP_WALKTHROUGH.md` § 4 and § 10. DNS and email
remain at HostGator, as before.

## 1. What is where

| Item | Value |
|---|---|
| cPanel | HostGator portal → Hosting → Hatchling → cPanel (server `sh00069.hostgator.com`, user `vqawofte`, home `/home2/vqawofte`) |
| Server IP | `50.6.34.201` (Apache-compatible; `.htaccess` is honoured), data center Frankfurt |
| Live domain | `cedarstrailriding.com` is a **parked domain on the main docroot** `public_html/`, which has held the **redesign** since 2026-12-15 (the old WordPress is in `~/backups/wordpress-2026-12-15/`) |
| Public route | `A @ 66.235.200.171` is HostGator's Cloudflare-based CDN in front of this account. The main temporary domain `vqa.wof.temporary.site` serves the same WordPress, which redirects to `cedarstrailriding.com`, and the Newfold `.htaccess` there is labelled `cedarstrailriding.com` |
| Staging | `https://website-c4c9b206.vqa.wof.temporary.site/`, docroot `public_html/website_c4c9b206/`. This build is noindex (meta tag and `X-Robots-Tag`) |

Because the CDN already points at this account, **launch needs no DNS change**: it is a file swap in
`public_html/`. The two HostGator DNS records (`A @`, `CNAME www`) stay as they are.

## 2. Builds

```bash
npm run build:staging     # dist-staging/: staging origin, noindex, + .htaccess (with X-Robots-Tag)
npm run build:hostgator   # dist/: production (cedarstrailriding.com), + .htaccess
```

Production also needs the public IDs in the environment: `PUBLIC_GA4_ID=G-Z9HSJQKJYR` and
`PUBLIC_WEB3FORMS_ACCESS_KEY` (the GitHub repo variable). See `docs/launch-log.md`.

`scripts/htaccess.mjs` turns `vercel.json` into `.htaccess`, so the CSP, security headers, redirects
and cache rules have one source of truth. It writes:
- `.htaccess` in the build root, which covers:
  - headers and the CSP
  - the http → https and www → apex redirects
  - the old WordPress URL redirects
  - adding trailing slashes
  - the 404 page
  - gzip
  - revalidating HTML on every visit
- `_astro/.htaccess` (immutable, 1 year) and `images/.htaccess` (30 days)

Change headers only in `vercel.json`, then rebuild. Never edit `.htaccess` on the server.
The tests are in `tests/unit/htaccess.test.ts`.

## 3. Uploading (no SSH key needed)

cPanel File Manager → Upload, into the target docroot. The browser upload path used so far takes
files under 10 MB each, so the build is uploaded as several zips:
1. Pack the build (dotfiles included) into zips under about 8.5 MB.
2. Upload each zip, then Extract it in the same folder.
   - The API2 `extract` puts relative destinations under the source folder, so pass the **absolute** docroot path.
3. Delete the zips.
4. Check the result with the `curl` list in § 5.

A later improvement is a GitHub Action that deploys over SFTP. It needs an SSH key authorized in cPanel and
stored as a GitHub secret; a person creates the key. Do this only if manual uploads become a burden.

## 4. Launch day (file swap)

1. **Back up the old site.** cPanel → File Manager → compress the WordPress files in `public_html/`
   (keep `.well-known/` and `cgi-bin/` in place) into `~/backups/wordpress-<date>.zip`, outside
   `public_html`. Export its database too: cPanel → phpMyAdmin → Export. The database name is in
   `wp-config.php`; don't copy the password anywhere.
2. **Move WordPress aside.** Move its files into `~/backups/wordpress-<date>/` instead of deleting them.
   Rollback is then a move back.
3. **Upload the production build** (`npm run build:hostgator`) into `public_html/` as in § 3.
4. **Purge the CDN cache.** HostGator portal → Websites → the site → performance/CDN → purge. If it isn't
   purged, visitors may see the old pages for up to the CDN's cache time.
5. **Check** with § 5 against `https://cedarstrailriding.com`. Then:
   - submit `sitemap-index.xml` in Search Console
   - run the Rich Results Test
   - send one test booking

**Rollback:** move the new files out and the WordPress files back from `~/backups/…`, then purge the CDN.

Open check before launch: confirm in the HostGator portal that the CDN (66.235.200.171) serves this account. All the evidence
says yes, but the portal page itself has not been seen yet. Also note that WordPress files were
modified on 2026-12-15 (`wp-content/`, `.htaccess`). Probably automatic updates, but ask before
launch whether anyone is still editing the old site.

## 5. Checks after every upload

The staging results on 2026-12-15 are in brackets.
- every page returns 200 in EN, AR and FR, and unknown URLs return 404 (yes)
- `/about` → 301 `/about/`; `http://` → 301 `https://`; old WordPress URLs → 301 `/` (yes)
- the CSP and security headers are present on HTML; `_astro/` is immutable; `images/` 30 days; gzip on (yes)
- video answers range requests with 206 (yes)
- `/_astro/` directory listing → 403 (yes)
- home page first byte ~0.3 s from Lebanon, uncached origin (yes)
- no console errors, the 3D scene draws, RTL renders (yes, checked in Chrome)

## 6. Emergency backup: Vercel (free)

The Vercel account `cedarstrailriding@gmail.com` (team `cedarstrailriding-1714`, Hobby plan) has
no project yet. If HostGator fails:
1. Deploy `dist/` with the Vercel CLI (`vercel deploy --prebuilt --prod`), logged in as that account.
2. Point `A @` to Vercel's IP and `CNAME www` to `cname.vercel-dns.com` at HostGator.

Vercel's Hobby plan is for non-commercial use, so use this only as a stopgap. Move back to HostGator,
or upgrade to Pro, as soon as possible.

## 7. Lessons from launch day (2026-12-15)

- **The cache purge does not reach every Cloudflare edge.** HostGator's "Clear All Cache" and "Clear URL"
  (portal → Websites → Cedars Trail Riding → Performance) reported success, but the edge kept the old `/`
  until its `max-age=7200` ran out. Plan for up to 2 hours of the old homepage after any swap. Check it
  with `cf-cache-status` and `age` in the browser (Cloudflare challenges `curl` from outside).
- Old WordPress pages had been cached with `max-age=7200`. The new `.htaccess` sends
  `max-age=0, must-revalidate` for HTML, so later uploads show up much faster.
- The rollback copy is `~/backups/wordpress-2026-12-15/`, plus the full account backup
  `~/backup-12.15.2026_06-02-52_vqawofte.tar.gz`. To roll back, move the new files out of `public_html/`
  and move those 26 items back.
