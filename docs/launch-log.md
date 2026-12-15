# Launch log: accounts and IDs

Only public identifiers go here (every `PUBLIC_*` value ships in the page HTML anyway).
Never record passwords, API secrets or verification codes.

| Date | Item | Value / state |
|---|---|---|
| 2026-12-13 | HostGator DNS zone snapshot | `docs/dns/hostgator-zone-2026-12-13.md` |
| 2026-12-13 | Email (Titan, HostGator) | Mailbox `admin@cedarstrailriding.com` (info@ is its alias). Auto-renews 2026-12-22, expires 2026-12-27 |
| 2026-12-13 | GA4 (first attempt, discarded) | Created under the wrong Google account (not the owner's). Moved to the GA4 Trash on 2026-12-15, so it is deleted for good on 2027-01-19. ID `G-272E3YTKZ8` is **void**: never use it |
| 2026-12-15 | GA4 account / property | "Cedars Trail Riding" / "cedarstrailriding.com" (account 420757332, property 570024675), owned by the owner's Google account `cedarstrailriding@gmail.com` ("CTR Team"). Lebanon time, USD, Travel, Small. Optional data sharing off (technical support left on). GA4 terms + GDPR Data Processing Terms accepted by KiTS on the owner's behalf |
| 2026-12-15 | GA4 web stream | "Cedars Trail Riding website", `https://cedarstrailriding.com`, stream 16554354262 |
| 2026-12-15 | **`PUBLIC_GA4_ID`** | **`G-Z9HSJQKJYR`** |
| 2026-12-15 | Search Console | Domain property `cedarstrailriding.com` added under `cedarstrailriding@gmail.com`, **verified 2026-12-15** (Domain name provider method). TXT added at HostGator 2026-12-15 (host `@`, TTL 4 h; user-approved; no other record touched): `google-site-verification=IApM5GkZxaFZIekytxLMyPPQ6eTrbq9fbe-PuT7CzY8` (keep it after verification: Google re-checks it) |
| 2026-12-15 | Vercel | Account `cedarstrailriding@gmail.com`, team `cedarstrailriding-1714`, **Hobby (free), no card, no GitHub, no project**. Owner wants to avoid paying for hosting. Nothing is deployed to Vercel before launch: testing keeps using the GitHub Pages preview. Before launch, decide on hosting: Hobby is non-commercial only per Vercel's terms, so it can't host the live site |
| 2026-12-15 | **Hosting decision** | HostGator Hatchling is the primary host (already paid until Aug 2028); Vercel free is an emergency backup only. Runbook `docs/HOSTING_HOSTGATOR.md` |
| 2026-12-15 | HostGator staging | Redesign uploaded to `https://website-c4c9b206.vqa.wof.temporary.site/` (`public_html/website_c4c9b206/`, which replaces HostGator's 307-byte placeholder `index.html`). Noindex, no GA4, real Web3Forms key. All checks in the runbook § 5 pass |
| 2026-12-15 | Owner request pack (as sent 2026-12-13) | Item 16 (Vercel Pro, USD 20/month, owner's card) is **void**: hosting stays on the HostGator plan he already pays for. Item 17 is done: we got HostGator access, no DNS record will change at launch, and no new mailbox was created (the existing `admin@` mailbox and the owner's Gmail own the accounts). The files are kept as sent |
