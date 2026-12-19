# Blanket Run: Language, Money and City Research

Research date: 18 December 2026. Sources are linked inline. AWS prices come from the public AWS Price List API for Asia Pacific (Mumbai, `ap-south-1`), pulled today (for example `https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/ap-south-1/index.json`). Items marked **[estimate]** or **[verify]** are my own reasoning, or facts I could not confirm from a primary source in the time available.

---

## What this means for the product (10 bullets)

1. **Use Hindi voice first and build Hinglish into the prompts.** About 81% of Delhi speaks Hindi, then Punjabi (7.1%), Urdu (6.3%) and Bengali (1.5%) ([NCLM 50th report, cited on Wikipedia](https://en.wikipedia.org/wiki/Delhi#Languages)). Nearly half of urban homeless people cannot read: an IGSSS survey found 47% illiterate ([MediaVigil summary of IGSSS](https://mediavigil.com/news/ground-report/igsss-release-report-on-home-less-people-in-india/)). The main interface should be short Hindi voice prompts plus icons and numbers. Text should only back them up.
2. **AWS covers Hindi, Bengali and Punjabi well, but not Bhojpuri, Maithili or Urdu speech.** Transcribe supports `hi-IN`, `bn-IN`, `pa-IN`, `ta-IN` and 7 more Indian locales, but not Urdu, Bhojpuri or Maithili ([Transcribe languages](https://docs.aws.amazon.com/transcribe/latest/dg/supported-languages.html)). Polly has Hindi voices (Aditi standard, Kajal neural, Kiara and Arjun generative) but no other Indian language ([Polly voices](https://docs.aws.amazon.com/polly/latest/dg/available-voices.html)). Bhojpuri and Maithili speakers will be routed through Hindi.
3. **Avoid Amazon Translate on the hot path.** At $15 per million characters, 20,000 messages a month would cost about $60, roughly twice everything else combined. Use pre-translated templates, and let the LLM reply directly in the user's language.
4. **Shelter caretakers should send counts, never names.** "Beds free, blankets needed, people turned away" covers all the logistics. It also keeps us out of most of the DPDP Act (penalties up to ₹250 crore, per [onfra](https://onfra.io/blogs/dpdp-penalties-how-much-can-non-compliance-really-cost-you/)). Photos of people, Aadhaar numbers and GPS points on individuals should be off by default.
5. **Trigger "Run Night" from IMD's own thresholds.** A cold wave in the plains is a minimum of ≤10°C with a departure of −4.5 to −6.4°C, or an actual minimum of ≤4°C. A severe cold wave is ≤2°C or a departure of ≤−6.4°C ([IMD FAQ](https://mausam.imd.gov.in/pdfs/heatcolduser/faq.pdf)). The app should escalate on the forecast, one to two days ahead.
6. **Treat Open-Meteo as a fallback and correct for its warm bias.** Its ERA5-based archive shows Delhi's coldest night of winter 2024-25 at 7.0°C, while ground reports had about 4.2°C ([CHD](https://www.linkedin.com/posts/chdindia_delhiwinter-homelessness-publichealth-activity-7416426801301848064-0P11)). IMD's API ([api.imd.gov.in](https://api.imd.gov.in/public/api_reference.html)) requires IP whitelisting, so apply for it early.
7. **A blanket costs ₹100–300, so the bottleneck is logistics.** Wholesale donation blankets cost ₹100–200 ([IndiaMART](https://www.indiamart.com/proddetail/donation-blanket-2849472023433.html), [factory rates](https://www.facebook.com/rgbastrabipani/posts/blankets-for-donation-min-5-pcs-at-factory-rates1-thermal-single-blanket-1-kg-rs/1791717882960036/)), and NGO appeals ask for ₹300 each ([ASF](https://asf.org.in/blanket-donation-drive-2022/)). The product's value is getting the right item to the right shelter on the right night, and proving it to donors.
8. **The money comes from CSR and NGOs; users never pay.** "Disaster management, including relief" and "eradicating hunger, poverty" both fall under Companies Act Schedule VII ([ICSI](https://e-book.icsi.edu/Actpagedisplay.aspx?PAGENAME=17923)). We should sell to NGOs, CSR teams and DUSIB a delivery-verified dashboard that is ready for 80G receipts.
9. **The cloud bill is about $31 a month for one city.** That covers 50 shelters, 500 volunteers and 20,000 messages ([arithmetic below](#b3-aws-monthly-cost-for-one-city)). Bedrock is about half of it. Switching to the in-region Nova Lite v1 brings it to about $18. SMS through a DLT-registered Indian route would be the largest cost beyond that.
10. **Plug into existing systems rather than compete with them.** DUSIB already runs 197 shelters, 15 night rescue teams (10 pm to 4 am) and the "Rain Basera" app ([Jagran](https://www.jagran.com/delhi/new-delhi-city-delhi-winter-action-plan-202526-shelters-for-homeless-40039766.html)). Yet 88% of homeless people do not know shelters exist ([IGSSS](https://mediavigil.com/news/ground-report/igsss-release-report-on-home-less-people-in-india/)). Our niche is donor-to-shelter supply matching plus a voice/IVR shelter finder. The same design applies to Lucknow, Kanpur, Patna, Chandigarh, Amritsar and Srinagar by changing city configuration.

---

## A. Language

### A1. Who speaks what in Delhi

| Fact | Figure | Source |
|---|---|---|
| Delhi's most spoken languages | Hindi 80.94%, Punjabi 7.14%, Urdu 6.31%, Bengali 1.50%, others 4.11% | [50th Report, Commissioner for Linguistic Minorities (2014), cited on Wikipedia "Delhi – Languages"](https://en.wikipedia.org/wiki/Delhi) |
| Official languages of Delhi | Hindi, with Urdu and Punjabi as additional official languages | same |
| All-India mother tongues (2011) | Hindi 43.63%, Bengali 8.03%, Urdu 4.19%, Punjabi 2.74%, Maithili 1.12% | [Census 2011 C-16 Language PDF](https://censusindia.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf) |
| Bhojpuri, Awadhi, Magahi | Counted under "Hindi" in the census, so absent from the Delhi figures above even though migrant workers from UP and Bihar commonly speak them | [Census C-16 groups mother tongues under Hindi](https://censusindia.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf) |
| UP to Delhi migration | 28.5 lakh migrants from Uttar Pradesh to Delhi; Bihar about 11.48 lakh | [Ekvity summary of census migration data (secondary)](https://www.facebook.com/ekvitygroup/posts/1148-lakh-one-city-one-migration-story-delhis-connection-with-bihar-goes-far-bey/1542548201228245/) **[verify against Census D-series]** |

**What this means:** most homeless people and caretakers will understand everyday Hindustani (Hindi/Urdu). Bhojpuri and Maithili speakers generally follow spoken Hindi, and Bengali speakers (often from West Bengal) are a meaningful minority. Caretakers and volunteers mostly type in **Roman-script Hinglish** on WhatsApp. **[estimate, based on common usage; no survey found]**

### A2. Literacy and life conditions of homeless people

From the IGSSS homeless study (multi-city, 2019), as summarised in Hindi by [MediaVigil](https://mediavigil.com/news/ground-report/igsss-release-report-on-home-less-people-in-india/):

- 53% literate, **47% illiterate**.
- **88% did not know about shelters (rain basera)**; only 12% did.
- Sleeping places: 42% footpaths, 30% railway stations, 15% under flyovers and bridges, 2% on rickshaws.
- 81.6% have some income. The most common work is construction (23.6%), followed by ragpicking (10.7%) and wedding waiters (6.9%). Average daily earnings are ₹100–200.
- 70% have no bank account; 66% keep their savings on their person.
- 66.4% have Aadhaar and 29.5% have no identity document at all.
- 70% report repeated evictions by police or municipal bodies, and 67% report harassment by police.
- Only 40% are migrants; 60% were born in the same city.

**What this means:**
- Do not require ID, Aadhaar or a bank account for anything.
- Do not make the police the main way into the system, because trust is low. Shelter caretakers and NGO outreach workers should be the intermediaries.
- The biggest gap is awareness. "Where is the nearest shelter with space tonight?", answered by voice in Hindi, is the most valuable public-facing feature.

Data gap: I found no recent study of mobile-phone ownership among Delhi's homeless population. **[verify; field interviews recommended]**

### A3. AWS language support, checked against AWS docs on 18 December 2026

**Amazon Transcribe (speech-to-text)**, from the [Supported languages table](https://docs.aws.amazon.com/transcribe/latest/dg/supported-languages.html):

| Locale | Batch | Streaming | Notes |
|---|---|---|---|
| `hi-IN` Hindi | yes | yes | Custom vocabulary on batch and streaming; custom language models on batch only; no PII redaction |
| `en-IN` Indian English | yes | yes | PII redaction available |
| `bn-IN` Bengali | yes | yes* | |
| `pa-IN` Punjabi | yes | yes* | |
| `ta-IN`, `te-IN`, `gu-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `or-IN` | yes | yes* | |
| Urdu, Bhojpuri, Maithili | **not supported** | | `ne-NP` Nepali is supported |

\*Streaming for these locales is unavailable in a few regions (Cape Town, Tokyo, Malaysia, Thailand, Ningxia), but Mumbai is not on that list ([same page, footnote](https://docs.aws.amazon.com/transcribe/latest/dg/supported-languages.html)). Transcribe can also identify several languages in one recording, for example spoken English plus Hindi ([multi-language ID](https://docs.aws.amazon.com/transcribe/latest/dg/lang-id-batch.html)). That matters for Hinglish voice notes.

**Amazon Polly (text-to-speech)**, from [Available voices](https://docs.aws.amazon.com/polly/latest/dg/available-voices.html):

| Voice | Language | Generative | Neural | Standard | Bilingual Hindi/English |
|---|---|---|---|---|---|
| Aditi (F) | hi-IN / en-IN | no | no | **yes** | yes |
| Kajal (F) | hi-IN / en-IN | yes | **yes** | no | yes |
| Kiara (F) | hi-IN / en-IN | **yes** | no | no | yes |
| Arjun (M) | hi-IN / en-IN | **yes** | no | no | yes |
| Raveena (F) | en-IN only | no | no | yes | no |

Polly has **no Bengali, Punjabi, Urdu or Tamil voice**, so those replies would have to be pre-recorded audio. An industry write-up says Kajal (neural) and the standard voices can run entirely in Mumbai, while the generative voices may involve other regions ([Upvantix](https://upvantix.io/insights/amazon-polly-hindi-generative-voice-aws)) **[verify region list on [generative voices page](https://docs.aws.amazon.com/polly/latest/dg/generative-voices.html)]**. Mumbai prices are $4 per million characters for standard and $16 per million for neural (AWS Price List).

**Amazon Translate**: the [supported languages page](https://docs.aws.amazon.com/translate/latest/dg/what-is-languages.html) lists Hindi (`hi`), Bengali (`bn`), Punjabi (`pa`), Urdu (`ur`), Gujarati (`gu`), Marathi (`mr`), Tamil (`ta`), Telugu (`te`), Kannada (`kn`), Malayalam (`ml`) and Sinhala (`si`). There is **no Bhojpuri, Maithili, Odia or Assamese**. The price in Mumbai is $15 per million characters (AWS Price List).

**Amazon Bedrock models and Hinglish/Devanagari:**

- **Claude (on Bedrock):** on Global-MMLU, Hindi scores 96.6% (Haiku 5.5) to 99.4% (Fable 5.2) of each model's English score, and Bengali 95.4–99.2%. Anthropic also advises sending native script rather than transliteration for best results ([Claude multilingual docs](https://platform.claude.com/docs/en/build-with-claude/multilingual-support)). **What this means:** normalise romanised Hinglish to Devanagari, or tell the model explicitly that the input is romanised Hindi.
- **Romanised code-mixing is hard for every LLM.** The 2026 *Indi-RomCoM* benchmark found that LLMs "consistently underperform" on romanised Indic-English instructions, and that performance drops as code-mixing increases ([arXiv 2606.30790](https://arxiv.org/abs/2606.30790)). **What this means:** keep the model's job narrow. It should pull a few fields (item, quantity, shelter, urgency) from a message, which is less error-prone than free conversation. Then confirm back to the user with numbers.
- **Amazon Nova:** I found no published Hindi or Hinglish score for Nova 2 Lite in AWS docs **[verify; run our own 50-message Hinglish test set before committing]**. Nova 2 Lite is the current Nova text model ([llmodel summary](https://llmodel.com/amazon-models)).
- **Llama on Bedrock:** no Hinglish evaluation was found in the time available **[gap]**.

### A4. Design rules for low-literacy users

Main source: Medhi et al., *Text-Free User Interfaces for Illiterate and Semi-Literate Users* (Microsoft Research India). It was built through ethnographic design with illiterate domestic workers in Bangalore, and found text-free designs "strongly preferred" over text-based ones ([MIT OCW copy](https://ocw.mit.edu/courses/mas-965-nextlab-i-designing-mobile-technologies-for-the-next-billion-users-fall-2008/MITMAS_965F08_medhi2007.pdf), [MSR PDF](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/medhi_ictd2006.pdf)). The paper notes that illiterate users are often **numerate**.

Rules for Blanket Run:

1. **Voice first.** Every screen and IVR step should have a Hindi audio prompt using Polly Kajal, or pre-recorded audio for other languages. Use the same short phrases every time.
2. **Numbers over words.** People are usually numerate, so use keypad digits, for example "1 = blanket, 2 = jacket, 3 = food" and "how many? type a number".
3. **Photos and icons, not abstract symbols.** Show a photo of a real blanket, jacket or shelter tent. Medhi's work found realistic imagery worked better than abstract icons.
4. **Colour coding that matches IMD's.** IMD already issues colour-coded cold-wave warnings ([IMD FAQ](https://mausam.imd.gov.in/pdfs/heatcolduser/faq.pdf)). Use green, yellow, orange and red for "night risk", and always pair colour with an icon and a number for colour-blind users.
5. **One action per screen** and big touch targets that work with gloves. No forms and no free-text fields for caretakers.
6. **Always read back to confirm**, for example "20 कंबल, निज़ामुद्दीन शेल्टर, आज रात. सही? 1 दबाएँ" ("20 blankets, Nizamuddin shelter, tonight. Correct? Press 1").
7. **Work on any phone.** A missed call or IVR works on a feature phone, a shared caretaker phone can use a PWA, and a QR poster at each shelter helps. DUSIB already uses QR codes at shelters for emergency info ([Rozana Spokesman](https://www.rozanaspokesman.com/news/nation/090526/dusib-delhi-shelter-homes-qr-code-emergency-system-heatwave-risk.html)).

---

## B. Money

### B1. What winter relief costs in Delhi

| Item | Price | Source |
|---|---|---|
| Fleece donation blanket, 400 g (Delhi wholesale) | ₹100 per piece | [IndiaMART](https://www.indiamart.com/proddetail/donation-blanket-2849472023433.html) |
| Single blanket 320 g / 570 g / thermal 1 kg | ₹120 / ~₹130+ / ₹150 (factory rate, min 5 pcs) | [Factory listing](https://www.facebook.com/rgbastrabipani/posts/blankets-for-donation-min-5-pcs-at-factory-rates1-thermal-single-blanket-1-kg-rs/1791717882960036/) |
| Double recycled-wool NGO blanket (Panipat) | ₹200 per piece | [IndiaMART](https://www.indiamart.com/proddetail/ngo-donation-recycled-wool-blankets-delhi-2855760065655.html) |
| NGO "donate a blanket" ask (2026-27) | ₹300 | [Aapke Saath Foundation](https://asf.org.in/blanket-donation-drive-2022/) |
| Family winter kit (blankets plus extras), North India | ₹1,100 per family | [Yash Bharat appeal](https://yashbharat.org/news/winter-relief-appeal) |

**Quality:** 300–400 g fleece blankets are the cheapest option but give little warmth below about 8°C. Heavier 1 kg+ thermal or recycled-wool blankets cost 1.5–2 times as much. **[estimate; supplier weight and price pairs above]** The app should track the type (light, heavy, jacket), not just a count. On a severe cold-wave night, two light blankets do not equal one heavy one.

**Cost per person per night of shelter:** I found no published DUSIB per-bed-night cost. Indicators:

- DUSIB tenders of about ₹6.8–9.3 lakh per shelter work package for 2026-27 ([BidAssist](https://bidassist.com/delhi-tenders/delhi-urban-shelter-improvement-board/detail-068041bf-cc45-46af-baab-973a21e7ce6a), [TendersMagnet](https://tendersmagnet.com/tender/nic-dl-2026-dusib-302088-1/construction-of-night-shelter-revenue)).
- The NULM-SUH minimum of 50 sq ft per person ([NULM SUH guidelines](https://nulm.gov.in/PDF/NULM_Mission/NULM-SUH-Guidelines.pdf)).

A rough **[estimate]**: a ₹9 lakh seasonal tent package for 50 beds over 120 nights works out to about ₹150 per bed-night, before staff, food and utilities. **[verify with DUSIB]**

### B2. What NGO winter drives raise and spend

- Yash Bharat appeal: 4,000 kits × ₹1,100 = **₹44 lakh** for one drive across Delhi and North India ([source](https://yashbharat.org/news/winter-relief-appeal)).
- Many small drives work at a scale of 80–1,000 blankets (for example a Goonj partner drive reaching 80 beneficiaries, [Instagram](https://www.instagram.com/reel/DT0LQarAThd/)), typically ₹30,000–₹3 lakh. **[estimate from listed unit prices]**
- What drives get wrong, and what we fix: duplicate distribution at visible spots (flyovers near main roads) while other clusters get nothing, and no proof of delivery for donors. **[observation; no formal study found]**

### B3. AWS monthly cost for one city

Scenario: 50 shelters, 500 volunteers, 20,000 inbound messages a month (WhatsApp, SMS or IVR, turned into API calls). Region `ap-south-1` (Mumbai). Prices come from the **AWS Price List API, pulled 18 December 2026**:

| Service | Unit price (Mumbai) |
|---|---|
| Lambda requests | $0.20 / 1M |
| Lambda compute (Arm, tier 1) | $0.0000133334 / GB-s |
| API Gateway HTTP API | $1.05 / 1M requests (first 300M) |
| DynamoDB on-demand writes / reads | $0.71 / 1M WRU, $0.1425 / 1M RRU; first 25 GB-month storage free, then $0.285/GB |
| Bedrock **Nova 2 Lite** (global cross-region profile, billed in Mumbai) | $0.35 / 1M input tokens, $2.95 / 1M output tokens |
| Bedrock **Nova Lite v1** (in-region Mumbai) | $0.071 / 1M input, $0.284 / 1M output |
| Bedrock Nova 2 Pro (global) | $1.48 / 1M input, $11.80 / 1M output |
| Polly standard / neural | $4 / $16 per 1M characters |
| Transcribe (price-list entry `APS3-TranscribeAudio`) | $0.0001 / second **[verify on the [Transcribe pricing page](https://aws.amazon.com/transcribe/pricing/); it may be a promotional or tiered rate]** |
| Translate | $15 / 1M characters |
| S3 Standard | $0.025 / GB-month; $0.005 / 1,000 PUT |
| Amplify Hosting | $0.15 / GB served, $0.023 / GB stored, $0.01 / build minute |
| CloudFront (India edge) | $0.109 / GB (first 10 TB), $0.012 / 10k HTTPS requests |

**Usage assumptions [estimate]:**

- API requests: 20k messages + 500 volunteers × 30 days × 20 calls (300k) + 50 shelters × 30 × 20 (30k) + dashboards (20k) = **370k requests**.
- Lambda: 450k invocations at 512 MB on Arm. 430k run for 0.3 s, and 20k LLM-handling runs take 2 s.
- DynamoDB: about 135k writes (each message ×3, volunteer check-ins, shelter count updates) and about 1.2M reads. Items ≤1 KB.
- LLM: 800 input tokens (system prompt + context) and 150 output tokens per message.
- Voice: 200k characters of dynamic neural TTS (fixed prompts are pre-generated once and cached in S3), and 2,000 voice notes × 20 s.
- Web: a 30 GB/month PWA served via Amplify, 100 build minutes, and 5 GB in S3 (delivery photos without faces, cached audio).

**Arithmetic:**

| Line | Calculation | USD/month |
|---|---|---|
| API Gateway | 0.37M × $1.05 | 0.39 |
| Lambda requests | 0.45M × $0.20 | 0.09 |
| Lambda compute | (430k × 0.5 × 0.3) + (20k × 0.5 × 2) = 84,500 GB-s × $0.0000133334 | 1.13 |
| DynamoDB writes | 0.135M × $0.71 | 0.10 |
| DynamoDB reads | 1.2M × $0.1425 | 0.17 |
| DynamoDB storage | < 25 GB | 0.00 |
| Bedrock Nova 2 Lite input | 20k × 800 = 16M tokens × $0.35 | 5.60 |
| Bedrock Nova 2 Lite output | 20k × 150 = 3M tokens × $2.95 | 8.85 |
| Polly neural | 0.2M chars × $16 | 3.20 |
| Transcribe | 40,000 s × $0.0001 | 4.00 |
| S3 | 5 GB × $0.025 + 20k PUT × $0.000005 | 0.23 |
| Amplify Hosting | 30 GB × $0.15 + 100 min × $0.01 + 1 GB × $0.023 | 5.52 |
| CloudWatch logs and metrics | **[estimate]** | ~1.00 |
| Route 53 hosted zone | **[estimate]** | ~0.50 |
| **Total** | | **≈ $30.8 / month** |

Each message costs about 0.15¢ in total, and about 0.07¢ for the LLM alone.

**Variants:**

- **Nova Lite v1 in-region instead of Nova 2 Lite:** 16M × $0.071 + 3M × $0.284 = $1.99, giving a total of **≈ $18 / month**. This also keeps prompts in Mumbai, while the Nova 2 Lite price in Mumbai is listed only as a "cross-region-global" profile, meaning processing can leave India. Prompt caching (cache-read input at $0.00001775 per 1K tokens for Nova Lite v1) would cut this further.
- **Before any always-free allowances:** the table above ignores them. Per [aws.amazon.com/free](https://aws.amazon.com/free/), new accounts get up to $200 in credits over 6 months, plus "always free" quotas on 30+ services. That alone would cover the first winter.
- **Adding Amazon Translate on every message:** 20k × 200 chars = 4M × $15 = **+$60**. This is the reason for bullet 3.
- **Adding outbound SMS:** India A2P SMS needs DLT registration. Indian aggregator routes cost about ₹0.10–0.25 per SMS ([MessageCentral](https://www.messagecentral.com/blog/a2p-sms-pricing-india), [SMSGatewayHub](https://crm.smsgatewayhub.com/knowledge-base/article/what-are-the-dlt-registration-charges)). Foreign-hosted senders are charged higher international rates ([Communications Today](https://www.communicationstoday.co.in/amazon-google-meta-face-higher-sms-costs-under-trais-new-rules/)). 10,000 alerts at ₹0.2 is about ₹2,000, roughly **+$23**. Check the AWS End User Messaging India rate before choosing a route **[verify]**.

### B4. How donations flow, and how the tool sustains itself

- **Individual donors:** UPI or QR payments to the NGO, never to the app. To qualify for an 80G tax deduction a donation needs a receipt. **Cash donations above ₹2,000 are not deductible** ([TheGSTCo 80G guide](https://thegstco.com/blogs/compliance/section-80g-deduction-complete-guide-to-tax-benefits-on-charitable-donations)). **[verify whether the Income-tax Act, 2025 renumbers s.80G for FY 2026-27]**. The app should link each donation to a delivery event ("your ₹300 = 1 heavy blanket delivered to Yamuna Pushta shelter, 19 Dec, 23:40"). It should not handle money itself.
- **CSR:** Schedule VII of the Companies Act lists "(i) eradicating hunger, poverty…" and "disaster management, including relief, rehabilitation and reconstruction activities" ([ICSI e-book, Schedule VII](https://e-book.icsi.edu/Actpagedisplay.aspx?PAGENAME=17923), [ca2013.com](https://ca2013.com/schedule/schedule7-3/), [ONGC list](https://ongcindia.com/web/eng/csr/indicative-list)). A CSR team can fund winter relief and the platform that verifies it.
- **Sustainability models (never charging poor users):**
  1. **CSR-sponsored city licence:** one company covers a city for a season. ₹2,500–₹5,000 a month in AWS costs is tiny next to a single ₹44 lakh drive. **[estimate]**
  2. **NGO consortium subscription:** NGOs pay a few hundred rupees a month for audit-ready delivery reports for their donors.
  3. **Municipal adoption:** hand it to DUSIB or the municipal corporation as an add-on to Rain Basera. Shelters are already funded under NULM-SUH ([guidelines](https://nulm.gov.in/PDF/NULM_Mission/NULM-SUH-Guidelines.pdf)).
  4. **Open source plus Digital Public Good positioning**, so other cities can deploy it at cost.

---

## C. City

### C1. Who does what in Delhi's winter response

| Body | Role relevant to Blanket Run | Source |
|---|---|---|
| **DUSIB** (Delhi Urban Shelter Improvement Board) | Runs **197 shelters (82 permanent buildings + 115 porta-cabins)**. Adds about 200–250 pagoda tents (+2,000–2,500 beds) from mid-November to 15 March. Runs **15 rescue teams nightly, 10 pm–4 am** (vehicle, driver and 2 helpers each). Relaunched the **"Rain Basera" app** (citizen uploads a photo with GPS, and a rescue team is alerted) | [Dainik Jagran, Winter Action Plan 2025-26](https://www.jagran.com/delhi/new-delhi-city-delhi-winter-action-plan-202526-shelters-for-homeless-40039766.html) |
| DUSIB, 2026-27 season | Reported 400 extra waterproof tents (about 4,000 more people), running until 15 March 2027 | [Urban Acres (secondary; page blocked our scraper)](https://urbanacres.in/delhi-adds-400-winter-tents-to-shelter-4000-more-homeless-people/) **[verify]** |
| DUSIB live occupancy | Publishes per-shelter capacity and occupancy online, for example NS 107 Okhla Modi Mill with capacity 50 and a contact number | [Occupancy page](https://delhishelterboard.in/main/?page_id=566), [NS detail](https://delhishelterboard.in/occupancy-report/ns-detail.php?nsid=107) |
| Joint apex advisory committee | Delhi Jal Board, Health, municipal bodies and **Delhi Police** coordinate on shelters | [Jagran](https://www.jagran.com/delhi/new-delhi-city-delhi-winter-action-plan-202526-shelters-for-homeless-40039766.html) |
| MCD and NDMC (municipal) | Part of the committee above (sanitation, land for tents). They are also the agencies that evict homeless people (see IGSSS) | [Jagran](https://www.jagran.com/delhi/new-delhi-city-delhi-winter-action-plan-202526-shelters-for-homeless-40039766.html), [IGSSS](https://mediavigil.com/news/ground-report/igsss-release-report-on-home-less-people-in-india/) |
| District Magistrates and DDMA | District Disaster Management Plans under NDMA's framework | [NDMA DDMP](http://ndma.gov.in/en/district-disaster-management-plan-ddmp.html). Could not retrieve a public DDMA cold-wave plan document **[gap]** |
| **NDMA** | National *Guidelines on Cold Wave and Frost* (2021): cold-day definitions and preparedness | [IMD FAQ cites NDMA guidelines](https://mausam.imd.gov.in/pdfs/heatcolduser/faq.pdf) (link inside: `ndma.gov.in/sites/default/files/PDF/Guidelines/Guidelines-on-ColdWave-and-Frost.pdf`), [Scribd copy](https://www.scribd.com/document/670402841/Guidelines-on-Cold-Wave-and-Frost) |
| **NHRC** | Advisory (Oct 2025) to 19 states and 4 UTs to protect homeless people from cold, citing **3,639 cold-exposure deaths in 2019–2023** (NCRB) | [NHRC press release](https://nhrc.nic.in/media/press-release/nhrc,-india-urges-19-states-and-4-ut-administrations-to-take-preventive-measures-to-protect-homeless-and-vulnerable-people-from-cold-waves-during-the-winter), [PIB on NHRC suo motu, Jan 2025](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2097653) |
| NGOs (for example Centre for Holistic Development) | Claimed **474 homeless deaths** in Delhi in a cold spell (Jan 2025 report) | [ABP Live](https://www.abplive.com/states/delhi-ncr/delhi-474-homeless-people-died-due-to-cold-ngo-claims-centre-for-holistic-development-2861363) |
| Supreme Court and NULM-SUH | Right to shelter is part of the right to life. One permanent shelter per 1 lakh urban population, at least 50 sq ft per person, bedding (blanket, mattress) included | [NULM SUH guidelines](https://nulm.gov.in/PDF/NULM_Mission/NULM-SUH-Guidelines.pdf), [ORF](https://www.orfonline.org/expert-speak/sheltering-the-urban-homeless), [HLRN handbook](https://hlrn.org.in/documents/Shelters_Urban_Homeless_Handbook.pdf) |

Scale: estimates of Delhi's homeless population range from about 47–57k (Census-based, cited in [Daily Excelsior](https://www.dailyexcelsior.com/urban-housing-crisis-homelessness-demands-action/)) to more than 1–3 lakh (NGO estimates, for example [Assam Tribune](https://assamtribune.com/a-lakh-homeless-spend-winter-on-delhis-streets)). Shelter capacity is in the low tens of thousands. Show both counts with their sources and do not present any single figure as the truth.

### C2. IMD cold-wave criteria (official)

From the **[IMD FAQ on Cold Wave](https://mausam.imd.gov.in/pdfs/heatcolduser/faq.pdf)**:

- **Precondition:** the station minimum is **≤10°C (plains)** or ≤0°C (hills).
- **By departure from normal:** a **cold wave** is −4.5°C to −6.4°C; a **severe cold wave** is −6.4°C or below.
- **By actual minimum (plains only):** a **cold wave** is ≤4°C; a **severe cold wave** is ≤2°C.
- **Declaration:** the criteria must hold at **at least 2 stations in a meteorological sub-division for at least 2 consecutive days**, and the cold wave is declared on the second day.
- **Cold day:** the minimum is ≤10°C and the maximum departs from normal by −4.5 to −6.4°C. A severe cold day is below −6.4°C.
- **Coastal stations:** a departure of ≤−4.5°C plus a minimum ≤15°C.
- **Normals** use the 1981–2010 station climatology.
- **Forecast products:**
  - Seasonal outlook in early December.
  - Extended range forecast every **Thursday**, valid 4 weeks.
  - Medium range at **district level** up to 7 days, updated 4 times a day at IMD headquarters and twice a day at regional centres.
  - Colour-coded 5-day cold-wave GIS maps on mausam.imd.gov.in.
- **How the public receives warnings:** the [All India Weather Forecast Bulletin](https://mausam.imd.gov.in/responsive/all_india_forcast_bulletin.php), state authorities, media and social media.

**Product rule [design]:** "Run Night" levels:

| Level | Condition |
|---|---|
| 0 | Normal |
| 1 | Forecast minimum ≤10°C |
| 2 | Forecast minimum ≤6°C, or IMD cold-day/cold-wave warning for the Delhi district |
| 3 | IMD severe cold wave, or forecast minimum ≤4°C, or rain plus wind on a ≤8°C night |

Add a wind-chill and rain modifier, since the IMD FAQ explicitly notes wind chill makes cold-wave impact worse. Also add a carbon-monoxide warning to the caretaker checklist, because IMD lists CO poisoning from heaters in poorly ventilated spaces.

### C3. Weather data feeds

| Feed | Access | Notes |
|---|---|---|
| **IMD API** | [api.imd.gov.in](https://api.imd.gov.in/), [API reference](https://api.imd.gov.in/public/api_reference.html): forecast, nowcast, **district-wise warning APIs** | The user's **public IP must be whitelisted** ([IMD API doc PDF](https://mausam.imd.gov.in/Forecast/marquee_data/API_doc.pdf), [Open-Meteo issue #887](https://github.com/open-meteo/open-meteo/issues/887)). Use a NAT gateway or static IP for Lambda, or one small fetcher behind an Elastic IP. Kerala SDMA uses IMD APIs for 5-day district warnings ([MAUSAM journal](https://mausamjournal.imd.gov.in/index.php/MAUSAM/article/download/6146/5699/28274)) |
| **NDMA SACHET (CAP alerts)** | CAP 1.2 alert platform. SMS and cell broadcast go to people in the affected area ([LTP explainer](https://www.learnthrupractice.com/upsc-glossary/geography/common-alerting-protocol), [DoT](https://dot.gov.in/pressrelease/c-dot-and-ndma-organise-all-india-workshop-cap-based-integrated-alert-system-sachet)) | A third-party keyless JSON wrapper exists ([india-disaster-alerts-api](https://india-disaster-alerts-api.vercel.app/)) **[unofficial; verify before relying on it]** |
| **Open-Meteo forecast** | `https://api.open-meteo.com/v1/forecast?latitude=28.61&longitude=77.21&daily=temperature_2m_min&timezone=Asia/Kolkata`, no key needed | Tested 18 Dec 2026: returned Delhi minimum forecasts of 9.2 / 8.8 / 10.6°C for 18–20 Dec |
| **Open-Meteo historical archive** | `https://archive-api.open-meteo.com/v1/archive?...&daily=temperature_2m_min`, no key needed | Tested: Delhi 1–3 Jan 2024 gives 5.8 / 4.6 / 4.9°C. Gridded reanalysis **smooths out the coldest nights** (see C5), so calibrate it against IMD Safdarjung or use departure-from-own-normal |

### C4. Legal and privacy (DPDP Act 2023 and Rules 2025)

- The **DPDP Rules 2025 were notified on 13 November 2025** (G.S.R. 846(E)), and the Data Protection Board provisions are in force. Most data-fiduciary obligations apply after an **18-month** transition, around **13 May 2027** ([dpdprules.org, citing eGazette](https://dpdprules.org/rules/10), [Hindustan Times](https://www.hindustantimes.com/india-news/data-protection-law-notified-firms-get-18-mths-to-comply-101763148268341.html)). The hackathon prototype is built now, but any pilot running in winter 2027-28 must comply.
- **Penalties of up to ₹250 crore** per breach ([onfra](https://onfra.io/blogs/dpdp-penalties-how-much-can-non-compliance-really-cost-you/), [PTI](https://www.ptinews.com/news/national/entities-violating-digital-data-protection-norms-to-face-penalty-of-up-to-rs-250-cr-dpdp-2023/622706.html)).
- Grounds for processing are **consent**, or narrowly defined **"certain legitimate uses"**, which include emergencies and disasters ([Spice Route Legal guide](https://spiceroutelegal.com/dpdpa/digital-personal-data-protection-act-dpdpa-2023-a-guide-to-grounds-of-processing/), [legitimate uses](https://spiceroutelegal.com/blog/digital-personal-data-protection-act-dpdpa-2023-a-guide-to-certain-legitimate-uses/)). Informed consent from a cold, illiterate person at midnight is not meaningful consent.
- **Children's data** needs verifiable parental consent, and tracking or behavioural monitoring of children is prohibited ([dpdprules.org r.10](https://dpdprules.org/rules/10), [HT](https://www.hindustantimes.com/india-news/data-protection-law-notified-firms-get-18-mths-to-comply-101763148268341.html)). Women and children make up about 22% of Delhi's homeless population, per an NLSIU study cited by [Legal Research & Analysis](https://legalresearchandanalysis.com/homelessness-in-india/).

**Why the design stores counts, not identities:**

1. Logistics only needs counts: shelter X has N beds free, needs K heavy blankets, and turned away M people.
2. A list of named, geolocated homeless people is a **harm vector**. 70% report evictions and 67% report police harassment ([IGSSS](https://mediavigil.com/news/ground-report/igsss-release-report-on-home-less-people-in-india/)), and such a list could be used for "beautification" drives.
3. With no personal data on beneficiaries, most DPDP duties fall only on the small set of **volunteer and caretaker phone numbers**. Those can be protected with consent at signup, a retention limit and deletion.
4. If people sleeping outside are reported, store a **coarse location cell (for example a 250 m H3 hex)** with a count and a time-to-live (delete after 72 h). Do not store photos of faces. Note that DUSIB's Rain Basera app takes photos ([Jagran](https://www.jagran.com/delhi/new-delhi-city-delhi-winter-action-plan-202526-shelters-for-homeless-40039766.html)); we deliberately do not.
5. **Data residency:** keep DynamoDB, S3 and Lambda in `ap-south-1`. Prefer the in-region Nova Lite v1 and Polly neural/standard voices if the "nothing leaves India" story matters to DUSIB. **[verify the DPDP s.16 cross-border rules with counsel]**

### C5. Other cities with the same problem (to make the design general)

Coldest nights in winter 2024-25 (1 Dec–28 Feb, 90 nights), computed today from the **Open-Meteo archive API** (`archive-api.open-meteo.com`, daily `temperature_2m_min`). These are reanalysis values and run warmer than IMD station readings. Use them for *relative* comparison only.

| City | Coldest night (grid) | Nights ≤10°C | Nights ≤4°C | Context |
|---|---|---|---|---|
| Delhi | 7.0°C (16 Dec) | 36 | 0 | Ground-level reports had 4.2°C ([CHD](https://www.linkedin.com/posts/chdindia_delhiwinter-homelessness-publichealth-activity-7416426801301848064-0P11)), showing about a 3°C warm bias |
| Lucknow | 7.6°C | 28 | 0 | UP set up **1,200+ night shelters** and distributed blankets statewide in Jan 2025 ([Mid-day](https://www.mid-day.com/news/india-news/article/over-1200-night-shelters-set-up-and-blankets-distributed-across-uttar-pradesh-23458636)) |
| Kanpur | 7.4°C | 29 | 0 | Same UP programme; cold-snap deaths across UP districts ([ReliefWeb](https://reliefweb.int/report/india/cold-snap-toll-reaches-40)) |
| Patna | 7.3°C | 17 | 0 | Bihar is among the states covered by the NHRC advisory ([NHRC](https://nhrc.nic.in/media/press-release/nhrc,-india-urges-19-states-and-4-ut-administrations-to-take-preventive-measures-to-protect-homeless-and-vulnerable-people-from-cold-waves-during-the-winter)) |
| Chandigarh | 5.6°C | 58 | 0 | Punjab and Haryana cold wave ([PTC News](https://www.ptcnews.tv/its-just-the-beginning-imd-weather-report-predicts-severe-cold-waves-en)) |
| Amritsar | 3.5°C | 71 | 6 | Coldest plains city in the set |
| Srinagar | −15.2°C | 90 | 90 | Hill rules apply (≤0°C). Every night is a "Run Night", so the logic changes from triggering on cold nights to deciding where supplies are short |

**How to generalise [design]:**
- Each city gets a config: shelter registry source (DUSIB occupancy page, or a UP/Bihar ULB list); IMD sub-division and district IDs; plains or hill rule set; languages (Hindi plus Punjabi for Chandigarh and Amritsar, Hindi plus Bhojpuri and Maithili voice prompts for Patna, Kashmiri for Srinagar); and SMS sender ID.
- Polly and Transcribe do not cover Kashmiri, Bhojpuri or Maithili ([Polly](https://docs.aws.amazon.com/polly/latest/dg/available-voices.html), [Transcribe](https://docs.aws.amazon.com/transcribe/latest/dg/supported-languages.html)). Use **pre-recorded human audio prompts** stored in S3 for those, plus keypad digits.

---

## Gaps and things to verify before demo day

- Mobile-phone ownership among Delhi's homeless people (no recent survey found).
- DUSIB cost per bed-night and the exact shelter count for 2026-27 (reported as 400 extra tents; primary source not retrieved).
- The DDMA cold-wave action plan document (not publicly retrievable today).
- Hinglish accuracy of Nova 2 Lite against Claude Haiku on Bedrock (run our own 50-message test).
- Transcribe's Mumbai per-second price (the price-list entry looks lower than the usual list rate).
- Whether 80G is renumbered under the new Income-tax Act for FY 2026-27.
- The AWS End User Messaging India SMS rate and DLT onboarding time.
