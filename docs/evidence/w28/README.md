# W-28 evidence

Screenshots at 375 x 812 (iPhone size), taken 2026-12-14 on the dev server with the same test data as W-21: three past Push workouts on 23 Nov, 30 Nov and 7 Dec. Bench press 4 × 6–8 was done at 185 lb (8, 8, 7, 7), then 190 lb (8, 8, 8, 7), then 190 lb (8, 8, 8, 8), with no effort ratings. Today (14 Dec) a Push workout is started.

| File | Shows | Requirement |
|---|---|---|
| card-use-before-light.jpg | Standard. Bench press says "Today: try 195 lb" with a **Use 195 lb** button; rows still show last time's 190 lb. The five other cards show no advice line (under W-21 each had one) | R-06.9, R-06.10, R-06.11, Use button |
| card-use-after-light.jpg | After one tap on Use 195 lb: all four unlogged rows show 195 lb, and the button has gone | Use button |
| settings-standard-light.jpg | Settings → Progression advice: Off / Conservative / **Standard** / Aggressive with what Standard means, and Smallest weight jump 5 lb / 2.5 lb | Setting |
| history-on-track-light.jpg | Conservative. Bench press History: "On track: top of the range at 190 lb (1 of 2 sessions). One more like it, then add weight." and the forecast "Estimated 1-rep max about 241 lb; +3 lb a week" (no 4-weeks-ahead: only 3 sessions) | R-06.9, R-06.10, forecast |
| card-reset-range-light.jpg | Aggressive (a stall after 2 sessions). Incline dumbbell press, stuck at 60 lb × 10, 9, 8 twice: "Today: reset to 50–52.5 lb and build back" in amber, with Use 52.5 lb, the top of the range: the behaviour when the reset became a range. Superseded the same day: Use now fills 50 lb (next row) | R-06.12 |
| card-use-reset-50-light.jpg | After tapping Use on that reset: the three incline rows show 50 lb, the nearest multiple of 5 within or below 50–52.5 lb (Taylor, 2026-12-14) | Use button |
| settings-off-dark.jpg | Off, in dark mode: "No advice. The 1-rep max forecast stays on History." | Setting |

Seen in the browser but not captured:

- On Conservative, the workout's bench card showed no line at all (30 Nov's last set was 7 reps, so only 7 Dec counts: 1 of 2).
- On Off, Bench press History showed only the forecast line, no advice.
- The setting was put back to Standard afterwards.

Found and fixed while taking these: under Off, the setting's caption still said a reset is suggested after a stall. It now says that only for the three levels that give advice.

## The riskiest assumption, on Taylor's backup (2026-12-14)

Taylor's backup of 14 Dec (not committed: it holds personal data) was loaded into a test database and every weight exercise run through the rule at Standard: 26 exercises, 46 sessions.

- Warm-ups, top sets and back-offs were told apart correctly in 25 of 26. Examples: lat pulldown 100 then 3 × 120 judged on the three 120s; cable fly 35 then 2 × 30 judged on the 35 top set; bench 95 then 3 × 105 judged on the 105s.
- One questionable: squat on 2 Dec, 3 × 10 at 135 then one 155 × 10 at effort 9. The last, heavier set was judged as a top set, so the advice is "Next: 165 lb". About 4% of exercises, under the spec's stop line of 1 in 10.
- It also showed a wording bug, now fixed: with a big jump ahead (most cable exercises at a 5 lb jump), History said "Aim for 22" on face pulls at 15 reps in a 15-20 range. It now aims for the top of the range (20) first. Cards were not affected (they are quiet on a hold).
- Plan data to look at: Kettlebell plank pull through is logged as weight × reps, but its plan slot's range is 45-60 (seconds), so History says "Aim for 60".
