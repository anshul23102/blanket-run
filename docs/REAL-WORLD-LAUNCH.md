# Blanket Run: real-world launch plan for Delhi

Written 19 Dec 2026 by a solo student builder. Question: **"What do we need to run this in Delhi tomorrow, and what would break?"** Sources and raw findings: [research/15-launch-research.md](research/15-launch-research.md) (tags there: `[read]`, `[summary]`, `[secondary]`, `[inference]`, `[unverified]`). Earlier research: [research/](research/README.md).

**Update, evening of 19 Dec 2026.** Since this plan was first written the app gained: an opt-in alert bell (no push to a closed app), Help near you, helplines on every run, a board "What to do first" strip with filters and a counts-only WhatsApp status text, shorter caretaker and volunteer flows with undo, a delivery slip and a how-to-ask poster, an offline shell, and a Telegram demo reply for unlinked chats. 996 unit and integration tests pass (1 skipped) and 56 end-to-end checks pass. Alarm forwarding to an operator Telegram chat is **written in CDK but not deployed**. Rows below are updated where they changed; nothing was used by a real NGO.

Conventions: **[estimate]** is my number, not a quote. **[unverified]** means I could not confirm it. Exchange rate assumed INR 90 per USD for budget lines. Nothing in this document has been tested with real users.

---

## 1. Verdict

**What can run tomorrow, exactly.** With one friendly NGO and one to three shelter caretakers, the web app at the Amplify URL can run as a **shadow tool beside the NGO's existing WhatsApp group**, not instead of it. The author creates the accounts by hand (coordinator, three caretakers, up to about 20 volunteers; `docs/ADMIN-ONBOARDING.md`), sets the Telegram token and webhook, seeds the shelters, and the NGO coordinator enters **real stock** from their collection points. Caretakers update **counts only** (blankets short, people tonight, women/children flags). Volunteers claim runs; the database stops two people taking the same blanket; every screen has `tel:` buttons for 112, 14461 and the other helplines. Printed token cards and QR posters work today. At this size the account limits (Lambda concurrency 10, throttles) are **not** the problem: about 30 users polling every 20 s is roughly 1.5 requests a second. The coordinator keeps the WhatsApp group as the fallback and phones the shelter if the app and the shelter disagree.

**What cannot run tomorrow, and what would break.** No Indian phone number, missed-call line, SMS or WhatsApp (each needs the NGO's registration papers and 2 to 4 weeks). No voice notes in (Transcribe blocked on this account). Nothing is in Mumbai: the app is in Sydney and caretaker text goes to Bedrock in us-east-1, so we cannot say "your data stays in India". No one owns support at 2 AM except the author, who is a student with an exam calendar. DUSIB has not been asked, and the shelter caretakers work for a Shelter Management Agency (SMA) that has not said yes. The copy has not been read by a native Hindi speaker. There is no privacy notice and no named grievance contact. The app's alert bell works only while the app is open (no push to a closed app), and the alarm forwarder that would send a failure to the author's phone is written but not deployed. The first cold night will find the next five problems; this plan is how to find them with a safety net underneath.

**What this app is not.** It does not rescue anyone, run a shelter or replace 112. It moves blankets. It is harmful if it becomes a map of where homeless people sleep (section 11).

---

## 2. Day-1 blockers

"Day 1" is the first real night with the NGO. P = blocks the pilot; S = blocks scale beyond a pilot.

| # | Item | Why it blocks | Owner | Time to fix | Workaround |
|---|---|---|---|---|---|
| 1 | **Telegram bot may not be live**: at deploy the SSM token was the placeholder and the webhook was not set (`DEPLOYED.md`); owner to confirm current state. The unlinked-chat demo reply also needs the intake Lambda redeployed | Caretakers cannot send a need by chat (P) | Author | 30 min (steps in `docs/TELEGRAM-DEMO.md`) | App-only for caretakers until done |
| 2 | **No coordinator account yet**; all passwords admin-reset (SES sandbox, no emailed codes) | Nobody can sign in; a forgotten password at 11 PM needs the author (P) | Author | 1 hour + a reset runbook | Print a one-page reset procedure; give the NGO coordinator a second admin-level contact in the NGO only after training |
| 3 | **No alert reaches a person (today)**: `budgetEmail` unset, so the $20 budget and the DLQ alarm email are skipped; no uptime check. A forwarder to an operator Telegram chat for the DLQ alarm, four Lambda error alarms and the budget is **written in CDK, not deployed**, and needs two SSM parameters (`docs/ADMIN-ONBOARDING.md` section 4) (P) | A failed redirect or expiry is silent at night | Author | 1 hour (create parameters, `cdk deploy`, raise a test alarm) | Set `budgetEmail`; free external uptime ping; the coordinator phones the author at set check-in times |
| 4 | **Nobody at DUSIB or the SMA has agreed** (P) | Caretakers are SMA employees; confirming receipt in our app is outside their job description | Author + NGO lead | 1-2 weeks for an answer | Start with one shelter whose SMA the NGO already works with; NGO supplies blankets via the DUSIB donation SOP and its slip, app is the NGO's internal tool |
| 5 | **No privacy notice, consent text, retention rule, grievance contact** (P) | We store volunteer and caretaker phone/email/name; DPDP duties start about 13 May 2027 and the right behaviour starts now | Author + NGO | 2-3 days drafting; CA/lawyer read 1 week | Collect the minimum; show a Hindi/English notice at first sign-in; name the NGO coordinator as grievance contact |
| 6 | **Hindi and English not read by a native speaker; token cards and posters not proofed** (P) | A wrong word on a printed card cannot be fixed on the night | Author + NGO volunteer | 1 day | Print only 50 cards first |
| 7 | **No on-device test with real caretakers**; low-end Android, patchy data, dead batteries untested (P) | Most likely first failure | Author + NGO | 1 evening table-top | Run a 60-minute dry run with fake data before any real night |
| 8 | **Real stock is not in the system; DUSIB data has known flaws** (swapped coordinates fixed, 200 of 383 listed locations have no usable coordinates, capacity on paper sums to 20,900 vs 7,092 beds in the official Winter Action Plan, README) (P) | Wrong "nearest shelter" or "needs" erodes trust in one night | NGO coordinator + author | 1 day | Restrict the pilot to 1-3 shelters whose locations were checked by walking or a phone call |
| 9 | **Region and account**: project-style account locked to Sydney; Lambda concurrency 10; SES sandbox; Transcribe blocked; Bedrock in us-east-1; account may end with the hackathon plan (S, and a data-residency promise we cannot make) | We cannot promise India residency; a plan ending or an SCP change could take the service down mid-winter | Author | 1-2 weeks (new standard account + CDK redeploy + restore) | Say "Sydney" in the notice; keep PITR on; export the table weekly (section 7) |
| 10 | **No escalation owner at 2 AM** (P) | App bug or outage with no human | Author + NGO | 1 day | Written rota; app is never the only channel (WhatsApp + phone remain) |
| 11 | **`docs/DEPLOYED.md` holds account id and resource ids** (P) | Leaking infra identifiers when the repo goes public | Author | 5 min | Keep it out of git (SUBMISSION checklist already says so) |
| 12 | **Open-Meteo runs warm; IMD API key not obtained** | Cold-night level may be understated | Author | 1-2 weeks (IMD asks for a static IP, research/03) | The coordinator can set the level by hand from IMD/NDMA alerts; the app already subtracts 3 C [unverified correction] |

---

## 3. People and partners map

| Who | What they need from the app | What they give to it | Notes |
|---|---|---|---|
| **DUSIB control room** (24x7; 14461, 011-23378789, 011-23370560, WhatsApp number in the 2023 SOP) and **SMA rescue teams** (15 teams, 10 pm-4 am) | Nothing from the app tonight; later, a count of unmet needs and clusters by area, from the NGO | The rescue route for a person in danger; occupancy data (public report); eventual data-sharing letter | App sends the volunteer to them with `tel:`; it does **not** file complaints on their system. [SOP](https://delhishelterboard.in/main/wp-content/uploads/2023/11/SOP-for-donation.pdf) |
| **DUSIB Director (Night Shelter)** | A one-page letter: who we are, counts only, no photos, what we ask | Nodal officer for donations; can say whether an NGO supplier needs anything beyond the SOP; JAAC access | Room 57, Punarwas Bhawan; dirnds.dusib@gmail.com, dusibnightshelter@gmail.com |
| **Shelter caretakers** (employed by SMAs; one per 8-hour shift) | Big buttons, Hindi, works with one thumb and poor signal, no extra paperwork | Tonight's counts; confirmation of receipt (printable as the DUSIB **donation slip**) | The weakest link is their time and phone, not willingness |
| **SMAs / NGOs that run shelters** | Permission message to their caretaker; not being blamed for a bad count | Their view of what is wrong at their shelters | Ask the NGO partner who the SMA is for the pilot shelter |
| **The friendly NGO** (coordinator, volunteers) | A single board for needs and stock; no double trips | Stock, volunteers, local judgement, the registration papers needed for phone channels | Pilot owner on the ground |
| **Delhi Police (beat officer, local station)** | Nothing from us. We never share cluster data | 112; possible awareness of NGO night runs [unverified] | Inform by letter, carry NGO ID, never publish distribution points. No formal NGO liaison scheme found |
| **Hospitals / ambulance** (102, 112) | Nothing | Emergency care | App shows nearest hospital from OpenStreetMap (research/13) labelled unverified; `tel:` only |
| **Women's helplines** (181, 1091, 112), **Childline 1098**, **Tele-MANAS 14416**, **elderly 14567** | Nothing | Help for the person | Numbers come from research/08; re-confirm each before printing |
| **Collection points** (NGO office, gurdwara, RWA, Goonj centres) | Stock-in screen, a "low stock" nudge | The blankets | Goonj is a source, not a partner unless confirmed |
| **CSR funders / donors** | A night report with counts and cost per person kept warm | Money (to the NGO, never to us) | Need the NGO's 12A/80G and CSR-1 first |

---

## 4. Channels for people without smartphones or data

A homeless person should never have to own anything. Our users are helpers; the person gets reached through a human, a card or a free call.

### Stage 1: now (works tomorrow)

| Channel | Who it serves | Cost | Prerequisites | Risk |
|---|---|---|---|---|
| **Helper PWA (volunteer, caretaker, coordinator)** | Anyone with a basic Android phone and some data | Hosting (section 10); user data use is small | Admin-created account | Dead phone, no data; offline queue exists but untested on real devices |
| **Telegram bot** | Caretakers and volunteers with smartphones | Free (Telegram bot API, [bot FAQ](https://core.telegram.org/bots/faq)) | Token set; link by token card | Low reach vs WhatsApp; chat ids kept as hashes; messages pass through Telegram's servers (abroad) |
| **Printed token card + QR poster** (`BR-XXXXXX`) | Someone with no phone, via any helper; passers-by with phones | [estimate] INR 3-8 a card, INR 15-30 a poster | Native Hindi proof; coordinator approves each card | A card is a link to a need, not an identity; a lost card is a nuisance, not a leak |
| **`tel:` handoffs** (112, 14461, 181, 1091, 1098, 102, 14416) | Everyone | Free to the caller | Numbers re-confirmed | We do not call for the user; stale numbers harm |
| **Proxy request** ("file for someone else") | People without phones | Free | Training the helpers | Over-filing counts to look useful |

### Stage 2: 2 to 4 weeks (needs the NGO's papers)

| Channel | Who it serves | Cost [estimate where not cited] | Prerequisites | Risk |
|---|---|---|---|---|
| **Missed-call IVR line** (a vendor such as Exotel, MyOperator, Knowlarity; or Gram Vaani/OnionDev as a partner) | Feature-phone users and anyone borrowing a phone; works without reading | Plan INR 3,750-5,000/month for MyOperator Office, billed annually, ex-tax ([source](https://myoperator.com/india-pricing)); Exotel is quote-based, per-minute roughly INR 0.5-1.5 per an integrator ([source](https://edesy.in/services/exotel-integration-india), vendor marketing); budget INR 10,000-50,000 for the first year | NGO KYC (trust/society: registration certificate, PAN, authorised person's ID, [Exotel](https://developer.exotel.com/docs/faqs/account-setup)); a recorded Hindi menu; a human who listens to the voice notes | The caller's phone number is personal data. Keep it hashed, delete in 72 h, no list of callers. Calls for people in danger must say "call 112" first. If nobody listens to the line, it is worse than no line |
| **SMS to caretakers and volunteers** | Feature-phone caretakers | DLT entity about INR 5,900 (conflicting sources), then INR 0.10-0.25 per SMS ([research/15 C](research/15-launch-research.md)) | NGO as principal entity (trust eligibility [unverified]); header and templates, 7-15 days | Templates are rigid; night alerts must be service-type; not worth it for 3 shelters |
| **WhatsApp via a BSP** | Volunteers and caretakers who live on WhatsApp | BSP INR 999-9,999/month illustrative; Meta INR 0.115 utility, 0.8631 marketing; 1,000 free service messages/month; eligible non-profits keep free service messages through 31 Dec 2027 ([Meta](https://developers.facebook.com/docs/whatsapp/pricing)) | Create the account in **INR**, not USD (deadline 31 Dec 2026); business verification 7-14 days, trust/society documents [unverified] | A BSP sees the messages; templates need approval; scope creep toward beneficiaries |

Recommendation: add **WhatsApp for volunteers/caretakers only if the NGO already has a Business account**, and the **missed-call line only with an NGO that already pays for one**. Reusing theirs saves the KYC and the number.

### Stage 3: later (not planned)

| Channel | Verdict |
|---|---|
| **USSD** | No self-serve route for a small NGO found [unverified]. A missed-call IVR reaches the same phones. Do not plan. |
| **Community radio** | Licensing is the broadcaster's job. Possible partnership for "give a missed call to ..." announcements, once a line exists. Not researched in depth. |
| **Toll-free 1800** | Higher activation and inbound per-minute charges ([Exotel](https://developer.exotel.com/docs/faqs/pricing-plans)); only if a funder pays. |

---

## 5. Data and legal

### 5.1 DPDP checklist (Act 2023, Rules notified 13 Nov 2025; most duties apply from about 13 May 2027)

Status of each row is **ours to do**; no NGO or small-entity exemption was found ([research/15 G](research/15-launch-research.md)).

| Duty | What we do |
|---|---|
| **Notice** in plain Hindi and English, separate from other text, with purpose, contact and how to withdraw/complain | Show at first sign-in and on the sign-in page; text outline in 5.2 |
| **Consent**, free and specific; withdrawal as easy as giving | Checkbox per purpose (account, Telegram link, optional women-volunteer pairing). "Delete my data" button already planned |
| **Purpose limitation** | Use phone/email only for sign-in, alerts and run coordination; never for fundraising or sharing |
| **Retention and erasure** | Table 5.3. Erase when the person leaves or after the season; note logs must be kept at least a year ([Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)): keep logs without personal fields |
| **Security safeguards** | Cognito admin accounts, HMAC token cards, SSM secrets, DynamoDB encrypted at rest (AWS default), PITR on, least-privilege IAM; pen-test checklist in section 7 |
| **Breach response**: tell the Board without delay and give a detailed update within 72 h; tell affected people without delay | Written incident plan (section 6.9) names who sends what; template emails prepared in advance |
| **Children's data**: verifiable parental consent; no tracking | We hold **no** child's personal data. Counts of children are aggregate. Do not allow under-18 volunteers on night runs; blur cluster locations (5.4) |
| **Grievance contact** | A named person at the NGO and the author; a reachable email, replied to in 7 days [our target; the Rules gave no fixed period in the sources read] |
| **Cross-border** | Disclose Sydney and us-east-1 (Bedrock). Check Section 16 with counsel [unverified] |
| **Not a Significant Data Fiduciary** | No DPIA mandate, but section 5.4 is a DPIA-style note anyway |

### 5.2 Privacy notice outline (bilingual, one screen, under 200 words each)

1. **Who we are:** the NGO (data fiduciary for its volunteers) and Blanket Run (the tool).
2. **What we keep:** name or nickname, phone or email for sign-in, which shelter/point you act for, your claims and deliveries, the time and place of a drop (to the nearest 250 m).
3. **What we never keep about the people we help:** names, faces, ID numbers, religion, nationality, exact sleeping spots, phone numbers.
4. **Why:** so two volunteers do not take the same blanket, and so the coordinator can check a night happened.
5. **Who sees it:** your coordinator; DUSIB only as counts, never with names; no sale, no advertising.
6. **Where it is:** servers in Sydney (Australia); caretaker messages are read by an AI service in the USA (Bedrock) and not kept by us beyond [verify in code: raw text retention].
7. **How long:** table 5.3.
8. **Your rights:** see, correct, delete (button); withdraw consent; complain to [name, email, phone]; next the Data Protection Board.
9. **If something goes wrong:** we will tell you and the Board within the legal limits.

### 5.3 Retention (our proposal)

| Data | Keep | Then |
|---|---|---|
| Volunteer/caretaker account (contact, ids) | While active + 30 days after last night | Delete; keep opaque id in audit events |
| Need and claim events (counts, shelter id, times) | Season + 400 days (current TTL), personal fields removed | Aggregate to CSV with counts under 5 suppressed (research/10) |
| Telegram chat id (hashed) | While linked | Unlink on request |
| Cluster sightings (coarse cell, count) | 72 hours live, then district counts | Delete cell-level |
| IVR/SMS sender number (future) | 72 hours, hashed | Delete |
| Voice notes (future) | 7 days | Delete (S3 lifecycle) |
| Backups (PITR) | 35 days max | Rolls off |

### 5.4 DPIA-style risks

| Risk | Likelihood x impact | What reduces it |
|---|---|---|
| **Eviction or enforcement misuse**: a list of where people sleep is handed to "beautification" drives or police. 70% report evictions, 67% police harassment ([IGSSS](https://mediavigil.com/news/ground-report/igsss-release-report-on-home-less-people-in-india/)) | Medium x Severe | Counts only; cluster locations blurred and visible only to vetted coordinators; no export of cluster cells; written policy "we will not share cluster data with any enforcement agency without a court order", reviewed by the NGO's board; no public map |
| **Women and children**: location of a women's cluster lets someone harm them | Low-medium x Severe | Blur; women's clusters never shown to general volunteers; woman volunteer pairing; no names |
| **Re-identification** from small counts + place + time ("3 people under the flyover at 11 PM") | Medium x Moderate | Aggregate to district; suppress counts under 5 in any export; 24-hour delay on cluster counts |
| **Volunteer data leak** (phone numbers, home area) | Low x Moderate | Minimum fields; admin-created accounts; no volunteer list in exports; no per-person leaderboards |
| **Crowds drawn by "free blankets here"** | Medium x Moderate | Never publish distribution times/places; hand-outs match head count |
| **Telegram and Bedrock as third parties** | Certain x Low-moderate | Disclose; tell caretakers not to type names; reject text with an obvious name pattern (feature to build) |
| **A caretaker is blamed for a bad count** | Medium x Moderate | Show "official vs caretaker" side by side with timestamps (research/10, M28); never rank caretakers |

### 5.5 What we refuse to collect

Names of beneficiaries. Photos of faces or sleeping people. Aadhaar, voter id, ration card or any ID number. Religion, caste, nationality, migration status. Exact GPS of a sleeping person. Phone numbers of beneficiaries as a list. Anything we would be uncomfortable handing to a court. DUSIB's own Rain Basera app takes photographs ([Jagran](https://www.jagran.com/delhi/new-delhi-city-delhi-winter-action-plan-202526-shelters-for-homeless-40039766.html)); we deliberately do not.

---

## 6. Operations

### 6.1 Volunteer onboarding (30 minutes, in person or video)

1. Why we count and do not name. 2. Phone: install the app, sign in, language, offline. 3. Claim, pick up, deliver, confirm, in one dry run. 4. Safety rules (6.3). 5. What to do for a person who looks unwell (6.4). 6. The notice and consent. Admin creates the account only after steps 1-6.

**Hindi training cards to print (A5, one idea per card, native-reviewed):**

1. "आज रात का काम" (a run, step by step). 2. "सुरक्षा के नियम" (safety). 3. "ठंड से बेहोशी: क्या करें, किसे फ़ोन करें". 4. "अंगीठी और धुआँ: कार्बन मोनोऑक्साइड". 5. "खाँसी दो हफ़्ते से ज़्यादा: टीबी के लिए अस्पताल भेजें". 6. "किसी का नाम, फ़ोटो या आधार नहीं लेना". 7. "महिला या बच्चा अकेला: 112 / 1091 / 1098". 8. "ग़लत गिनती हुई तो: कैसे ठीक करें". 9. "पासवर्ड भूल गए: किसे फ़ोन करें". (Titles are drafts; a native speaker must finalise.)

### 6.2 Women-volunteer pairing

Women never run alone at night. Pairs, not solos: two women, or a woman with a trusted man from the same group. Shelters for women are visited by women. Share the run with the coordinator before leaving; check in after. The app asks "second person with you?" before a night claim and offers a "woman volunteer requested" flag on a need. These are rules we propose [inference]; **ask the NGO what they already do**. Research/06 notes no citable source on women's night safety.

### 6.3 Night safety rules (draft)

- Run only inside the 8 PM-1 AM window unless the coordinator agrees.
- Two people per vehicle; no volunteer under 18 on a night run.
- Do not wake sleepers unless needed; if others are around, wake the person so the blanket is not stolen ([Better India](https://thebetterindia.com/4668/ncr-blanket-distribution-drive-helping-the-poor-in-their-battle-for-survival/)); log "woke for theft" as a safety signal.
- Do not give cash. Do not take photos. Do not argue with anyone about ID; if someone was turned away from a shelter, log "ID not required, refused" and tell the coordinator.
- If a place feels unsafe, leave and tell the coordinator.
- Hand over to 112 / 102 for any medical or safety emergency.

### 6.4 Protocols (all three are **hand-offs**, not treatment)

- **Hypothermia:** slurred speech, confusion, stops shivering, very cold skin: call 102/112 first, move out of wind, remove wet clothes, wrap, warm drink only if awake. Do not rub the limbs. [general first-aid knowledge, not sourced; the NGO's medical adviser must approve the card]
- **Carbon monoxide (angithi or coal fire in a closed space):** headache, drowsiness near a burning angithi: move the person to fresh air, call 112, never leave a fire inside a tent or closed room.
- **TB:** cough over two weeks, weight loss, night sweats: advise a mask, direct to the nearest government DOTS/health facility; the app never records the person's name.

### 6.5 How a run works end to end, at 11 PM

1. 21:00 coordinator opens the board; level auto-set from IMD/NDMA, adjustable by hand.
2. Caretaker taps "short" counts at the shelter (or sends Telegram: "30 kambal chahiye, 8 bachche hain" and confirms on the card).
3. Board ranks needs by cold, shortage, women/children/elderly/wet-night flags.
4. Volunteer taps **Claim**; the database holds those units for 45 minutes.
5. Volunteer picks up (mark **Picked**), taps **Navigate**, drives.
6. If the need is met elsewhere meanwhile, the phone shows the next-highest need.
7. Caretaker taps **Received**; the slip is printable for DUSIB.
8. Volunteer marks **Done**; coordinator sees outcomes.
9. 01:00 coordinator "closes the night"; the report is generated.

What can fail at each step is in section 9. Tell volunteers: if the app breaks, **phone the coordinator and keep driving**.

### 6.6 Coordinator playbook for a cold-wave night

- **Before 6 PM:** check IMD/NDMA alerts; set the level; check stock at each point; confirm tonight's volunteers and the on-call phone number.
- **6-9 PM:** push stock to the top three needs; ask each caretaker for a number before 9.
- **9 PM-12 AM:** watch holds expiring in 10 minutes; phone a volunteer who has been idle after claiming; do not let one shelter take everything.
- **After midnight:** only phone-assisted runs; stop at 1 AM.
- **After:** close the night; list three things that went wrong; fix the data, not the people.
- **Never** share clusters with anyone outside the NGO board.

### 6.7 Support and escalation (who answers at 2 AM)

| Level | Who | How reached | Covers |
|---|---|---|---|
| L0 | Volunteer or caretaker | Hindi card | Retry; use the other phone; phone the coordinator |
| L1 | NGO coordinator | Phone | Data fixes, claims, manual overrides on the board |
| L2 | Author (on-call rota, one week at a time) | Phone, set windows 8 PM-12 AM, plus Telegram alert | Outage, password reset, rollback |
| L3 | Author's mentor or a second maintainer (to be found) | | Anything the author cannot fix |
| Emergency | Always | 112 / 102 / 14461 | Danger to a person |

Honest limit: the author is one student. The pilot should be run on nights the author is available, with a stated cut-off time.

### 6.8 Misuse handling

- **Fake or inflated needs:** need counts above capacity are flagged for coordinator review (Wave 1A); compare official vs caretaker numbers; ask for a second caretaker's confirmation on large asks.
- **Hoarding (claims never picked up):** max 3 active claims; 45-minute hold; repeated expiry from one account shows to the coordinator privately, never as a leaderboard.
- **Resale of blankets:** no strong Delhi evidence ([research/06](research/06-ngo-operations.md)); log delivery with a second person's confirmation; no face photos.
- **Telegram abuse (spam, strangers):** a chat can use the bot only after linking with a token card the coordinator issued; unlink on request; ban list by hashed id; rate limit; never post in groups.
- **Content moderation:** the bot only parses counts; free text is never stored as a public message; any message with a name, number or photo is dropped.

### 6.9 Incident-response plan (data or safety)

| Step | Action | Owner |
|---|---|---|
| 1 | Stop the harm: disable the account or token; set the table to read-only if needed | Author |
| 2 | Record who, what, when (no personal data in the note) | Author |
| 3 | Tell the NGO coordinator within 1 hour | Author |
| 4 | If personal data of volunteers leaked: notify affected people without delay; send the Board the detailed update within 72 hours ([Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)); take advice from the NGO's CA/lawyer | NGO + author |
| 5 | Restore from PITR if data was corrupted (restore creates a new table, section 7) | Author |
| 6 | Write what changed; update this document | Author |

---

## 7. Technical readiness

All commands below are **to run later** after the owner approves; nothing was run for this document.

### 7.1 For tomorrow (pilot as it is)

- Set the Telegram token and webhook (`DEPLOYED.md` "Still to do").
- `aws cognito-idp admin-create-user` for the coordinator, three caretakers and about 20 volunteers (`ADMIN-ONBOARDING.md`).
- Set CDK context `budgetEmail` so the $20 budget and DLQ alarm email exist; redeploy.
- Deploy the alarm forwarder that is already written (SNS topic to the author's Telegram chat, free): create `/blanket-run/operator-bot-token` and `/blanket-run/operator-chat-id`, redeploy, raise a test alarm. Alerts to a phone by **SMS are not an option** without DLT; do not rely on AWS SNS SMS to India [unverified; confirm in the SNS India docs].
- Add a free external uptime check to the Amplify URL and the API `/health` route.
- Take a table export before each night: `aws dynamodb export-table-to-point-in-time` or a scan to S3 (costs only storage), plus PITR (already on).

### 7.2 Move to a standard account in Mumbai (weeks 2-4)

Why: the data-residency promise; Transcribe; SES; larger default quotas; not depending on a hackathon project account.

1. Create a **standard** AWS account for the NGO or the author, with the correct contact address; confirm the Region options before you build (the README says project-style accounts get a Region from the contact country and it cannot be changed) [unverified how to pick Mumbai on a standard account].
2. Request quotas: Lambda concurrent executions `L-B99A9384` to 1,000; SES production access **in ap-south-1** (per-Region; hours to a week, no SLA, [AWS docs](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html)); keep admin-created accounts as the fallback.
3. Transcribe: Hindi (`hi-IN`) is supported ([docs](https://docs.aws.amazon.com/transcribe/latest/dg/supported-languages.html)); confirm availability in ap-south-1 on the pricing/regions page [unverified]; remove the SCP-dependent code path only when proven.
4. Bedrock: Nova Lite appears available in Mumbai **only through geographic cross-Region inference**, not in-Region ([Bedrock availability](https://docs.aws.amazon.com/bedrock/latest/userguide/models-region-compatibility.html), [summary of a long page; verify]). So **do not claim "prompts never leave India"** unless the console shows an in-Region model. Alternative: a rules-based parser for the common Hinglish phrases with the LLM only as a fallback.
5. Redeploy with `cdk deploy`, restore a copy of the old table (PITR restore always creates a **new table**, [AWS docs](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/PointInTimeRecovery_Howitworks.html)), re-run seed and feeds, repoint the web build (`VITE_API_URL`, `VITE_COGNITO_*`), update the Telegram webhook.
6. Secrets: move to Secrets Manager only if rotation is wanted; otherwise rotate the SSM SecureStrings by hand each season: changing `token-key` invalidates every printed card, changing `chat-key-pepper` unlinks every chat (so reprint and relink) (`ADMIN-ONBOARDING.md`).

### 7.3 Backups, monitoring, on-call

- **PITR:** on (CDK). Set `RecoveryPeriodInDays` explicitly (1-35; price does not change with the window, [AWS](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/PointInTimeRecovery_Howitworks.html)). Test one restore into a throwaway table before the season; time it.
- **Alarms (DLQ depth and four Lambda error alarms exist in code; forwarding is not deployed). Still to add:** API 5xx rate; Lambda errors and throttles; DynamoDB throttled requests; DLQ depth (exists); claim-conflict rate; "no board update in 30 minutes" on nights flagged active; Amplify/API ping failing. Route to SNS -> Lambda -> Telegram, and email.
- **Budget:** $20 budget exists when `budgetEmail` is set; add an anomaly alert at a lower threshold for a student account.
- **Logs:** CloudWatch retention is 2 weeks (CDK); keep it, and ensure logs hold no phone numbers or free text.

### 7.4 Load test on AWS

Local proof is in `docs/LOADTEST.md` (correctness, not AWS throughput). Run once on a separate stage before expanding beyond a pilot:

```
# stage stack, never with DEV_AUTH
cd infra && npx cdk deploy -c stage=load
npx tsx scripts/loadtest/run.ts --scenarios burst,storm --duration 60
npx tsx scripts/loadtest/check-invariants.ts <table> initial.json
```

Pass conditions are in research/09 section 4: zero oversell, zero duplicate claims, p95 under the threshold set there. Not needed for 30 users; needed before 500.

### 7.5 Penetration-test checklist (self-run, one afternoon)

- Auth: unauthenticated call to every route returns 401/403; token for group A cannot reach group B routes; `custom:shelterId` cannot be set by the user.
- IDOR: a caretaker cannot read or change another shelter; a volunteer cannot read another's claims.
- Token cards: brute force `/start` is throttled; revoked token fails; guessed code fails.
- Input: quantities negative, huge, non-integer; very long strings; HTML in text fields.
- Idempotency: replay a claim and a confirm; counts do not double.
- Telegram: webhook rejects a request without the secret header; chat from an unlinked user gets nothing useful.
- Secrets: nothing in the web bundle or repo; `DEV_AUTH` impossible inside Lambda.
- Run `npm audit` and check for headers; review IAM for wildcard permissions.

### 7.6 Dependencies and cost guardrails

- `npm audit`, `npm outdated`; pin and update before each season; rerun the full test suite (996 passed, 1 skipped on 19 Dec 2026; 56 end-to-end checks passed) and CI.
- Budget alarm, alert on Bedrock invocations per day, API throttles on (stage 300/600), claim route 100/300 (Wave 1A).
- Free-tier caveat: research/03 says new accounts get up to USD 200 credits over 6 months; confirm what ends when the plan or credits end [unverified for this account].

---

## 8. Pilot plan

### Week 0-1: setup (no real night)

- Day 1-2: NGO lead conversation (research/06 questions); pick one district and 1-3 shelters; name the coordinator and the on-call owner.
- Day 2-3: letter to DUSIB Director (Night Shelter); ask the SMA for caretaker cooperation.
- Day 3-5: deploy basics (7.1), accounts, notice, Hindi proof, print 50 cards and 5 posters.
- Day 5-7: **table-top dry run** (60 minutes, fake data, real phones), one checklist of what failed.

### Week 2-4: single-NGO pilot, one district

- 3 "shadow" nights: the NGO runs as usual on WhatsApp; the app mirrors and we compare. No dependence.
- Then 4-6 real nights, starting with milder ones, ending with at least one cold-wave night if the weather gives one.
- Daily 10-minute debrief with the coordinator; one change a week; freeze changes on cold-wave nights.

### Success metrics (from research/10, using its IDs)

| Metric | Target for the pilot (our proposal) |
|---|---|
| M3 time to first claim (median) | under 30 minutes |
| M5 need to delivery (median, plus the count never met) | under 3 hours; report unmet separately |
| M6 requests met within 24 h | at least 70% of matured needs |
| M9 duplicate-drop rate; M10 prevented | falling across nights; zero oversell, zero duplicate claims (M13/M14 checks) |
| M12 expired holds | under 25% of claims |
| M15 delivered vs confirmed | at least 80% confirmed by the caretaker |
| M27 data freshness | at least 70% of open needs updated in the last 6 hours |
| M28 official vs caretaker gap | reported, not judged |
| Coordinator minutes saved per night (asked, not measured) | a stated number from the coordinator |

### Go / no-go for expanding

**Go** if: no privacy or safety incident; no oversell; caretakers use it on at least 70% of pilot nights without prompting; the coordinator says it saved time; DUSIB or the SMA has not objected; the author can show the on-call rota held. **No-go** if any of: a cluster location reached an outside party; a volunteer was hurt on a run the app arranged; a caretaker was disciplined over the app's numbers; the NGO would go back to WhatsApp tomorrow.

### How we measure harm

- A short anonymous question to caretakers and volunteers after each week: "Did the app make anything harder or less safe? Did anyone get less help because of it?" (free text).
- Incident log with five fields: night, type (data, safety, wrong redirect, no-show), what happened, what we changed, who was told. No names.
- Count of times the app sent a volunteer to a shelter that was **already full or closed** (a harm to the volunteer and the shelter).
- Count of people reported "turned away, ID" and whether the coordinator escalated.
- Weekly check that exports contain no cluster cells and no small counts.
- A trusted outside reader (the NGO's board member or a CHD-type organisation) reviews the incident log at the end of week 4.

---

## 9. Risk register (top 15)

L = likelihood, I = impact (Low/Med/High). These ratings are my judgement.

| # | Risk | L | I | Mitigation |
|---|---|---|---|---|
| 1 | Cluster data used for eviction or enforcement | M | H | Counts only, blurred cells, no export, no police sharing policy, no public map |
| 2 | Caretaker's phone is dead or has no signal at 11 PM | H | M | Offline queue; paper fallback; coordinator can enter on their behalf; WhatsApp stays |
| 3 | Wrong counts (typo 300 vs 30) | M | M | Confirm card before send; coordinator sanity flag above capacity |
| 4 | Single maintainer unavailable | H | H | Rota; app never the only channel; written runbooks; second maintainer |
| 5 | Hackathon AWS account limits or plan ends | M | H | Move to a standard account; weekly export; PITR |
| 6 | Password reset needed during a night | H | M | Runbook; ask for passkeys later; second trusted admin |
| 7 | DUSIB or SMA objects or ignores | M | M | Letter and SOP framing: we supply goods, the slip is their record; operate without them in the shelter |
| 8 | Volunteer harmed on a run | L | H | Pairs; hours; check-ins; 112; women-pairing |
| 9 | Stale or wrong map data (shelter closed, wrong coordinates) | M | M | Restrict to verified pilot shelters; "report wrong place" link; confirmed-on dates |
| 10 | Volunteers pile on one visible spot | M | M | Duplicate-drop warnings; 200 m check; coverage log |
| 11 | Privacy breach (volunteer phone numbers) | L | M-H | Minimal data; admin accounts; incident plan; 72-hour clock |
| 12 | Hindi/English error on a card or alert | M | M | Native review; a linter (research/14); print small runs |
| 13 | A phone channel (IVR/SMS) creates a list of callers | M | M | Hash numbers, 72-hour delete, no call list, vendor contract says no retention |
| 14 | Cold level understated (Open-Meteo warm) | M | M | Manual override; IMD/NDMA alerts; do not rely on one source |
| 15 | Over-trust: people rely on the app instead of 112 | L | H | Every screen says "app does not call for you"; training card; emergencies on the first screen |

---

## 10. 30-60-90 day roadmap and budget

### Roadmap

**Days 1-30 (to 18 Jan 2027, mid-winter):**
1. NGO pilot, one district, shadow then live (section 8).
2. DUSIB and SMA letters; request a data-sharing letter for occupancy.
3. Notice, consent, retention, incident plan live.
4. Standard account decision; Lambda quota; SES request.
5. If the NGO already has one: reuse its WhatsApp Business or IVR; otherwise defer.

**Days 31-60 (to 17 Feb 2027):**
1. Move to the standard account in Mumbai; restore and verify.
2. Add the missed-call line **only** with a partner or a funded NGO; DLT only if SMS is needed.
3. Expand to 5-10 shelters or a second NGO; AWS load test first.
4. First funder-style night report; NGO checks 12A/80G, Darpan, CSR-1 eligibility (3-year track record needed for independent NGOs).

**Days 61-90 (to 19 Mar 2027, after the plan ends 15 Mar):**
1. End-of-season review: metrics, incidents, harm log, external reader.
2. Decide: hand the app to a stronger organisation, keep it small, or stop.
3. Delete or aggregate what the retention table says; publish counts-only open data (suppress under 5).
4. Prepare for DPDP date (about 13 May 2027) with counsel.

### Budget (estimates, INR at 90 per USD; staff time is in kind and not costed)

| Line | Days 1-30 | Days 31-60 | Days 61-90 | Basis |
|---|---|---|---|---|
| AWS hosting at pilot scale | 450-1,350 | 450-1,800 | 450-1,800 | USD 5-15 a month [estimate]; research/03 gives USD 18-31 at 50 shelters/500 volunteers/20,000 messages, priced for Mumbai |
| Domain and sender email | 0-1,200 | 0 | 0 | [estimate] |
| Printing: 100-200 token cards, 10 posters, 9 training cards x 30 | 3,000-6,000 | 2,000-4,000 | 0 | [estimate] |
| Telegram | 0 | 0 | 0 | Free ([FAQ](https://core.telegram.org/bots/faq)) |
| IVR or missed-call line | 0 | 0-45,000 | 0-4,000 | MyOperator Office Basic INR 3,750/month billed annually ([source](https://myoperator.com/india-pricing)); Exotel quote-based; or NGO's existing line at 0 |
| DLT + SMS | 0 | 0-8,000 | 0-2,000 | Entity about 5,900 (conflicting), SMS 0.10-0.25 each |
| WhatsApp BSP | 0 | 0-6,000 | 0-6,000 | INR 999-9,999/month illustrative + Meta rates |
| Legal/CA read of notice and CSR-1 check | 0-8,000 | 0-7,000 | 0 | [estimate]; ask the NGO's CA to do it in kind |
| Contingency (20%) | about 700-3,000 | about 1,000-14,000 | about 100-3,000 | |
| **Total (low-high)** | **about 4,000-20,000** | **about 4,000-85,000** | **about 1,000-17,000** | The high end is mostly the IVR annual plan; skip it unless a funder or partner pays |

A grant ask later: a CSR-funded season licence of INR 2,500-5,000 a month for AWS (research/03 B4) is small next to the rest; the real cost is people.

---

## 11. Honest limits

**What this app does not replace.** Rescue vans and the DUSIB control room (14461) for a person lying in the open. Shelters and their caretakers. 112, 102, 1091, 181, 1098. A doctor. A social worker. It does not find a bed for anyone. It does not verify that a delivery reached a person, only that a caretaker said so. It is built for Delhi's winter blanket supply chain, not for homelessness.

**What would make it harmful if misused.**
- Turning cluster counts into a map that police, municipal staff or "beautification" teams can use.
- Publishing distribution times and places, which draws crowds and moves people from safe spots.
- Ranking caretakers or volunteers by numbers, which pushes people to rush, inflate or stop reporting.
- Treating the app as proof that an area is "covered" and not sending a rescue van.
- Collecting a phone number or photo "just in case".
- Running a night run because the app said so when the volunteer feels unsafe.
- Telling someone it is safe to wait for a blanket instead of calling 112.

Evidence so far: nobody has used it outside the demo. The numbers on need, cost and phone access come from earlier research with sources; this plan adds process, not proof.

---

## Ten things to do this week

1. **Talk to the NGO lead for 45 minutes.** Use the research/06 questions. Confirm: pilot district and 1-3 shelters, who their SMA is, who is the coordinator, and whether they already have a WhatsApp Business number, an IVR line and their 12A/80G papers. Get a yes in writing (email is enough).
2. **Finish the three deploy gaps:** Telegram token and webhook; first coordinator account; `budgetEmail` set and redeployed. (Section 7.1.) About half a day.
3. **Make alerts reach your phone:** deploy the written SNS-to-Telegram forwarder; add an external uptime ping. Test by breaking something on purpose. (Separately, volunteers' in-app alerts do not reach a closed app: tell them to keep the app open or in the background on a night run.)
4. **Write and test the password-reset runbook** with the NGO coordinator on a spare account.
5. **Email DUSIB Director (Night Shelter)** at dirnds.dusib@gmail.com and dusibnightshelter@gmail.com and phone 011-23378789: who you are, counts only, how you will use the donation slip, and ask the questions in the final section. Then phone 14461 once, in daytime, to see whether it works.
6. **Draft the bilingual notice and retention table** (5.2-5.3); give it to the NGO's CA or a lawyer friend; name the grievance contact.
7. **Get a native Hindi reader** to proof every card, poster and training card; print 50 cards and 5 posters only after.
8. **Run the 60-minute table-top** with the coordinator, 2 volunteers and 1 caretaker on their own phones; note every stumble; fix the top three.
9. **Check the NGO's credentials:** 12A and 80G status, Darpan ID, who signs for them. Do not copy PAN or certificates into the repo.
10. **Fix the data you will rely on:** walk or phone-verify the pilot shelters' locations and bed counts; mark the 14461 and WhatsApp numbers as confirmed or not on the cards; keep `docs/DEPLOYED.md` out of git before the repo goes public.

---

## Questions we cannot answer without a partner

1. Will DUSIB or the shelter's SMA let a caretaker use our app, and who signs off?
2. Is there a written route for an NGO to be listed with DUSIB (MoU, empanelment, JAAC seat)? None was found publicly.
3. Does a night distribution run need police permission or intimation, and to whom?
4. Do 14461 and the control-room WhatsApp number work now, and do they accept reports from an NGO's volunteers?
5. Can the NGO (a trust, society or Section 8 company) register as a DLT principal entity and pass Meta business verification, and with which documents?
6. How does a non-profit become eligible for WhatsApp's free service messages after the monthly tier?
7. Does the NGO already pay for an IVR or a WhatsApp number we could reuse?
8. What does the NGO already do for women volunteers on night runs, and which rules have worked?
9. How many caretakers use smartphones, and do they have data on their own phones at night?
10. Will DUSIB share occupancy as a feed or file, and under what terms? (Today we read a public page.)
11. Does the NGO's CA agree it is a "data fiduciary" for its volunteers, and who is the grievance officer?
12. Who, besides the author, can hold the admin keys if the author is unavailable?

---

## Five lines for README and SUBMISSION (paste, do not edit those files from here)

1. **Launch status:** one friendly NGO plus one to three shelters could run Blanket Run tomorrow as a shadow tool beside WhatsApp; it has not been used outside the demo.
2. **Not live:** Indian phone number, missed-call IVR, SMS, WhatsApp, USSD, Hindi voice-in, and push alerts to a closed app; the first five need the NGO's registration papers and 2-4 weeks (see docs/REAL-WORLD-LAUNCH.md).
3. **Data:** counts only, no names, faces or ID; nothing is shared with enforcement; the app runs in Sydney (not Mumbai) and caretaker text goes to Bedrock in us-east-1, so we do not claim India-only data.
4. **Plan:** a 4-week single-NGO pilot with metrics, a harm log, go/no-go criteria, a 30-60-90 roadmap and an INR budget (docs/REAL-WORLD-LAUNCH.md; sources in docs/research/15-launch-research.md).
5. **It does not replace** rescue vans, shelters or 112; it moves blankets to the shelter that is out tonight.
