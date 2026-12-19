# 02 - Access channels: how the poorest people reach Blanket Run (and get reached)

Research date: 18 Dec 2026. Every fact has a source URL. Where something was not verified, it says so.

---

## 1. Recommended channel stack (48-hour hackathon)

**Design rule: a homeless person never has to own anything.** Not a smartphone, not data, not literacy. Every request can come in through a person (shelter caretaker, volunteer, rescue team) or a free voice call. The app is built for the *intermediaries*. Voice and paper are built for the person.

| Layer | Who uses it | What we build | Live in 48h? |
|---|---|---|---|
| **A. Caretaker / volunteer PWA** (main product) | Shelter caretakers, volunteers, collection-point staff, rescue teams | Installable, offline-first web app (Hindi + English, icon-first, big buttons). Logs needs ("Shelter X needs 40 blankets"), confirms deliveries, files a request *on behalf of* a person who has no phone. Queues offline, syncs when there is signal. Hosted on AWS Amplify. | **Yes** |
| **B. Proxy requests + printed token card** | Homeless people with no phone | A printed card or poster with a short code (e.g. `BR-4K7`) and a picture guide. Any caretaker, volunteer or passer-by enters the code in the PWA, or reads it out on a call. The code links to a need (person, place, item), not to an identity. | **Yes** (print from the PWA) |
| **C. QR posters at shelters and collection points** | Donors, passers-by with smartphones, caretakers | QR opens the PWA page for that exact shelter (needs, stock, "report someone sleeping outside"). | **Yes** |
| **D. Telegram bot** | Volunteers, donors, NGO coordinators with smartphones | Free, instant bot: alerts ("Shelter X short 25 blankets"), "I can deliver" replies, simple keyword commands. | **Yes** |
| **E. Voice IVR + missed-call callback** (the feature-phone channel) | Homeless people with a basic phone, or anyone borrowing one; low-literacy users | Design: give a missed call to a number, the system calls you back free, a Hindi voice menu asks "press 1 for blanket, 2 for shelter, 3 for someone in danger". Build: a working Amazon Connect contact flow on a *non-Indian* number (claimable at once) or the browser test-call in Connect, plus a recorded demo. | **Partly**: the flow works live; a real Indian number does **not** |
| **F. Hand-off to existing helplines** | Everyone | Every screen and every IVR branch shows and routes to DUSIB's winter control room (011-23378789 / 011-23370560) and 112 for emergencies. The app can format a ready-to-forward report (location, time, count) for DUSIB. | **Yes** (as links / call buttons and a report format) |
| **G. SMS alerts** | Caretakers on feature phones | Design and simulation only. Real SMS to Indian numbers in production needs TRAI DLT registration by a registered organisation. In the AWS sandbox we can send to up to 10 verified numbers for the demo. | **Simulation** (sandbox demo to own phones) |
| **H. WhatsApp** | Donors, NGOs | Roadmap. Cloud API can run unverified (250 unique users per 24h) but templates need approval and it adds cost. | **No** (stretch) |
| **I. USSD, toll-free 1800 number, community radio** | Mass reach | Roadmap only. Each needs a telecom operator deal, company KYC or a broadcast licence. | **No** |

**The one-line pitch for judges:** "A homeless person can get a blanket with zero technology: a caretaker or volunteer files it for them, or they give one missed call from any borrowed phone. Everything else is for the helpers."

---

## 2. Feasibility table

| Channel | Who it serves | Cost in India | Live in 48h? | Why |
|---|---|---|---|---|
| PWA (offline-first, installable) | Caretakers, volunteers, donors, NGOs on cheap Android and laptops | Hosting: near zero on AWS free tier; user cost: small data use | **Yes** | No app store, no review. Service workers + IndexedDB give offline. Background Sync works on Chrome/Android and Samsung Internet but not Safari/iOS ([caniuse data](https://raw.githubusercontent.com/Fyrd/caniuse/main/features-json/background-sync.json), [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Background_Synchronization_API)); need a "sync when app opens" fallback |
| Proxy entry by caretaker/volunteer | People with no phone (the most important group) | Free | **Yes** | It is a feature of the PWA ("file for someone else") |
| Printed token card / poster with short code | People with no phone, low literacy | Printing cost only (a few rupees a sheet) | **Yes** | Generated as a printable PDF by the PWA |
| QR posters | Smartphone owners passing shelters | Printing only | **Yes** | QR = URL to a shelter page |
| Telegram bot | Volunteers, donors, coordinators | Free; about 30 messages/sec broadcast free, 20/min per group ([Telegram Bot FAQ](https://core.telegram.org/bots/faq)) | **Yes** | Create a bot with BotFather in minutes, webhook to API Gateway/Lambda |
| Amazon Connect IVR with Indian number | Feature-phone users | India DID and toll-free listed as "Partner BETA", inbound only, no national or international outbound, no porting ([Amazon Connect Telecoms Coverage Guide](https://d1v2gagwb6hfe1.cloudfront.net/Amazon_Connect_Telecoms_Coverage.pdf)) | **No** | BETA means "request early access, production traffic not recommended" (same guide). Numbers that go through a telephony partner are handled through the AWS account team ([AWS phone number requirements](https://docs.aws.amazon.com/connect/latest/adminguide/phone-number-requirements.html), see the Vietnam example of this pattern). A student cannot get this in 2 days |
| Amazon Connect IVR on a non-Indian number (demo) | Judges / demo | Per-day number fee + per-minute ([Connect pricing appendix](https://aws.amazon.com/products/connect/customer/pricing/appendix/)) | **Yes** (as a demo) | Same contact flow; callers from India would pay international rates, so it is a prototype, not a service |
| Missed-call callback IVR (Indian cloud telephony e.g. Exotel / Knowlarity) | Feature-phone users | Paid plans; e.g. Exotel listed at ₹9,999 per licence for its entry plan by a third party ([F6S listing](https://www.f6s.com/software/exotel-exotel)). Not verified on Exotel's own site | **Unlikely** | Needs business KYC and an Indian entity; possible later with an NGO partner |
| SMS via AWS End User Messaging (local Indian routes) | Caretakers on feature phones | Local routes cheap; international (ILDO) routes "significantly higher" ([AWS India routes](https://docs.aws.amazon.com/sms-voice/latest/userguide/registrations-sms-senderid-india-routes.html)) | **No** (sandbox demo only) | DLT needs organisation PAN, TAN, GSTIN, CIN and an authorisation letter ([AWS India sender ID](https://docs.aws.amazon.com/sms-voice/latest/userguide/registrations-sms-senderid-india.html)); local routes only from ap-south-1/ap-south-2 |
| SMS in AWS sandbox | Demo to the team's own phones | Spending cap $1/month, max 10 verified numbers ([AWS SMS sandbox](https://docs.aws.amazon.com/sms-voice/latest/userguide/sandbox.html)) | **Yes** (demo) | Goes over international short codes, not a branded sender ID |
| WhatsApp Business (Cloud API) | Donors, NGOs | Utility/service ₹0.115, marketing ₹0.8631 per delivered message (Meta INR card from 1 Oct 2026, as reported by [Spur](https://www.spurnow.com/en/blogs/whatsapp-business-api-pricing-explained)); 1,000 free service messages per number per month | **Stretch** | Works unverified at 250 unique users/24h ([Blueticks](https://blueticks.co/blog/whatsapp-api-without-meta-verification)); display name review reported at 5-7 business days ([Reddit thread](https://www.reddit.com/r/WhatsappBusinessAPI/comments/1wwg1nb/whatsapp_business_verified_but_stuck_at_250/)) |
| USSD | Feature-phone users | Operator agreement needed | **No** | Requires a telecom operator / aggregator deal; no self-serve path found in this research |
| Toll-free 1800 number | Everyone | Business subscription | **No** | Needs company KYC with an Indian provider |
| Community radio | Mass awareness | Licence from Ministry of Information and Broadcasting | **No** | Licence process takes far longer than 48h; better to partner with an existing station later (not researched in depth) |
| DUSIB control room / 112 hand-off | Everyone | Free | **Yes** | Existing 24x7 control room takes reports from "General public, Police, SMAs / NGOs" and forwards to rescue teams ([DUSIB circular, 14 Nov 2025](https://delhishelterboard.in/main/wp-content/uploads/2025/11/D-469-26-11-2025.pdf)) |

---

## 3. Who we are designing for: phone and internet access

### 3.1 Phones among Delhi's urban poor
- **Delhi slums study (904 adults, 38 slum sites):** 66.5% owned a mobile phone; only 24.3% had internet on the phone; only 49.3% knew how to send a text message. Among phone owners, only 30.7% had internet. Women were about half as likely to own a phone (OR 0.53). Source: [Joshi et al., JMIR 2020, "Gender and the Digital Divide Across Urban Slums of New Delhi"](https://pmc.ncbi.nlm.nih.gov/articles/PMC7338923/).
  - **Implication:** even among slum residents (who are better off than street homeless people), half cannot use SMS and three quarters have no data. Voice and human proxies are not optional.
- **India overall:** around 47% of Indians are still offline, and women are 33% less likely than men to use mobile internet (GSMA, reported by [PTI](https://www.ptinews.com/story/business/nearly-47-pc-indians-still-offline-women-33-pc-less-likely-than-men-to-use-internet-gsma/2992334)).
- **Feature phones:** Reliance Jio described "250 million feature phone users" when launching Jio Bharat ([Jio press release](https://docs.publicnow.com/viewDoc.aspx?filename=33744%5CEXT%5C6FB534E7A7ADFF87FDB9754EDBDA3785CED9405E_5323A57D95753A3464E1E9C7598596F10DB8E14A.PDF); also [World Economic Forum](https://www.weforum.org/stories/geographies-in-depth/mobile-phone-digital-divide-inclusion)). Feature phones cannot run a PWA, Telegram or WhatsApp; they can do voice calls, missed calls and usually SMS.
- **Cost of staying connected:** the cheapest Jio plan cited is ₹189 for 28 days with 2GB ([MobileTelco](https://mobiletelco.in/telecom/minimum-recharge-plan-airtel-bsnl-jio-vi/)). For a daily-wage or homeless person that is a real cost, so the system must never require the user to spend talk time or data. A missed call costs the caller nothing.

### 3.2 Homeless people in Delhi specifically
- No peer-reviewed study of *homeless* people's phone use in Delhi was found in a literature search (PubMed/arXiv via Firecrawl research search). Studies exist for the US and Hungary, not Delhi. **This is a gap the team can state honestly** and propose to fill with a quick survey of caretakers.
- Homelessness count context: Census 2011 counted 1.77 million homeless people in India ([Banerjee & Bhattacharya 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC8191169/)).
- **ID problem:** many homeless people are turned away from shelters for lacking ID, and have complained to DUSIB's control room ([Times of India](https://timesofindia.indiatimes.com/city/delhi/without-ids-many-homeless-find-shelters-out-of-bounds/articleshow/116661951.cms)). **Implication:** Blanket Run must never require Aadhaar, a phone number, or a name to receive help. The token code is anonymous.
- **Reasonable assumption (not measured):** street homeless people own phones less than slum residents, phones get lost, stolen or run out of charge, and SIMs lapse. Design for "no phone" as the default case.

### 3.3 What the city already has (do not duplicate, plug in)
- **DUSIB Control Room**, Room 35, Punarwas Bhawan, I.P. Estate. 24x7. Landline **011-23378789 and 011-23370560**, email dusibnightshelter@gmail.com. It takes reports of homeless people sleeping in the open and forwards them to the shelter management agency, rescue teams and the local police station; the nearby shelter caretaker is told to receive the person. Source: [DUSIB circular dated 14.11.2025](https://delhishelterboard.in/main/wp-content/uploads/2025/11/D-469-26-11-2025.pdf).
- **Helpline 14461** and the **"Rain Basera" Android app** to send the location of a person sleeping outside ([DUSIB on X](https://x.com/dusibdelhi/status/1603020606894530562); [Dainik Jagran](https://www.jagran.com/delhi/new-delhi-city-ncr-if-someone-is-sleeping-on-the-road-near-you-then-give-information-on-the-night-shelter-app-the-shelter-improvement-board-will-take-steps-22235151.html)). Whether 14461 is still active this winter was not confirmed.
- **Winter action plan 2026-27:** 15 rescue teams operate daily 10 pm to 4 am, plan in force until 15 March 2027, 400 extra tents ([ThePrint](https://theprint.in/india/delhi-govt-to-install-400-additional-tents-to-shelter-more-of-the-capitals-homeless-during-winter/3100333/)).
- **Implication:** Blanket Run is about *goods logistics* (blankets, jackets). Rescue of a person in danger goes to DUSIB / 112. The app should make that hand-off one tap, and should produce a structured report that DUSIB's complaint system can take.

---

## 4. Channel details

### 4.1 Missed-call and IVR voice lines (the feature-phone channel)
**How Mobile Vaani works:** "Users can simply place a missed-call to the MV phone number, and the IVR server disconnects the call and calls them back. The platform therefore remains free-of-cost for the users." Navigation is by keypad presses, and users can record voice messages ([Mobile Vaani impact-pathways paper, arXiv 2104.07901](https://arxiv.org/abs/2104.07901)). Gram Vaani reports 5M+ people reached, 110+ districts and 100K+ monthly unique users ([gramvaani.org](https://gramvaani.org/)). It has been used through self-help-group mobilisers with marginalised women in Bihar ([BMJ Open evaluation](https://pmc.ncbi.nlm.nih.gov/articles/PMC9558784/)).

**Why it fits Blanket Run:**
- Costs the caller nothing (missed call, then callback).
- Works on any phone, including a borrowed one.
- Voice + keypad works without literacy. Recorded voice notes capture location in the person's own words ("Kashmere Gate, under the flyover").

**Cost and requirements:**
- The operator of the line pays for the callback minutes and the number.
- Indian cloud telephony (Exotel, Knowlarity etc.) offers missed-call numbers and IVR but needs business onboarding; one third-party listing shows Exotel's entry plan at ₹9,999 per licence ([F6S](https://www.f6s.com/software/exotel-exotel)) (not confirmed on Exotel's own site).
- Gram Vaani itself offers community outreach as a service ([gramvaani.org](https://gramvaani.org/)). **Partnering with Gram Vaani or an NGO that already has a line is the realistic way to get a real Indian number after the hackathon.**

### 4.2 Amazon Connect in India
- India **DID** and **toll-free** numbers: available, status **"Partner BETA"**, inbound only (no national outbound, no international outbound), no porting, no multi-carrier, no custom caller ID, "All commercial regions" ([Amazon Connect Telecoms Coverage Guide, updated 24 Nov 2026](https://d1v2gagwb6hfe1.cloudfront.net/Amazon_Connect_Telecoms_Coverage.pdf)).
- Same guide defines BETA as countries where "customers can request early access (Production Traffic is not recommended)".
- No India section appears on the self-service [phone number requirements page](https://docs.aws.amazon.com/connect/latest/adminguide/phone-number-requirements.html); countries handled through a telephony partner tell you to "contact your AWS account team to begin the onboarding process" (that page's Vietnam entry).
- Community report: an India-based team could only get a US toll-free number on Connect ([r/amazonconnect](https://www.reddit.com/r/amazonconnect/comments/1b1vzb7/need_help_regarding_tollfree_number/)).
- **Missed-call callback is also blocked:** the callback needs outbound calling to Indian mobiles, which the coverage guide shows as not available for India numbers.

**Verdict:** an Indian number on Amazon Connect is **not realistic in 2 days**. What *is* realistic:
1. Build the full contact flow (Hindi prompts, keypad menu, record a voice note, Lambda writes the request to DynamoDB) in ap-south-1.
2. Test it with Connect's browser softphone / test chat, or claim a US DID for the live demo.
3. Say clearly on the slide: "Production: Indian number via AWS partner onboarding or an Indian telephony partner (Exotel / Gram Vaani)."

Note: Hindi voice prompts can be pre-recorded audio files, which avoids depending on text-to-speech. (Whether Amazon Polly / Lex support the exact Hindi features needed was not verified here.)

### 4.3 SMS in India (TRAI DLT)
- All commercial SMS to Indian numbers on local routes needs DLT registration: **entity (company KYC) -> header / sender ID -> content templates**, and each message must match a registered template ([TRAI advice to senders](http://trai.gov.in/advice-to-senders); [SMSGatewayHub guide](https://www.smsgatewayhub.com/dlt-registration)).
- Timelines claimed by vendors: header approval 1-2 working days, templates 24-48 hours ([SMSGatewayHub](https://www.smsgatewayhub.com/dlt-registration); [Sabnode](https://sabnode.com/blog/dlt-registration-guide)); another guide says alphanumeric sender IDs take 2-4 weeks end to end ([Sent.dm](https://www.sent.dm/resources/sms-compliance/in-sms-guidance)). Promotional headers can only send 10 am-9 pm to non-DND numbers ([SMSGatewayHub](https://www.smsgatewayhub.com/dlt-registration)), so night-time relief alerts would have to be registered as transactional/service messages.
- **AWS End User Messaging SMS in India:**
  - DLT registration needs the organisation's **PAN, TAN, GSTIN, CIN** and a letter of authorisation ([AWS docs](https://docs.aws.amazon.com/sms-voice/latest/userguide/registrations-sms-senderid-india.html)). A student team has none of these.
  - Local routes with a sender ID only from **ap-south-1 (Mumbai)** or **ap-south-2 (Hyderabad)**. Without DLT, AWS sends via international (ILDO) routes from a random shared short code, at a "significantly higher" price ([AWS routes doc](https://docs.aws.amazon.com/sms-voice/latest/userguide/registrations-sms-senderid-india-routes.html)).
  - India transactional sender IDs are 3-6 letters; promotional must be 6 ([AWS sender ID doc](https://docs.aws.amazon.com/sms-voice/latest/userguide/registrations-sms-senderid-india-support.html)).
  - New accounts are in a **sandbox**: $1/month spend cap, only up to **10 verified destination numbers** ([AWS sandbox doc](https://docs.aws.amazon.com/sms-voice/latest/userguide/sandbox.html)).
- **Literacy caveat:** in Delhi slums only 49.3% knew how to send a text ([JMIR 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7338923/)). SMS is for caretakers and volunteers, not the main channel for homeless people.
- Government departments can apply for a TRAI fee exemption via mGov's Mobile Seva ([mGov DLT guide](https://mgov.gov.in/Resources/SMS_DLT_reg.pdf)), relevant if DUSIB ever adopts the system.

**Verdict:** **Simulate** SMS in the demo (sandbox to the team's own verified phones, or an on-screen "SMS log"). Production SMS needs an NGO or government partner who owns the DLT registration.

### 4.4 WhatsApp Business API vs Telegram
| | WhatsApp Cloud API | Telegram Bot API |
|---|---|---|
| Cost | Per delivered message since 1 July 2025. India: utility/auth/service ₹0.115, marketing ₹0.8631 (card effective 1 Oct 2026); 1,000 free service messages per number per month ([Spur](https://www.spurnow.com/en/blogs/whatsapp-business-api-pricing-explained); [Drivix](https://www.drivix.io/guides/whatsapp-business-api-pricing-october-2026)) | Free. ~30 msg/sec broadcast free, 20 msg/min in a group; paid broadcasts above that ([Telegram FAQ](https://core.telegram.org/bots/faq)) |
| Setup | Meta Business account, phone number, message templates need approval. Runs unverified with a cap of 250 unique users/24h ([Blueticks](https://blueticks.co/blog/whatsapp-api-without-meta-verification)). Display name review reported 5-7 business days ([Reddit](https://www.reddit.com/r/WhatsappBusinessAPI/comments/1wwg1nb/whatsapp_business_verified_but_stuck_at_250/)) | BotFather token in minutes, webhook to Lambda |
| Reach in India | Much higher than Telegram for ordinary users | Lower, but fine for a volunteer group |
| Hackathon | Stretch goal | **Build it** |

### 4.5 USSD
- USSD needs a short code from a telecom operator or aggregator; no self-serve path for a small team was found in this research. USSD menus also time out and are text, so they still need literacy. **Not feasible in 48h; low priority even later** given voice IVR covers the same phones and does not need reading.

### 4.6 Community radio
- Broadcast needs a government licence; the team should not try this. Later, partner with an existing community or AIR station for winter announcements ("give a missed call to ...") (not researched in depth).

### 4.7 Posters with QR codes, printed token cards, short codes
- Zero cost beyond printing, work for everyone including the no-phone group (through whoever has a phone).
- **Token card idea:** a wallet-sized card with a 5-6 character code, a picture of a blanket/jacket/shelter, and the missed-call number. The card is given out by caretakers and rescue teams. Any helper can type the code in the PWA. No name or ID needed (see the ID problem in 3.2).
- Poster at each shelter / collection point: QR to that location's page, the missed-call number, DUSIB control room numbers, in Hindi with pictures.

### 4.8 Proxies: caretakers, volunteers, rescue teams
- DUSIB's system already uses this pattern: reports come from "General public, Police, SMAs / NGOs" and the caretaker of the nearby shelter is told to receive the person ([DUSIB circular](https://delhishelterboard.in/main/wp-content/uploads/2025/11/D-469-26-11-2025.pdf)). Gram Vaani's Bihar programme also worked through community mobilisers ([BMJ Open](https://pmc.ncbi.nlm.nih.gov/articles/PMC9558784/)).
- **The PWA's most important button is "Request for someone else".**

---

## 5. Offline-first apps: is a PWA enough?

- **Yes, for a 2-day build.** One codebase covers Android phones, laptops and desktops; install from the browser, no Play Store review.
- **Offline:** service worker caches the app shell; requests are saved in IndexedDB and sent when the connection returns.
- **Background Sync** (send queued data even after the tab is closed): supported in Chrome desktop, Chrome Android and Samsung Internet; **not** in Safari/iOS; Firefox unknown/not supported; about 79% global usage coverage ([caniuse dataset](https://raw.githubusercontent.com/Fyrd/caniuse/main/features-json/background-sync.json)). MDN marks it "Limited availability" ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Background_Synchronization_API)). **Must add a fallback:** retry the queue every time the app opens or gets the `online` event.
- **Keep it light:** low-end Android phones and costly data mean a small bundle, no heavy maps by default (text list of nearest shelters first, map on demand), compressed images, SVG icons.
- **Native Android app:** only worth it later for features a PWA cannot do well (e.g. reading SMS, reliable background jobs on all devices). Not for the hackathon.
- **Feature phones cannot run a PWA**, which is why voice IVR and proxies exist in the stack.

---

## 6. What to say honestly to judges

1. **Live:** PWA (offline, Hindi/English, proxy requests, printable token cards, QR posters), Telegram bot, IVR contact flow in Amazon Connect (demo number or browser test), DUSIB/112 hand-off buttons, SMS to the team's own verified phones in the sandbox.
2. **Designed, not live:** real Indian missed-call / toll-free number, branded SMS, WhatsApp, USSD, radio.
3. **Why not live:** Amazon Connect India numbers are Partner BETA, inbound-only and go through AWS account onboarding; TRAI DLT needs company PAN/TAN/GSTIN/CIN; WhatsApp needs template and name review.
4. **Path to production:** partner with an NGO / shelter management agency or DUSIB that owns the DLT registration and a telephony number (Gram Vaani, Exotel, or Amazon Connect via the AWS account team).

---

## 7. Open questions to check before the demo
- Is DUSIB helpline 14461 still active in winter 2026-27? (Only the two landlines are confirmed by the Nov 2025 circular.)
- How many shelter caretakers have an Android smartphone vs a feature phone? (No data found; ask 3-5 caretakers or an SMA.)
- Exact Amazon Connect per-minute price for a demo number and the region chosen (see [pricing appendix](https://aws.amazon.com/products/connect/customer/pricing/appendix/)).
- Hindi support in Amazon Polly / Lex for the IVR (not verified here; pre-recorded audio avoids the question).
