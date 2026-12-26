# "Ride with us": homepage and ride pages redesign

Date: 2026-12-26. Status: **approved by KiTS on 2026-12-26**. Stage 1 plan: `docs/superpowers/plans/2026-12-26-ride-with-us-stage-1-homepage.md`.

Working mockup of chapters 1, 2 and 4 (throwaway, git-ignored, this disk only):
`.superpowers/brainstorm/1840989-1798309447/content/three-chapters.html`.

## 1. Why

KiTS finds the live site weak next to its other work and wants "the highest standards". The review
agreed: the best footage is shown small, blurred or darkened, every section has the same weight, and
many small effects compete with no single idea.

What KiTS decided:

- The feeling is **cinematic spectacle**.
- After closing the site, a visitor should tell a friend: **"let's go on a horse ride with these guys,
  it looks amazing."** So the site sells the company you ride with. The mountains are the setting.
- One story that combines the ride, the crew and the north-to-south crossing, with one big moment per
  section.
- Look A, "Bold": very large, heavy, condensed lettering over sharp footage.
- "These guys" was left to research. Our assumption: a Lebanese family of serious horsemen who look
  after you like a guest. Basis: 40 Google reviews read on 2026-12-26, about three-quarters of which
  praise the team, plus An-Nahar's report on the crossing (10 October 2026). This is evidence from
  guests and press, not sales data.

## 2. Goals and limits

**Goals**

1. The first screen makes people want to ride with this team.
2. Visitors meet people before they meet a price list.
3. A first-timer, an experienced rider and a group organiser each find a suitable ride in one step.
4. Every ride has its own page that can be sent to a friend on WhatsApp.
5. The site stays quick on a phone using mobile data.

**Not in this project:** online payment, live availability, a blog, new hosting, changes to the logo.

**It has failed if** it is beautiful but slow, if text covers riders or faces, if beginners feel it is
not for them, if it returns to many small effects, or if anything on it is invented.

## 3. Approaches considered

| Approach | Strength | Weakness |
|---|---|---|
| 1. One ride, start to finish | Sells the first ride; works with today's footage | Crew chapter improves with a shoot |
| 2. The crossing is the site | Boldest idea | Needs trek footage; may put beginners off |
| 3. The crew is the site | Warmest | Least spectacular; cannot start without a shoot |

**Chosen by KiTS: a combination.** Approach 1 is the spine. Approaches 2 and 3 each become one chapter.

## 4. The homepage

Six chapters. Each fills the screen and has one job.

```
1 OPENING    film, sky, "Ride with us."            Choose your ride
2 CREW       waving rider > friends > guest quote
3 THE RIDE   pines > river > ridge > snow
4 CROSSING   map of Lebanon, line rides south, km count
5 YOUR TURN  First time? / I ride / We're a group  rides + prices
6 SUNSET     "Come ride with us."                  Book / Send to a friend
```

All English lines below are drafts for approval.

### 1. Opening
- Clip: `DJI_20250323164858_0026_D.MP4`, about 7 s to 20 s. The camera flies up a ridge and joins the riders.
- "Ride with us." sits in the sky and never touches a rider. One line on desktop, two on phones.
- One button, "Choose your ride" (goes to chapter 5). One supporting sentence: horse riding in the
  mountains of Lebanon, from 40 minutes to 8 days.
- Header: logo, menu, language, Book. The top strip, chapter rail and coordinates go. The pause button
  stays, small, because moving video needs one.

### 2. The crew
- `DJI_20260723123721_0027_D.MP4`, from about 3.6 s: a rider lies back on the horse, waving at the camera.
  Scrolling pulls the camera away. Lines: "These are the guys." then "A family, their horses, and
  whoever rides along."
- `9P5A7938.JPG` (three riders under a clear sky): "Never ridden? We walk beside your horse."
- `JADZ1833.MOV`, about 32 s to 38 s (two riders cantering), with one short, real guest quote.
- No rider is named or captioned until the owner confirms who they are.
- After a shoot, portraits of the family, guides and horses replace the last two scenes without changing
  the layout.

### 3. The ride
- Four full-screen shots, one after another, with a few words each: pines
  (`DJI_20250329232256_0027_D`), river (`DJI_20260723100445_0003_D`), ridge
  (`DJI_20250323165328_0032_D`, about 10 s to 25 s), snow (`DJI_20260115115155_0096_D` or
  `DJI_20260115115824_0103_D`).
- The words describe terrain and feeling. They never say where a clip was filmed.
- `video 1 - Roy.mp4` carries a "Roy Fly" watermark and is not used unless a clean, cleared copy arrives.
- The pines are the weak link: the only clean clip is shaky with a washed-out sky. Stabilise and test it
  first. If it is not good enough at full screen, the chapter runs with river, ridge and snow only.

### 4. The crossing
- A map of Lebanon fills the screen. Five dots ride the route as you scroll while the distance and day
  count up, then the camera pulls back to show the whole country.
- Confirmed by An-Nahar: five riders, two of them women; start on 8 October 2026 at Bni Sakher, Wadi
  Khaled; Shadra, Andaket, Akroum, the Qobayat heights, Qammouaa, Dannieh and the Cedars; destination the
  Tyre district; more than 320 km over about 41 days; local riders joining in each region.
- **Not confirmed:** the finish, and the route south of the Cedars. Until the owner answers, the copy says
  they "set out to" cross Lebanon, the counter is labelled as the plan, and the unconfirmed part of the
  line is dashed.
- No other footage is used here, because it would suggest it was filmed on the crossing.
- Ends with "Come ride your part of it." and a link to the North to South ride page.

### 5. Your turn
Three large choices, each opening a short set of rides with length, price and level:

| Choice | Shows |
|---|---|
| First time? | Wild Pines and Beiteddine Palace (marked Beginner-Friendly), plus Mini Trail as the shortest ride |
| I ride | Rocky Trail (marked Adventure/Challenging), Barouk Cedars (longest canter), multi-day rides |
| We're a group | Event prices, private tours, hiking with horses for schools |

Below them, a link to all rides. A ride whose level the owner has not given shows no level. Prices come
only from `brief/05_site_facts.json`.

### 6. Sunset
- `horse-hero-v2/horse-lebflag.MOV`: the rider with the Lebanese flag at sunset. It is a vertical clip, so
  the wide-screen crop must be tested early. If it looks soft, it runs as a tall centre panel on dark olive.
- "Come ride with us." with two actions: Book, and Send to a friend (opens WhatsApp with a ready message).

### What leaves the homepage
The scrolling text strip, counters, 3D cedar and ridge, side thread, tilting cards, blurred backdrops,
"coming soon" horse cards, FAQ preview, groups grid and the long form. FAQ, groups and contact already have
pages. The two 3D scenes and their code are deleted, not hidden.

## 5. Ride pages (new)

One page for each of the 12 rides in the owner's list, in all three languages, at `/trails/<ride-id>/`.

- Full-screen image or clip, ride name, length, price (or "Price on request") and level if known.
- What is included and the rider rules, from the facts file only.
- A route map only if the owner supplies a route.
- "Book this ride" (form with the ride already chosen), "Ask on WhatsApp", "Send to a friend".
- Its own title, description and share image, so the WhatsApp preview looks good.
- Media stays representative, as agreed with the owner, with no claim that it shows that trail.

`/trails/` becomes the full list, with filters for time and level. `/treks/` stays and links to the
multi-day and private ride pages.

## 6. Booking

- First view: name, phone, ride, date, number of riders, consent. Email, experience, preferred language
  and message sit behind "Add details". All existing field names stay, so emails keep their format.
- Coming from a ride page, that ride is already selected.
- If sending fails, the form says so, keeps what was typed and offers WhatsApp.
- The form lives on `/contact/`. The sticky phone bar (Book, WhatsApp, Call) stays.

## 7. Other pages

About, groups, treks, horses, gallery, FAQ, contact and privacy get the new lettering, colours and a sharp,
full-width image at the top instead of the blurred band. Structure and approved copy stay, except:

- **Horses:** no placeholder cards. One strong image and one honest sentence until the owner sends the horses.
- **Gallery:** photos open full screen, and repeated frames are removed.

## 8. Look

- **Lettering:** Sofia Sans Extra Condensed (heaviest weight) for headlines and Sofia Sans for text, in
  English and French. Arabic needs an equally heavy headline font: compare Lalezar, Alexandria and Cairo in
  a real chapter and choose by eye. IBM Plex Sans Arabic stays for Arabic text. All fonts are self-hosted.
- **Colour:** dark olive `#232b0c`, olive `#59652f`, snow `#f6f8f4`, earth orange `#e0662f` for the route
  and small accents only. This keeps the olive brand and retires the beige cards and gold pill buttons.
- **Footage:** sharp and full-bleed, one shared colour treatment, no blur. Gradients only where text needs them.
- **Movement:** always forward, driven by scrolling. No fade-in on every block.
- **Rule:** text never crosses a rider, horse or face at any supported screen size or language.

## 9. Constraints

- Astro static site on HostGator, no backend, same security headers. No heavy animation library unless the
  builder shows plain CSS and small scripts cannot do it.
- Main content visible within 2.5 s and no layout jumps (LCP < 2.5 s, CLS < 0.1) on a mid-range phone profile.
- Video targets: opening clip at most 3 MB on desktop and 1.2 MB on phones; the whole homepage at most 12 MB
  and 5 MB. Nothing after the opening loads until the visitor gets near it.
- Phones get their own vertical cut. The crew clip follows the scroll on desktop. On phones, or wherever
  that is not smooth, it plays by itself.
- Reduced motion, data saver and no JavaScript: still images, the finished map and all text and links.
- WCAG AA, full keyboard use, and a pause control for looping video.
- Arabic is right to left throughout, but maps and footage are never mirrored.
- Every string goes through the three language files. New Arabic and French text is logged for review.
- Existing addresses, redirects, consent behaviour and tracked events keep working.
- Never invent names, prices, dates or places.

## 10. What we need from the owner

None of this blocks the build. Each item has a fallback.

| Item | Until then |
|---|---|
| Did the crossing finish? What was the route south of the Cedars? Any footage? | "Set out to", planned figures, dashed line |
| Approval to show identifiable people, especially the waving rider, and any names | **Required before launch.** Without it, open the crew chapter with the three riders |
| Half-day shoot: family, guides, horses, hands, faces | Existing shots and guest quotes |
| Clean copy of the Roy Fly video | Not used |

This design also replaces some choices recorded as locked in `CLAUDE.md` (hero, 3D scenes, fonts, page tops,
card style, placeholder horses). KiTS approves that by approving this document. The owner sees the result on
the preview before it goes live.

## 11. Order of work

1. **Homepage:** look, fonts, footage cuts and six chapters, in English, Arabic and French.
2. **Rides and booking:** ride pages, filters, sharing, shorter form.
3. **Remaining pages**, then removal of the old code and an update of `CLAUDE.md`.

Work goes on branches into `redesign/v2`, with each stage visible on the `/v2/` preview. The live site is
unchanged until KiTS uploads a new build, which happens once, after stage 3.

## 12. How we will know it worked

- Someone who has never seen the site can say, after 30 seconds, who they would ride with and how to start.
- No text covers a rider or face at 375, 768, 1440 and 1920 px, in all three languages.
- Speed and video targets above are met and measured.
- The updated automated tests pass, including the price, language, consent and no-Tennessee checks.
- In analytics: more visitors choose a ride, tap WhatsApp or start a booking than in the weeks before launch.

## 13. Left to the builder

Scroll technique, map drawing method, exact clip timings, file formats, component structure, breakpoints,
and which old tests are rewritten or retired along with the features they cover.
