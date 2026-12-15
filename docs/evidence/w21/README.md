# W-21 evidence

Screenshots at 375 x 812 (iPhone size), taken 2026-12-14 on the dev server with test data. The test data has three past Push workouts on 23 Nov, 30 Nov and 7 Dec. Bench press 4 × 6–8 was done at 185 lb (8, 8, 7, 7), then 190 lb (8, 8, 8, 7), then 190 lb (8, 8, 8, 8). Incline dumbbell press 3 × 8–10 was done at 55 lb, then twice at 60 lb, each time 10, 9, 8. Today (14 Dec) a Push workout is started.

| File | Shows | Requirement |
|---|---|---|
| card-today-light.jpg | The logging card before any set: "Today: try 195 lb" in green under Bench press's targets (ready last time) | R-06.5, R-06.6, R-06.7 (card line) |
| card-next-time-light.jpg | After the four target sets were ticked at 190 lb, Bench press folded. Its one-line summary now reads "Next time: try 195 lb", with no other step. Incline's card says "Today: 60 lb × 10 on every set" (not yet) | R-06.8 |
| card-folded-dark.jpg | The same in dark mode | R-06.7 (card line) |
| history-ready-light.jpg | Bench press History: the "Next time" panel above the records says "Ready to add weight: 8, 8, 8, 8 at 190 lb last time. Next: 195 lb." The forecast says "Estimated 1-rep max now about 245 lb; in 4 weeks about 258 lb (+3 lb a week)" | R-06.5, R-06.6, R-06.7 |
| group-folded-dark.jpg | A finished superset (Machine fly and Cable lateral raise, 3 rounds) folded to one line. Each weight member keeps its advice: "Machine fly: Next time: try 105 lb" (ready) and "Cable lateral raise: Next time: 15 lb × 15 on every set" (not yet). Added after the review | R-06.8 |
| history-not-yet-dark.jpg | Incline dumbbell press History: "Not yet: 60 lb × 10 on every set, then add weight. Last time 10, 9, 8." and its forecast | R-06.5, R-06.6, R-06.7 |

Found and fixed while taking these:

- A finished exercise folds to one line (W-17), which hid the "Next time" line just when it appeared. The folded line now carries the advice. The review found the same gap on a folded superset or circuit; its line now lists each weight member's advice by name.
- The card's line sat in the narrow column beside History and Swap and broke onto two lines. It now has its own row under the card's heading.

Seen in the browser but not captured: the line changed from "Today" to "Next time" right after the fourth set was ticked, with no reload. `src/db/progression.ts` reads only the local database and makes no network call (it contains no `fetch` or URL).

The forecast's "now" is the trend line's value today, so it can sit above the best single set. Incline shows "now about 84 lb" with a best of 80 lb, because the trend rose and the last workout was a week ago. This follows answer 3 of the spec.

Not verified: anything on the iPhone, and airplane mode (acceptance step 4).
