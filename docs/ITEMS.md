# The item catalogue

Seventeen winter-survival items in four groups. The single source of truth is [`core/src/items.ts`](../core/src/items.ts) (`ITEM_META`). The API, the Telegram bot and the web app all read from it, so adding an item means adding one row there and one row here.

The original six ids (`blanket`, `ground_sheet`, `jacket_adult`, `jacket_child`, `socks`, `cap`) never change, because the live database stores them.

## The 17 items

"Hold" is how long a volunteer's claim keeps the stock before it returns to the pool. Perishable items hold 20 minutes. Everything else holds 45 minutes (the server variable `CLAIM_HOLD_MINUTES` overrides that 45, for tests of expiry; it never changes the 20 for tea and food). Research file numbers refer to `docs/research/`.

| id | Group | Hindi | English | Unit | Perishable | Hold | Why it is on the list |
|---|---|---|---|---|---|---|---|
| `blanket` | Warmth | कंबल | Blanket | pieces | no | 45 min | The core of the problem. Brawls "over an extra blanket" in the subway ([01](research/01-ground-reality.md)). |
| `ground_sheet` | Warmth | दरी | Ground sheet | pieces | no | 45 min | The cold rises from the floor; shelters have no cots ([11](research/11-ground-reality-deep.md), Uttam Nagar); CHD says blankets give no insulation from the ground ([06](research/06-ngo-operations.md)). |
| `jacket_adult` | Warmth | बड़ों की जैकेट | Adult jacket | pieces | no | 45 min | In the recommended catalogue, in adult sizes ([01](research/01-ground-reality.md)). |
| `socks` | Warmth | मोज़े | Socks | pieces (pairs) | no | 45 min | In the recommended catalogue ([01](research/01-ground-reality.md)); Goonj and "6 Weeks of Warmth" both hand them out ([06](research/06-ngo-operations.md)). |
| `cap` | Warmth | टोपी | Woollen cap | pieces | no | 45 min | Same as socks. |
| `shawl` | Warmth | शॉल या चादर | Shawl or chadar | pieces | no | 45 min | Light, washable, easy to carry; Goonj and "6 Weeks of Warmth" list shawls first ([06](research/06-ngo-operations.md)). Also covers a plain chadar, which is easier to wash than a blanket (lice and bedbugs, [11](research/11-ground-reality-deep.md)). |
| `gloves` | Warmth | दस्ताने | Gloves | pieces (pairs) | no | 45 min | Goonj lists gloves ([06](research/06-ngo-operations.md)). Hands are the first thing to go numb, and people sleeping outside cannot tuck them in. |
| `sleeping_bag` | Warmth | स्लीपिंग बैग | Sleeping bag | pieces | no | 45 min | CHD (Project SleepWell) switched from blankets to sleeping bags: lighter, no wind gap, insulates from below, stays out of the dew ([06](research/06-ngo-operations.md)). |
| `sweater` | Warmth | स्वेटर | Sweater | pieces | no | 45 min | Asked for by name by caretakers and NGOs ([06](research/06-ngo-operations.md)). Any age. A jacket is a separate item. |
| `jacket_child` | Children | बच्चों की जैकेट | Child's jacket | pieces | no | 45 min | Needs come in child and adult sizes ([01](research/01-ground-reality.md)). |
| `child_blanket` | Children | बच्चों का कंबल | Child's blanket | pieces | no | 45 min | Women with children stay awake to guard them and sleep with the child in the open ([11](research/11-ground-reality-deep.md)); an adult blanket is too heavy and too big. |
| `hot_tea` | Food and drink | गरम चाय | Hot tea | servings (cups) | **yes** | **20 min** | Government food stops at 9:30 PM, so from 21:30 to 06:00 there is none; hot tea or food runs late at night are the highest-value thing a volunteer can add ([11](research/11-ground-reality-deep.md)). "Hot tea and food count as relief items" ([01](research/01-ground-reality.md)). |
| `hot_meal` | Food and drink | गरम खाना | Hot meal | servings (plates) | **yes** | **20 min** | Same window as tea. People who sleep outside a shelter do not get shelter meals ([11](research/11-ground-reality-deep.md)). Hospital attendants (patients' families around AIIMS, Safdarjung, RML and LNJP) have no kitchen ([01](research/01-ground-reality.md), [11](research/11-ground-reality-deep.md)). |
| `biscuits` | Food and drink | बिस्कुट | Biscuits | packs | no | 45 min | The shelf-stable food: a volunteer can carry it from a point that has no kitchen, and it keeps if the claim is late. |
| `mask` | Hygiene and health | मास्क | Mask | packs | no | 45 min | Active TB was found in 85 per 1,000 homeless adults at Yamuna Pushta and Mansarovar Park; masks are advised for volunteers in closed spaces ([11](research/11-ground-reality-deep.md)). The air-quality feed also marks poor-air nights as mask nights. |
| `sanitary_pads` | Hygiene and health | सैनिटरी पैड | Sanitary pads | packs | no | 45 min | "A sanitary kit for women" is in the recommended catalogue ([01](research/01-ground-reality.md)). Homeless women have no private place on the street ([11](research/11-ground-reality-deep.md)); we count packs, not single pads. This is an inference: no Delhi source names pads directly. |
| `soap` | Hygiene and health | साबुन | Soap | pieces | no | 45 min | Residents report lice, bedbugs and unwashed blankets ([11](research/11-ground-reality-deep.md)); hygiene is a stated gap ([01](research/01-ground-reality.md)). |

Counts: Warmth 9, Food and drink 3, Hygiene and health 3, Children 2 (the group of `jacket_child` and `child_blanket`). Total 17.

## Rules that follow from the table

- **Claim size.** One claim takes at most 50 pieces or packs, and at most 200 servings of tea or food (a bhandara-sized pot; the cap is ours, not a sourced figure). The API enforces this per item.
- **Hold.** Tea and meals hold 20 minutes, because food nobody collects goes cold. When the hold ends the stock and the need go back (same rule as every claim).
- **Ranking.** On any night that is not "normal", food runs sort 4 points ahead, warmth and children 3, hygiene 0 (see the header of [`core/src/rank.ts`](../core/src/rank.ts)). The priority shown on a run is still the need's, so the documented weights do not change. A tea or meal run is never ranked from a collection point more than 5 km from the shelter.
- **Counts only.** Coverage and delivery records keep counts and nothing about people, for every item.
- **Telegram.** A bare item word with no number ("chai chahiye") gets a follow-up ("गरम चाय के कितने कप चाहिए?"). A count of people ("50 log") is never used as an item count.
- **Sweater or jacket.** The word "sweater" is always `sweater`, whatever the age. A jacket is `jacket_adult` unless it is for children (`jacket_child`).
- **Old data.** The six original ids and every stored claim keep working. The open-data district CSV gains 11 columns on the right; the first seven columns are unchanged.

## Not included, and why

| Not included | Why |
|---|---|
| **Medicines, ORS, first aid** | A wrong medicine is dangerous, and we cannot check a donor's stock. People with symptoms are routed to 102, 112 and the free TB and health services in the Help screen, not given pills by a stranger. |
| **Cash or money** | It needs payments and fraud checks, and it makes volunteers a target. Blanket Run moves goods and counts. |
| **Sofas, furniture, housewarming goods, general clothes** | Off the problem. The app is for a night in a cold wave; a wider list lowers the focus judges score and slows the volunteer's screen. |
| **Shoes, boots, mufflers, sarees** (Goonj lists them, [06](research/06-ngo-operations.md)) | Sizing and fit make them hard to hand out in the dark, and they do not stop a night from being fatal. A later catalogue can add them. |
| **Braziers, heaters, fire** | Braziers in closed rooms killed 15 people in Delhi in January 2024 ([01](research/01-ground-reality.md)). The app warns against them; it never asks for them. |
| **Alcohol** | Not relief ([01](research/01-ground-reality.md)). |
| **Water, ORS packets** | Not a cold-night item here; potable water is a shelter-management gap, not a donor run. |
| **Anything typed in free text** | Privacy and abuse. A free-text field is how names, phone numbers and insults get into a public board. Items are chosen from the list, in the app and in the bot. |
