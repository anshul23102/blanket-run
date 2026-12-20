# How a request gets its priority, and how a run is chosen

Code decides. No AI is in any of this (`core/src/rank.ts`; tests in `core/test/rank.test.ts`). The Needs page shows the score and the reason next to every request.

## The priority score (0 to 100)
A request's score is the sum of five parts. A closed request scores 0.

| Part | Points |
|---|---|
| How cold tonight is (IMD level) | normal 10 · cold 25 · cold wave 40 · severe cold wave 55 |
| How much is still missing | +1 for every 2 items not yet delivered, at most +20 |
| Women or children are there (a flag on the request, or a women's, children's or family shelter) | +10 |
| Elderly people are there | +8 |
| Wet night (rain, or damp bedding) | +7 |

The most a request can score is 55 + 20 + 10 + 8 + 7 = 100. The score is rounded to a whole number.

Example: a cold wave night (40), 39 items still missing (19.5), women and children present (10) and a wet night (7) is 76.5, shown as 77. That is why the Needs page can say "Cold wave · 39 items missing · women and children" beside "Score 77 of 100".

## Which run is proposed
- One run per request and item, from the best collection point that has that item. "Best" is the nearest point that can cover the whole remaining count. If none can, it is the point with the most stock (the nearest on a tie).
- The quantity is never more than the point's stock or the request's remaining count.
- Hot tea and hot meals are never proposed from a point more than 5 km from the shelter, because the food would arrive cold. Another point within 5 km is used if there is one; otherwise no run is proposed.
- Shelters with no published location (200 of the 383 DUSIB listings) get no proposed runs; their requests still appear on the Needs page.
- Runs are sorted by priority (high first), then by distance. On a night that is not "normal", a small bonus orders item groups for the same need: food +4 (nobody serves food after 9:30 PM), warmth +3, children +3, hygiene +0. The bonus only changes the order, never the score shown. A hygiene run never jumps a whole request ahead.

## What a request can never do
A request that asks for more than a shelter's beds plus tonight's count is flagged for a coordinator to review (`core/src/capacity.ts`); it is not silently ranked first.

## Why plain rules
A coordinator, a volunteer and a judge can read this page and predict the ranking. Every number is traceable. If the rules are wrong for a real winter, they are one file to change.
