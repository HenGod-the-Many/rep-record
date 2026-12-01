# W-27 evidence

Screenshots at 375 x 812 (iPhone size), taken 2026-12-01 on the dev server. The browser held test data saved by the previous build (data version 7), so opening it ran the version 8 upgrade. These screens show that upgrade's result, not a new install. The new-install path is covered by `src/db/general.test.ts`.

| File | Shows | Requirement |
|---|---|---|
| library-workouts.jpg | Library → Workouts: "Calisthenics (general)" and "Kettlebell (general)" next to the five original workouts, each "1 exercise · about 32 min" | R-18.2, R-18.4 |
| calisthenics-workout.jpg | Calisthenics (general): one entry, Calisthenics, 30 min target. The Warm-up picker lists both new warm-ups | R-18.2, R-18.3 |
| library-warmups.jpg | Library → Warm-ups: Calisthenics warm-up (7 moves) and Kettlebell warm-up (6 moves) | R-18.3 |
| kettlebell-warmup-moves.jpg | Kettlebell warm-up's moves, in order, with reps or seconds | R-18.3 |
| kettlebell-started.jpg | Kettlebell (general) started from today: target 30 min, minutes box at 30, one tick | R-18.1, R-18.2 |
| home-minutes-45.png | After the tick and Finish: Home's "This week" minutes went from 15 to 45 | R-18.1 |

Seen in the browser but not captured: after the tick, the stopped workout timer read 0:03, the clock time between Start and the tick. This is the W-25 rule for every typed-in activity (Run too). The timer shows clock time, and minutes exercised counts the longer of the clock time and the typed duration. If Taylor exercises for 30 minutes and then ticks, both read about 30.
