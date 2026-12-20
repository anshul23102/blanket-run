# 18. Directory of government bodies, helplines and NGOs (draft)

Checked 19 Dec 2026 by R3. Data: `data/directory.draft.json` (48 entries; schema id, nameEn, nameHi, category, services[], phone, whatsapp, hours, districts[], sourceUrl, status, checkedOn, note, alwaysShow). Not wired into the app.

Status meaning: **verified** = I read the number on an official page today; **secondary** = search snippet, news, aggregator, or tested earlier (note 08) but not re-read today; **unverified** = could not confirm. Null = nothing found. No number was invented; the ones I half-remembered (NCW 7827170170/14490, DDMA 1077, AIDS 1097, MCD) are not stored as facts.

## Pages read directly today
delhishelterboard.in (14461, WhatsApp 9871013284, Rain Basera missed call 8826400500), delhipolice.gov.in/telephonedirectory (112, PCR landlines 011-27491106/27491115, 1091, 1291, 1064, 1930), cats.delhi.gov.in (102, four 72910000xx lines), dcw.delhi.gov.in, dcpcr.delhi.gov.in, ddma.delhi.gov.in. Failed: dslsa.org (TLS error), ncw.nic.in (timeout), DUSIB contact page (404). Everything else comes from web-search summaries and should be re-read by a person.

## The 12 entries the app should always show (ranked)
1. **112** ERSS, police/fire/ambulance, 24x7. verified.
2. **102** CATS ambulance, 24x7 (alt lines 7291000071/78/93/94). verified. See conflict C1.
3. **DUSIB 14461** + WhatsApp 9871013284, rescue and bed. verified. Nightly staffing unconfirmed.
4. **DUSIB landlines 011-23378789 / 011-23370560**, always beside 14461, labelled unverified. secondary.
5. **1098 Childline**. verified.
6. **1091** Delhi Police women. verified.
7. **181** Women helpline. verified (PIB).
8. **101** Fire (smoke or angithi in closed rooms: open air first, then 112). verified via DFS charter.
9. **14416 Tele-MANAS**, 24x7. verified (PIB).
10. **14567 Elderline** (Delhi social welfare; HelpAge runs the call centre; includes rescue of homeless elders). verified.
11. **1291** Delhi Police senior citizens. verified.
12. **Atal Canteen** (Rs 5 meals, DUSIB) as a food lead, with a "confirm hours at the counter" label. secondary. It is the only non-phone entry in the 12, and the only one that is not verified; swap for DSLSA 1516 if the team wants phone-only.

## Show on a secondary screen, with an "unverified" label
DSLSA 1516 / 15100 (hours conflict C5), TB helpline 1800-11-6666 (national), CM Jan Sunwai 1902, Bangla Sahib langar, Goonj centres, Robin Hood Army, Delhi Police station finder (portal only), Himmat Plus, DCW office (011-20841044, weekdays 09:30-18:00, not an emergency line), DCPCR office, DJB 1916 (no WhatsApp), DTC control room, DUSIB rescue-teams note (via 14461), SACHET and IMD (feeds, not phone).

## Hide until verified
- **100** and **1090** (not on the police directory page), **1099** and **108** (not on the CATS site), **1076** (allotment only), **14446** vs 1800-599-0019 de-addiction, **MCD 155305** (aggregators only, users report no answer), **NCW** (site down, no number), **Delhi SACS** (no source), **SPYM**, **Hand in Hand India** (no data found), **Aashray Adhikar Abhiyan** phones (old PDF), **DUSIB SMAs** (no source), **1930** and **1064** (verified but off-topic; keep out of the main list), **DDMA control room** (page shows no number; 1077 not confirmed).

## Conflicts found
- **C1 Ambulance 102 / 1099 / 108.** cats.delhi.gov.in says 102 and the four 72910000xx lines; no 1099, no 108. Delhi Traffic Police and a Delhi govt emergency list show CATS as 1099 beside ambulance 102; a CM-related report names 108. Decision: show 102 only; hide 1099 and 108.
- **C2 CM grievance 1902 vs 1076.** Portal lists 1902; DoT allotted 1076 in Dec 2021. Show 1902 only.
- **C3 DJB WhatsApp.** Official contact page 8383068300 vs DJB 2026 PDF and a third party 9650291021. Show neither; keep 1916.
- **C4 Atal Canteen hours.** Most reports: lunch 11:30-14:00, dinner 18:30-21:00; Vikaspedia: lunch 11:00-16:00, dinner 18:30-21:30; ThePrint says hours were revised at a DUSIB board meeting (new times not seen). Show "confirm at the counter".
- **C5 DSLSA hours.** Site snippet 24x7; older page 10:00-17:00. Number set (1516, 15100, 9870101337) is consistent across sources.
- **C6 De-addiction helpline.** 14446 (news) vs 1800-599-0019 (private rehab page). Hide both.
- **C7 DCW and 181.** The DCW page does not list 181 or 011-23379181; 181 is verified through PIB (MWCD) instead. DCW lists 011-20841044 and a WhatsApp for written complaints only.
- **C8 DUSIB landlines.** Reported in news and an image-only circular, but not on the DUSIB home page text. Keep labelled unverified.
- **C9 Atal Canteen operator history.** Atal Canteens replaced Jan Ahaar (news); data/food-points.json may still mention older names.
- **C10 DDMA.** Page read shows only the address, no control room line.

## Gaps and next steps
Per-district DUSIB or SMA contacts, the rescue-team roster, per-station police numbers, beat officers, the Atal Canteen site list with current hours, mohalla clinic list and the DDMA telephone directory PDF were not obtained. A person should ring 14461 and ask for the circular of 14 Nov 2025 and the SMA list; ask CATS about 1099; and read the DSLSA site from a machine with a working certificate store.

Privacy: shelter caretaker names and phones on the occupancy page are deliberately not stored.
