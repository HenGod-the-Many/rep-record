# W-23 evidence

Screenshots at 375 x 812 (iPhone size), taken 2026-12-14 on the dev server with test data. Three past Push workouts (23 Nov, 30 Nov, 7 Dec), each with its time set by hand to 62 min. Runs of 30 min (25 Nov), 45 min (2 Dec), 25 and 35 min (9 and 10 Dec) and 25 min today. A 30-minute Kettlebell session on 12 Dec.

| File | Shows | Requirement |
|---|---|---|
| balance-light.jpg | Progress → Balance: "This week: Strength 0 min · Cardio 25 min · 100% cardio". Eight weekly bars from Mon 26 Oct to this week, strength (orange) below cardio (grey). The week of 7 Dec is 92 strength (62 Push + 30 Kettlebell) and 60 cardio. "Overall: Strength 4 h · Cardio 3 h · 43% cardio" | R-19.1, R-19.2, R-19.3 |
| balance-dark.jpg | The same in dark mode, after a 20-minute run and a 30-minute Kettlebell session were added today: "Strength 30 min · Cardio 45 min · 60% cardio" | R-19.1, R-19.2, R-19.4 |

Checked in the browser, not captured:

- Home's minutes this week read 25, and Balance read 0 strength + 25 cardio.
- With the Balance section on screen, a 20-minute run was logged and finished. The line changed from "Cardio 25 min" to "Cardio 45 min" with no reload (R-19.4).
- `src/db/balance.ts` reads only the local database and makes no network call.

Not shown on screen: the empty state ("No workouts yet"). Not verified: anything on the iPhone.
