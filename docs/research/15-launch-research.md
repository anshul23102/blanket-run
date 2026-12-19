# 15 - Launch research: sources and raw findings

Research date: 19 Dec 2026. This file backs `docs/REAL-WORLD-LAUNCH.md`. It covers the gaps earlier reports flagged (02, 03, 06, 08, 09, 13): how an NGO works with DUSIB, Indian voice/SMS/WhatsApp onboarding, NGO credentials, DPDP, and the AWS account move.

How to read the status tags:

- **[read]** I opened the page or PDF and read the text myself.
- **[summary]** A fetch tool summarised the page for me; the figure is as reported, not re-read.
- **[secondary]** A vendor blog, advisory site or news report. Useful, but not authoritative; fees and timelines from these sites are marketing-grade.
- **[inference]** My own reasoning.
- **[unverified]** Could not be confirmed. Do not rely on it; ask the party named.

No primary legal text (Gazette, MCA, Meta rate card PDF) was read directly in this pass. Anything legal or financial must be checked by the NGO's chartered accountant or a lawyer before it is relied on.

---

## A. DUSIB, the Winter Action Plan, and Delhi Police

### A1. The one document that tells a donor-side organisation what to do: DUSIB's donation SOP [read]

Source: [DUSIB, "Standard Operating Procedures for Donations in Shelter Homes of DUSIB"](https://delhishelterboard.in/main/wp-content/uploads/2023/11/SOP-for-donation.pdf) (file path says Nov 2023; the text refers to 197 shelters; the Winter Action Plan numbering is not current, so treat contact details as 2023 vintage).

What it says (my paraphrase):

- Anyone may donate "usable" mattresses, blankets, durries, mats to the **nearest DUSIB shelter**; the donor hands them to the **caretaker engaged by the Shelter Management Agency (SMA)**.
- The caretaker **issues a donation slip** to the donor; slips go **weekly** to DUSIB's Night Shelter section, which keeps a **stock register** "for transparency".
- Food needs a signed donor undertaking (hygienic, veg/non-veg marked, no beef or pork, no alcohol).
- The nodal officer for the donation programme is the **Director (Night Shelter)**, Room 57, Punarwas Bhawan, I.P. Estate, New Delhi 110002; phone 011-23378789 and 011-23370560; emails dusibnightshelter@gmail.com and dirnds.dusib@gmail.com (a third address in the PDF has a typo and should not be used).
- Control room (Punarwas Bhawan) takes complaints 24x7 by **toll-free 14461**, the same two landlines, a **WhatsApp number (9871013284 in this document)**, email, and the Rain Basera app. It passes information to **SMA rescue teams** who move people to shelters or hospitals.
- Monitoring runs through a **Joint Apex Advisory Committee (JAAC)** headed by DUSIB's CEO, with SMA/NGO representatives and nodal officers of DJB, the Health Department, the municipal corporations and Police.
- DUSIB runs "special rescue drives" with police and SMAs on cold-wave nights.
- Shelter categories include general (men), children, disabled, women, family, drug-addiction and recovery shelters. A woman security guard is meant to be on each shift at women's shelters.

What this means for Blanket Run [inference]:

1. The SOP already defines a paper trail for donated blankets: **donation slip -> weekly submission -> stock register**. A Blanket Run "delivered and confirmed by caretaker" event can be printed as that slip. This is the cleanest integration point we found, and it needs no API.
2. The person who can say yes is the **Director (Night Shelter)**; the person who must cooperate day to day is the **SMA's caretaker**, who is employed by an NGO/agency, not by DUSIB.
3. The 14461 and WhatsApp number are from a 2023 PDF; the earlier research (02) could not confirm 14461 is live this winter. A caretaker or a test call should confirm.

### A2. How an NGO "partners" with DUSIB [secondary + gap]

- DUSIB is the nodal agency for operating shelters; shelters are run by **Shelter Management Agencies**, NGOs/CSOs chosen through an RFP and agreement ([DUSIB SOP above](https://delhishelterboard.in/main/wp-content/uploads/2023/11/SOP-for-donation.pdf) refers to "requirements of RFP & agreement by the SMA"; the [IGSSS handbook](https://igsss.org/wp-content/uploads/2022/06/Institutionalising-Basic-Service-for-the-Urban-Homeless.pdf) lists SMAs as NGOs/CSOs; a 2024 [DUSIB board agenda](https://delhishelterboard.in/main/wp-content/uploads/2024/03/32-BM-Agenda.pdf) mentions extending SMA agreements) [summary].
- A web search for a published NGO application route, MoU template or "adoption of shelter" scheme found **nothing**. **[unverified]** whether any exists. The only documented routes are: (a) be an SMA via tender, (b) donate through the caretaker under the SOP, (c) sit on the JAAC as an NGO representative (by invitation, not by form, as far as found).
- **Winter Action Plan 2026-27** (news reports, no primary DUSIB document found): in force 15 Nov 2026 to 15 Mar 2027; about 400 extra waterproof tents (about 4,000 beds, total above 11,000); **15 rescue teams "formed by shelter management agencies and NGOs"**, each a vehicle, driver and two attendants, running 10 pm to 4 am within the SMA's area; a helpline, app and other sources feed the teams; JAAC chaired by the DUSIB CEO ([ThePrint](https://theprint.in/india/delhi-govt-to-install-400-additional-tents-to-shelter-more-of-the-capitals-homeless-during-winter/3100333/); [Deccan Chronicle](https://www.deccanchronicle.com/nation/in-other-news/delhi-govt-to-install-400-extra-winter-tents-for-homeless-2005115); [Pioneer](https://dailypioneer.com/delhi/delhi-to-add-400-winter-tents)) [secondary].
- Earlier sources (research/06) say NGOs "coordinate closely with government vans" ([The Week/PTI, 4 Jan 2026](https://www.theweek.in/wire-updates/national/2026/01/04/delhi-ngos-intensify-rescue-efforts-medical-outreach-for-vulnerable-amid-biting-cold.html)).

Conclusion [inference]: a small NGO using Blanket Run does **not** need an MoU to start dropping blankets through the donation SOP. It **does** need the caretaker's cooperation to confirm receipt, so it needs the SMA's blessing. A DUSIB data-sharing letter (occupancy CSV/API) and a seat at the JAAC are asks, not entitlements.

### A3. Delhi Police and community liaison [gap]

- The search found **no formal police-NGO liaison scheme** for night distribution. Police appear in DUSIB's JAAC and in joint "special rescue drives" ([DUSIB SOP](https://delhishelterboard.in/main/wp-content/uploads/2023/11/SOP-for-donation.pdf)) [read].
- CHD reported that Delhi Police instructed shelters not to admit people without valid identification ([Tribune summary of Jan 2026 reporting](https://www.tribuneindia.com/news/delhi/amid-crackdown-on-bangladeshi-immigrants-shelter-homes-deny-entry-to-homeless-sans-id/amp); also [Times of India](https://timesofindia.indiatimes.com/city/delhi/without-ids-many-homeless-find-shelters-out-of-bounds/articleshow/116661951.cms)) [secondary]. This is why the app keeps no IDs and shares nothing with enforcement.
- **[unverified]** whether night street distribution needs police permission. No source found. Practical default [inference]: the NGO informs the local station/beat officer by letter, carries an organisation ID, and never publishes distribution points.
- Emergencies go to **112** (ERSS); the app only offers `tel:` links.

---

## B. Voice: IVR and missed-call providers

None of these publish an all-in India price for a missed-call IVR for a small NGO. Quotes are needed.

| Provider | Verified facts | Status | Source |
|---|---|---|---|
| **Exotel** | KYC for a **Trust / Society**: registration certificate, PAN, authorised person's ID; self-attested PDFs up to 5 MB each. KYC "typically 2-3 business days" after correct submission. Trial accounts run during review with limits; production numbers only after KYC approval and a paid upgrade. Dedicated numbers: one-time activation plus monthly rental (no amounts published). Billing per second/pulse; 18% GST extra. No separate missed-call price published. | [read] | [Exotel account setup FAQ](https://developer.exotel.com/docs/faqs/account-setup); [Exotel pricing FAQ](https://developer.exotel.com/docs/faqs/pricing-plans) |
| Exotel, third-party figures | "Exotel for Startups" INR 6,000 with six months of credits (listing, not Exotel's own page); India per-minute ~INR 0.50-1.50 (an integrator's marketing); integrator charging INR 25,000 one-time for setup and KYC. | [secondary], treat as rough | search results from [apis.io](https://apis.io/plans/exotel/exotel-plans-pricing/), [edesy.in](https://edesy.in/services/exotel-integration-india) |
| **MyOperator** | Own pricing page: Office plan Basic INR 3,750/month, Pro INR 5,000/month, ex-tax, payable annually; says KYC then activation "within a day" after KYC and payment. | [summary] | [MyOperator India pricing](https://myoperator.com/india-pricing) |
| **Knowlarity (now Servetel in one source)** | ~INR 1,999/month onwards with a 1-year minimum, per a comparison blog dated June 2026. | [secondary] | [Spur comparison](https://www.spurnow.com/en/blogs/cloud-telephony-providers-india) |
| **Gram Vaani / Mobile Vaani** | Missed call -> callback model, free to the caller; 100,000+ monthly users; commercial work now with a spin-off (OnionDev with OnMobile). **No published price or NGO onboarding steps.** Delhi NCR is listed in its footprint but no urban-Delhi programme was found. | [secondary] | [arXiv 2104.07901](https://arxiv.org/abs/2104.07901), [GSMA case study](https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-for-development/wp-content/uploads/2024/04/Language-and-Digital-Humanitarian-Action_CaseStudies_MobileVaani_R.pdf), [gramvaani.org](https://gramvaani.org/) |
| Amazon Connect India | India DID/toll-free "Partner BETA", inbound only; outbound to Indian mobiles not available, so no callback. Already covered in research/02. | [read in 02] | [Connect telecom coverage guide](https://d1v2gagwb6hfe1.cloudfront.net/Amazon_Connect_Telecoms_Coverage.pdf) |

Time to a number [inference from the above]: KYC 2-3 business days (Exotel) to about a day (MyOperator, vendor claim) once the NGO's papers are ready; add days for the vendor to provision a missed-call or toll-free number and to build a call flow. **Plan 2-4 weeks**, mostly waiting for the NGO's signatory and documents. Toll-free (1800) has higher fees and per-minute inbound charges ([Exotel pricing FAQ](https://developer.exotel.com/docs/faqs/pricing-plans)).

Personal data note [inference]: every missed call delivers the caller's phone number to the system. That is personal data. See section G.

---

## C. TRAI DLT (SMS)

- SMS to Indian numbers on local routes needs DLT: entity (principal entity) -> sender header -> content templates; each message must match a template ([TRAI advice to senders](http://trai.gov.in/advice-to-senders); [SMSGatewayHub](https://www.smsgatewayhub.com/dlt-registration)) [secondary].
- Vendor guide (2026): entity registration 2-5 business days; header and template approval 7-15 days, "weeks" if header proof is weak; registration valid one year; fee about INR 5,900 on Airtel/Vi, "from 5,900" on Jio; BSNL figure unclear. Other guides say entity registration is free or INR 5,000 + GST. **Fees conflict; confirm on each operator portal.** ([SMSGatewayHub 2026 guide](https://crm.smsgatewayhub.com/knowledge-base/article/dlt-registration-guide-2026-costs-process-requirements-smsgatewayhub)) [summary + secondary].
- **Who can register:** the guide lists companies, proprietorships and partnership firms; it does **not** mention NGOs, trusts or societies. **[unverified]** whether a trust or society registers as a principal entity with the same papers (likely a registration certificate, PAN and authorisation letter, as Exotel asks for trusts). Ask the NGO's SMS vendor.
- AWS's own route: DLT registration needs the organisation's PAN, TAN, GSTIN, CIN and an authorisation letter; local routes from ap-south-1/ap-south-2 only ([AWS India sender ID](https://docs.aws.amazon.com/sms-voice/latest/userguide/registrations-sms-senderid-india.html)) [read in 02]. A trust may not have GSTIN or CIN; a vendor that registers for the NGO is the practical path.
- Per-SMS: INR 0.10-0.25 on Indian aggregator routes ([MessageCentral](https://www.messagecentral.com/blog/a2p-sms-pricing-india), [SMSGatewayHub](https://crm.smsgatewayhub.com/knowledge-base/article/what-are-the-dlt-registration-charges)) [secondary, from research/03].
- Night-time: promotional headers only send 10 am-9 pm to non-DND numbers; night relief alerts must be registered as service/transactional ([SMSGatewayHub](https://www.smsgatewayhub.com/dlt-registration)) [secondary from 02]. The 2026 guide did not state sending hours.
- TRAI has a draft third amendment to the telecom commercial communications regulations under consultation (Vi's comments dated 19 Apr 2026 are on trai.gov.in), outcome **not checked** ([VIL comments](https://www.trai.gov.in/sites/default/files/2026-04/VIL%20comments%20to%20the%20TRAI%20draft%20TCCCPR%203rd%20amendment%20_%2019Apr2026.pdf)) [unverified].
- Realistic total: **2-4 weeks** if the NGO's papers are ready and a vendor does it.

---

## D. WhatsApp Business Platform

- Meta moved to **per-delivered-message pricing on 1 Jul 2025**; INR rates published. India rates widely reported: marketing INR 0.8631, utility and authentication INR 0.115 (before 18% GST) ([MyOperator](https://myoperator.com/blog/whatsapp-business-api-pricing-india-2026); [Spur](https://www.spurnow.com/en/blogs/whatsapp-business-api-pricing-explained)) [secondary]. Meta's own page says INR list rates exist and tiers apply ([Meta pricing](https://developers.facebook.com/docs/whatsapp/pricing)) [summary].
- **1,000 free service messages per business number per month** from 1 Oct 2026; beyond that, service messages are charged **except that "eligible government and eligible non-profit organizations" keep free service messages beyond the free tier through 31 Dec 2027** ([Meta pricing](https://developers.facebook.com/docs/whatsapp/pricing)) [summary]. How a non-profit becomes "eligible" was not on the page: **[unverified]**, ask the BSP.
- Inside the 24-hour window after a user messages, free-form replies are allowed; outside it, template messages only. Utility templates inside the window are **no longer free** from 1 Oct 2026 ([Meta pricing](https://developers.facebook.com/docs/whatsapp/pricing)) [summary].
- **INR billing deadline:** eligible India-based customers must have messaging accounts on INR by **31 Dec 2026**; non-INR accounts stop delivering from 1 Jan 2027; currency is fixed at creation, so create the new account in INR ([Meta pricing](https://developers.facebook.com/docs/whatsapp/pricing)) [summary]. This matters for anything created in the next two weeks.
- BSP charges: flat INR 999-9,999/month illustratively, or INR 0.10-0.30 per-message markup ([MyOperator](https://myoperator.com/blog/whatsapp-business-api-pricing-india-2026)) [secondary, illustrative].
- Business verification: vendors say 7-14 days (range 7-10 to 14), and "we cannot give an SLA, it depends on Meta". Documents must match the legal name and address exactly; no source listed what Meta accepts for a **trust or society** ([MyOperator KB](https://support.myoperator.com/portal/en/kb/articles/how-much-time-does-it-take-to-get-whatsapp-business-api-approved-2-9-2025), [WATI](https://support.wati.io/en/articles/11463208-meta-business-verification-required-documents-by-country)) [secondary]. **[unverified]** for NGOs.
- Display-name approval: minutes to a few working days ([Meta display names](https://developers.facebook.com/documentation/business-messaging/whatsapp/display-names)) [secondary].
- Before verification, a number can message a limited number of unique users per 24 hours (reported 250) ([Blueticks](https://blueticks.co/blog/whatsapp-api-without-meta-verification)) [secondary, from 02].
- Meta review of use cases: a service that lists homeless people's locations would be a sensitive case; **[inference]** keep the WhatsApp channel to volunteers and caretakers, not beneficiaries.

---

## E. USSD and operator routes

- USSD short codes are allotted by DoT to specific bodies (e.g. *99# to NPCI); access to a telco's USSD gateway is a commercial arrangement with each operator or an aggregator ([DoT short codes](https://dot.gov.in/short-codes), [TRAI consultation material](https://www.trai.gov.in/sites/default/files/2024-09/CP_Mobile_Banking_20.09.2013_0.pdf)) [secondary, dated].
- **No self-serve path for a small NGO was found. [unverified]** whether any aggregator would take an NGO for a one-city winter service. Verdict: do not plan around it; a missed-call IVR reaches the same phones.

---

## F. NGO credentials for credibility and CSR

- **NGO Darpan** (NITI Aayog): free, online, ID generated after the portal admin verifies self-declared details. Not statutory, but banks must ask for it (PMLA record-keeping amendment, 2023) and FCRA filings need it ([ngodarpan.gov.in](https://ngodarpan.gov.in), [NITI Aayog Voluntary Action Cell](https://www.niti.gov.in/divisions/cell/voluntary-action-cell), [Razorpay explainer](https://razorpay.com/learn/what-is-darpan-registration/)) [secondary].
- **CSR-1** (MCA): since 1 Apr 2021 an NGO, trust or Section 8 company must register to receive CSR funds. Needs **12A and 80G** (or 10(23C) exemption). An independent NGO needs a **3-year track record** in similar activities; entities set up by the company or government do not. Since 14 Jul 2025 it is a web form on MCA21, signed by the entity and **verified by a practising CA/CS/CMA**. From 1 Apr 2026 the Income-tax Act, 2025 renumbers these as sections 332 and 354; existing registrations continue. MCA published a draft Second Amendment to the CSR Policy Rules (notice dated 11 Nov 2026, comments to 11 Dec 2026), **not yet law** ([CalcGuru summary](https://calcguru.in/csr-1-registration-ngo/); [Cleartax](https://cleartax.in/s/form-csr-1)) [summary + secondary]. Darpan ID is **not** a CSR-1 requirement.
- **FCRA:** only relevant if the NGO takes **foreign contributions**; Darpan ID is needed for FCRA services ([secondary above](https://razorpay.com/learn/what-is-darpan-registration/)). Whether foreign-funded cloud credits or a foreign donor to the author count is a question for the NGO's CA. **[unverified]**.
- 80G receipts cover cash/online donations, not goods; the app never holds money (research/03 B4, 08).
- Companies Act Schedule VII allows CSR for "eradicating hunger, poverty" and "disaster management, including relief" ([ICSI](https://e-book.icsi.edu/Actpagedisplay.aspx?PAGENAME=17923)) [from 03].

---

## G. DPDP Act 2023 and Rules 2025

Sources: [Taxmann analysis](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/) [summary]; [SCC Online](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/) [summary]; PIB backgrounder ([PRID 2190655](https://pib.gov.in/PressReleasePage.aspx?PRID=2190655)) returned HTTP 403 and was **not read**.

- Rules notified **13 Nov 2025**. In force at once: Board provisions and Rules 1, 2, 17-21. Consent Manager registration after 12 months (Nov 2026). **Rules 3, 5-16, 22, 23, i.e. notice, security, breach, erasure, children, come into force 18 months after publication, about 13 May 2027** ([Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/), [SCC Online](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/)). The Winter Action Plan ends 15 Mar 2027, so a pilot this winter precedes the binding date; we should behave as if it already applies.
- **Notice (Rule 3):** clear, separate from other text, plain language, describes the data and purpose, gives the fiduciary's **contact details**, and how to withdraw consent and complain ([SCC Online](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/)).
- **Breach (Rule 7):** tell the Board "without delay", then a **detailed update within 72 hours**; tell each affected person "without delay" ([Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)).
- **Logs (Rules 6, 8):** logs and associated personal data kept for **at least one year** ([Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)).
- **Erasure:** when consent is withdrawn or the purpose ends, unless law requires retention; 48 hours' notice before erasure is cited for certain large platforms (Third Schedule) ([Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)).
- **Children (s.9, Rule 10):** verifiable parental consent before processing a child's personal data; tracking and behavioural monitoring restricted. Rule 12 / Fourth Schedule exemptions cover healthcare establishments, educational institutions and certain purposes (e.g. government subsidy or service delivery); **an NGO supplier like Blanket Run is not listed** ([Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)).
- **Penalties:** up to INR 250 crore for failing reasonable security safeguards; up to INR 200 crore for failing to notify a breach ([Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)). These are maximums for the Board to set; a student pilot is not the target, but the duty is real.
- **Significant Data Fiduciaries** (DPIA and audit every 12 months, India-based DPO) are designated by the government; we are not one ([Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)).
- **No small-entity or NGO exemption was found in these sources.** The Act has a power to relax obligations for classes such as start-ups; **[unverified]** whether it has been used. "Small data fiduciary" is not a category I could confirm.
- **Legitimate uses** (emergencies, disasters) as a ground for processing: from research/03 ([Spice Route Legal](https://spiceroutelegal.com/blog/digital-personal-data-protection-act-dpdpa-2023-a-guide-to-certain-legitimate-uses/)); **do not rely on it** for routine logistics. Use consent for volunteers and caretakers.
- Cross-border transfer: the app runs in Sydney and sends caretaker text to Bedrock in us-east-1. **[unverified]** against Section 16 and any restricted-country notification; disclose it in the notice and ask counsel.

Why counts-only helps [inference, consistent with research/03 C4]: it keeps beneficiaries outside "personal data" for most purposes, leaving volunteer and caretaker contact details as the regulated set. It stops helping the moment we add a phone-based channel (missed calls, SMS, WhatsApp), because the sender's number is personal data.

---

## H. AWS: account, region, quotas, backups, monitoring

- **Current deployment (from the repo's README "Known limits" and DEPLOYED.md):** a project-style account whose Region is fixed to ap-southeast-2 (Sydney) from the contact address; Transcribe blocked by an organisation-level SCP; Lambda concurrency 10; SES sandbox; no WAF/CloudFront; Bedrock called in us-east-1; `budgetEmail` unset, so the budget and DLQ alarm email are not wired; Telegram token placeholder. PITR and deletion protection are already on in the CDK stack (`infra/lib/blanket-run-stack.ts`).
- **SES production access** is **per Region**; requests are reviewed by AWS with no published turnaround. Community reports range from hours to several days, and some ap-south-1 cases open for days or weeks; denials give no reason ([AWS SES docs](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html), [re:Post thread](https://www.repost.aws/questions/QUN1AI-l5IScS6R7zoEsvTsA/ses-production-access-request-no-response-on-case-after-3-days-all-requested-info-already-provided)) [secondary]. Plan for a week and keep admin-created accounts as the fallback.
- **Transcribe:** Hindi (`hi-IN`) is supported for batch and streaming ([Transcribe supported languages](https://docs.aws.amazon.com/transcribe/latest/dg/supported-languages.html)) [read]. Availability in ap-south-1 specifically was **not confirmed** on that page. [unverified]
- **Bedrock in Mumbai:** the model-availability page indicates Nova Lite and Nova Micro are available in ap-south-1 **only through geographic cross-Region inference** (not in-Region), Nova 2 Lite through global inference, and a Claude Haiku model through geo and global ([Bedrock regional availability](https://docs.aws.amazon.com/bedrock/latest/userguide/models-region-compatibility.html)) [summary of a very long page; verify in the console]. **This contradicts research/03's "in-region Nova Lite v1 in Mumbai"**, so the claim "prompts never leave India" is not safe. Cross-Region inference may process in another Region.
- **DynamoDB PITR:** continuous backup, recovery window 1-35 days, **restores always create a new table**, priced by table size independent of the window ([AWS docs](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/PointInTimeRecovery_Howitworks.html)) [read]. A deleted table with PITR leaves a 35-day system backup (same page).
- **Alarm to a phone:** SNS SMS to India needs DLT registration like any other SMS (my understanding, **[unverified]**; the AWS India SNS page returned no body text). Use a free channel instead: alarm -> SNS -> Lambda -> Telegram message to the owner [inference].
- Cost model: research/03 B3 (AWS Price List, 18 Dec 2026): about USD 31 a month for 50 shelters, 500 volunteers, 20,000 messages in Mumbai with Nova 2 Lite; about USD 18 with Nova Lite v1; SMS adds roughly USD 23 for 10,000 alerts at INR 0.2. Those figures assume Mumbai prices and in-Region Nova Lite; the Bedrock finding above weakens the second assumption.

---

## I. What I could not find

1. A published DUSIB route for a new NGO to be recognised, an MoU template, or "adopt a shelter" scheme.
2. A primary DUSIB Winter Action Plan 2026-27 document (only press reports).
3. Any Delhi Police policy on NGO night distribution or volunteer registration.
4. India-specific per-minute and number-rental prices from Exotel, MyOperator, Knowlarity or Gram Vaani for a missed-call IVR.
5. Whether a trust or society can register on DLT and with Meta business verification, and which documents are accepted.
6. How a non-profit qualifies for WhatsApp's free service messages beyond the monthly tier.
7. A USSD route for a small non-government organisation.
8. The text of the DPDP Rules themselves (only commentary); any small-entity relief; PIB backgrounder (403).
9. Transcribe availability in ap-south-1; verified in-Region Bedrock models in Mumbai.
10. Whether 14461 and the WhatsApp number in the 2023 SOP work today.
