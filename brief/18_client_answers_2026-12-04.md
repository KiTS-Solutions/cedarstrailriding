# 18 — Client answers, 2026-12-04 (WhatsApp, Cpt Omar Ghanem)

Four WhatsApp messages, stamped `[10:19 PM, 12/4/2026]` and forwarded by KiTS on 2026-12-04.
The date is read as 4 December 2026, matching the day they were forwarded. In day-first format
it would be 12 April, so treat the date as an assumption. They look like the owner's standard
customer broadcasts (a "Welcome to…" block and a team signature) rather than point-by-point
replies to the questionnaire. They answer parts of it but do not reply to it directly.

Transcribed **verbatim** below, then mapped to the questionnaire and to what the site said at the
time. **Applied 2026-12-04 on branch `content/pricing-trails` (into `redesign/v2` only; `main`/v1
unchanged)**, per the owner decisions in § 5: `05_site_facts.json` (trails, `pricing`,
`rider_policies`, pin), the locale files, and the trails, treks, groups and FAQ pages.

---

## 1. Verbatim messages

### 1a. Trail rides price list
```
🏇🏻 CTR trail rides price list 🌲

1. Daily program:
1st Hour 40$ (+30mins +15$)
a. Samqaniyeh, Maaser-Beiteddin, Beiteddin, Kfarnabrakh, AinwZein:
🌳Mini Trail 30$(40min)
🌲Wild Pines 40$(60min)
🌳🌲Pines-Wild Pines 55$(90min)
🪨Rocky Trail 55$(90min)
🌿Green Fields 70$(120min)
⛰️Panoramic 85$(150min)
b. Beiteddine Historical Trails:
🏯 Mir Amin Palace 55$(90min)
🏰 Beiteddine Palace 70$(120min)

2. Lebanon By Saddle 🇱🇧:
1st Hour 50$ (+60mins +35$)
Akkar, North, Bekaa, Mount-Lebanon, South - Trails, yearly schedule.

3. Multi-Day 2 to 8 days treks
4. Private Tours - Upon request
5. North to South, Akkar to Tyre
           .....................

🐎 Cedars X-treme Team 🏔️
```

### 1b. Rider rules
```
☆☆
🐎 Welcome to 🌲
🏇 Cedars Trail Riding (CTR) 🏇🏻
🐎 Home of strong horses, tough riders & endless trails 🌳

🏇🏻 Rider Weight Limit: Max 100 kg 👤
🛡️ Safety First: Please wear helmets at all times ⛑️
⏰ Be On Time: Arrive 15 minutes early to enjoy the full ride ⌚️
💳 Booking: Confirm with a deposit (non-refundable within 72h, 3 months credit) for short tours ✅
✍️ Waiver: All riders must sign before riding 📄
❤️ Ride With Care: Love & respect your horse 🐴
🐎 Animal Welfare: Rides stop if a horse is pushed too far ❌
🌿 Respect All: Guides, horses & nature are your trail partners 🙏🏽
```

### 1c. Location
`https://maps.app.goo.gl/s4afnMpM9hAcvGaR7`. This is a different short link from the one in
`05_site_facts.json`, and it could not be resolved from here (connection timeout). It is
**unverified** where it points. Someone needs to open it and paste the full URL.

There is also an existing mismatch, checked 2026-12-04 by decoding the plus codes:
- The site's coordinates `33.6864028, 35.5902012` sit in plus-code cell `MHPR+H3`, the code
  stored as `plus_code_area_short`.
- The stored `maps_url` (`maps.app.goo.gl/8TBFZgxcnUNDyY746`) now resolves to Google's place
  label **`MHQQ+FQ9`**, about 33.6887, 35.5895. That is roughly 250 m north of the site's pin.
- The stored `plus_code` `"MHPXVG5V+FV (canonical)"` is not a valid plus code. It decodes
  outside valid latitude. It isn't used anywhere in `src/`.

The site's coordinates feed the JSON-LD `geo` and the footer and contact pin. Confirm which pin
is correct before launch.

### 1d. Events price list
```
Cedars Trail Riding
Events Price List:

30    mins   30$
60    mins   50$
90    mins   70$
120  mins   85$

Half day 140$
Full day 225$
(Including meals & Transportation)
(Camping available for extra fees)
```

---

## 2. Mapped to the questionnaire

| Q | Topic | Status |
|---|---|---|
| 7 | Booking policy | **Partly answered.** Deposit confirms a short-tour booking; "non-refundable within 72h, 3 months credit". Payment methods are not stated. |
| 8 | Pricing | **Prices received.** He has **not said** whether they should be published (a / b / c). |
| 11 | Trails | **Partly answered.** Durations for 8 named trails and a 100 kg weight limit. Difficulty, group size and minimum age are still missing. |
| 13 | Multi-day treks | Only "2 to 8 days". Logistics still missing. |
| 19 | Extras | Events: half and full day "including meals & transportation", camping extra. Private tours on request. |
| — | Rider rules (new) | Helmets at all times, arrive 15 min early, signed waiver, rides stop if a horse is pushed too far. |
| 1–6, 9, 10, 12, 14–18, 20–22 | — | **Not answered yet.** |

Pricing arithmetic is internally consistent: daily trails follow $40 for the first hour plus
$15 per extra 30 min (60→40, 90→55, 120→70, 150→85). The 40-minute Mini Trail is a flat $30.

---

## 3. Conflicts with what the site currently says

1. **The trail names don't line up.**
   - The site lists Marj Bisri, Barouk Cedars, Pine, Beit Eddine, Panoramic, Rocky and Custom
     (from `05_site_facts.json`).
   - The owner's daily list is Mini Trail, Wild Pines, Pines–Wild Pines, Rocky, Green Fields
     and Panoramic, plus two historical trails: Mir Amin Palace and Beiteddine Palace.
   - Possible matches to confirm, not assume: Pine ↔ Wild Pines or Pines–Wild Pines;
     Beit Eddine ↔ Beiteddine Palace or Mir Amin Palace.
   - Marj Bisri is stored as "1 to 3 days", so it may belong under multi-day treks.
   - Barouk Cedars has no obvious match.
   - New offerings: Lebanon By Saddle (nationwide, yearly schedule) and the "North to South,
     Akkar to Tyre" traverse.
2. **The shortest ride is no longer "1 hour".** The Mini Trail is 40 min and events start at
   30 min. The "1 hour" wording appears in `nav.trailsDesc`, `home.ridesDesc`,
   `home.heroSub` ("a peaceful one-hour ride"), `meta.desc` and
   `05_site_facts.json → duration_spectrum`.
3. **Live FAQ copy conflicts with the deposit rule.** `faq.6.a` says "Rides are
   weather-dependent; we reschedule or refund." The owner's rule makes the deposit
   non-refundable within 72 h and turns it into 3-month credit. Confirm how weather
   cancellations are handled.
4. **New rider rules aren't on the site yet.** A 100 kg weight limit, a waiver and arriving
   15 min early aren't mentioned anywhere. Helmets are consistent: `faq.3.a` already says
   "we provide helmets". `faq.2.a` still reads "(Minimum age to confirm.)".
5. **Pricing.** The locked build decision is "no prices anywhere" (CLAUDE.md, and the smoke test
   asserts no pricing text; `form.disclaimer` says "no prices are shown here"). Publishing any
   of these prices reverses that decision.
6. **Brand spelling.** He signs as "Cedars X-treme"; the site and footer use "Cedars Xtreme"
   (`label.managedBy`, brand-family strip).
7. **Events price list.** It is unclear whether the prices are per person or per group, and
   whether "including meals & transportation" covers only the half and full day or all of them.
8. **Deposit wording** is ambiguous. One reading: cancel within 72 h of the ride and the deposit
   is not refunded but becomes credit valid for 3 months.
9. **Owner's name.** The WhatsApp contact shows as "Cpt Omar Ghanem". That doesn't confirm him
   as founder (questionnaire Q14). Don't put it on the site until he confirms it.

---

## 4. Open decisions (owner)

- Publish prices? (a) none, (b) "from $X", or (c) full price list.
- How do the site's trail names map to his list? Are Marj Bisri and Barouk Cedars still
  offered (as multi-day or Lebanon By Saddle), or retired?
- Weather cancellations: reschedule, refund, or credit?
- Minimum rider age.
- Are prices per rider? Are the event prices per person?
- Confirm the deposit and credit rule in plain words, and the accepted payment methods.
- Is there a published "Lebanon By Saddle" yearly schedule we can link to or show?
- "Cedars Xtreme" or "Cedars X-treme": which spelling is official?
- Is the new Maps link the correct pin?

---

## 5. Owner decisions, relayed by KiTS 2026-12-04

Numbers refer to the follow-up WhatsApp, not the original questionnaire.

| # | Question | Answer |
|---|---|---|
| 1 | Prices on the website | **c — show the full price list.** This reverses the "no prices anywhere" build decision. |
| 2 | Per rider? Events per person or per group? | **All prices are per person**, events included. |
| 3 | Deposit / weather cancellation | *Not answered yet.* |
| 4 | Trail names | **His new list is correct.** Add trails that are missing and replace any he has corrected. Keep the old trails as well, in addition to the new ones. |
| 5 | Minimum rider age | *Not answered yet.* |
| 6 | Lebanon By Saddle schedule link | *Not answered yet.* |
| 7 | Xtreme / X-treme spelling | *Not answered yet.* |
| 8 | Is the location he sent the meeting point? | **Yes.** `maps.app.goo.gl/s4afnMpM9hAcvGaR7` was resolved on retry. It is the same Google place as the stored `maps_url` (place id `0x151f21f5a6ae1b67:0x12de4a7be3da420f`, labelled `MHQQ+FQ9`, about 33.68866, 35.58949). The site's coordinates (`MHPR+H3`, about 250 m south) should move to this pin. |

Follow-up the same evening, relayed by KiTS:
- **Renames confirmed:** Pine Trail → Wild Pines, Beit Eddine Trail → Beiteddine Palace,
  Custom Trails → Private Tours. Marj Bisri and Barouk Cedars stay.
- **Scope:** the redesign only. `main`/v1 keeps no prices and the old trail list.

Still open: Q3 (deposit and weather), Q5 (minimum age), Q6 (schedule link), Q7 (spelling).

Assumptions made in the build, for the owner to confirm:
- **Difficulty chips:** "Beginner-Friendly" was carried over from Pine Trail and Beit Eddine Trail
  to Wild Pines and Beiteddine Palace.
- **New trails:** Mini Trail, Pines-Wild Pines, Green Fields and Mir Amin Palace have no
  difficulty level yet.
- **Descriptions:** the one-line descriptions for the five new items are written from their names.
- **Village spellings:** normalised to "Maasser Beiteddine" and "Ain w Zein".
- **Meals and transport:** shown as included for the half and full day only.
