# Queue

The work, in order. A worker takes the first Ready item whose dependencies are
finished. Workers change only the Status column, the Notes of an item they
block, and the Delivered list. Requirement status lives in
[requirements.md](requirements.md).

Taylor accepts everything released unless Taylor gives feedback on it
([decision 0009](decisions/0009-accepted-unless-feedback.md), 2026-12-17). There
are no acceptance scripts to run: feedback on a released item becomes a fix.

## Housekeeping for a local session

Things a cloud session could not do. A Claude session on Taylor's PC should do
these, then delete each line.

- **Delete merged branches on GitHub** (cloud sessions may not delete branches;
  each one's pull request is merged, checked 2026-12-17):
  `claude/exciting-keller-5r9nu1` (#101 and later), `docs/v0.11.0-released`
  (#80), `feature/stair-climber` (#82), `feature/w06-logging` (#10),
  `fix/gear-and-tabbar` (#78), `fix/prefill-after-failure` (#76).
  `git push origin --delete <branch>` for each; check first that no open pull
  request uses it.
- **Push the `v0.14.0`, `v0.15.0` and `v0.16.0` tags** (cloud sessions may not push
  tags). The release merges on `main` are `9ccf167` (#104), `75487b1` (#109) and
  `937701b` (#111):
  `git fetch origin && git tag -a v0.14.0 -m "W-30 sick and rest days; accepted-unless-feedback (decision 0009)" 9ccf167 && git push origin v0.14.0`, then
  `git tag -a v0.15.0 -m "New look, one set at a time, colour choice, rest timer and everyday workout features" 75487b1 && git push origin v0.15.0`, then
  `git tag -a v0.16.0 -m "Warm-ups and cool-downs that fit the day, stretches, 288 exercises, skills, quieter backup reminder" 937701b && git push origin v0.16.0`.
- **Turn on the commit hook on the PC** if it isn't:
  `git config core.hooksPath` should print `.githooks`; if not, run
  `git config core.hooksPath .githooks` (Taylor OK'd this 2026-12-17).

## Status words

| Status | Meaning | Who sets it |
|---|---|---|
| Not ready | No approved spec yet | Whoever adds the item |
| Ready | Spec approved and cleared to run | Owner |
| In progress | A worker has claimed it | Worker |
| Awaiting owner | Built, checked and reviewed; waits for the next release | Worker |
| Accepted | Released with no problem raised by Taylor (decision 0009) | Worker, at release |
| Blocked | Stopped; the reason is in Notes and the journal | Worker |

## Items

| Order | Id | Item | Satisfies | Spec | Depends on | Can run alongside | Status | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | W-01 | Walking skeleton: app shell, data model, storage, seed data, `npm run check` | R-01.1, R-02.2, R-03.2 | [W-01](specs/W-01-skeleton.md) | none | no | Accepted | Taylor said "Yes, start" for brief steps 1–2 on 2026-11-08 |
| 2 | W-02 | Spike: deploy to GitHub Pages, install on iPhone, check offline and 8-day persistence | R-08.1, R-08.2 (risk) | not yet | W-01; release v0.1.0 (Taylor's OK) | no | Not ready | Result only Taylor can observe |
| 3 | W-03 | Exercise library: list, search, create, edit, archive/restore | R-01.2, R-01.3, R-01.4 | [W-03/W-04](specs/W-03-W-04-library-and-plans.md) | W-01 | no | Accepted | Brief step 2 |
| 4 | W-04 | Plan builder: create, reorder, targets, alternates, duplicate, permanent swap | R-02.1, R-02.3, R-02.4, R-04.2 | [W-03/W-04](specs/W-03-W-04-library-and-plans.md) | W-03 | no | Accepted | Brief step 2 |
| 5 | W-05 | Splits with a cycle, several timed workouts per day, schedules, calendar, single-date overrides, Today | R-03.1, R-03.3–R-03.7, R-04.1 | [W-05/W-14](specs/W-05-splits-schedules-today.md) | W-04 | no | Accepted | Spec approved by Taylor 2026-11-18; PR #4 merged to dev |
| 5b | W-14 | Rescheduling: move within the week, move all future, quick day edits, edit one date and keep changes | R-04.4–R-04.9 | [W-05/W-14](specs/W-05-splits-schedules-today.md) | W-05 | no | Accepted | Spec approved by Taylor 2026-11-18; PR #4 merged to dev |
| 6 | W-06 | Logging screen: pre-fill, one-tap sets, difficulty 1–10 per set, mid-set weight changes, session-only swap, units setting | R-04.3, R-05.1–R-05.10 | [W-06](specs/W-06-logging.md) | W-14 | no | Accepted | Spec approved by Taylor 2026-11-18 with changes; built 2026-11-19 |
| 7 | W-07 | JSON export and import | R-08.3, R-08.4 | [W-07](specs/W-07-export-import.md) | W-06 | no | Accepted | Spec approved 2026-11-20 by Claude on Taylor's say-so; answers in the spec |
| 8 | W-08 | Exercise history, PRs, estimated 1RM, chart | R-06.1–R-06.4 | [W-08](specs/W-08-history-prs.md) | W-06 | no | Accepted | Spec approved 2026-11-20 by Claude on Taylor's say-so; answers in the spec |
| 9 | W-09 | Journal: session notes and day notes | R-07.1, R-07.2 | [W-09](specs/W-09-journal.md) | W-06 | no | Accepted | Spec approved 2026-11-20 by Claude on Taylor's say-so; answers in the spec |
| 10 | W-10 | Training tips and polish | R-09.1 | not yet | W-09 | no | Not ready | |
| 11 | W-11 | Body metrics: bodyweight + rolling average, height, optional measurements, body fat %, photos, custom metrics | R-10.1–R-10.7 | [W-11](specs/W-11-body-metrics.md) | W-06 | no | Accepted | Added 2026-11-18. Spec approved 2026-11-20 by Claude on Taylor's say-so; answers in the spec |
| 12 | W-12 | Stats overview with cards you choose | R-11.1, R-11.2 | [W-12](specs/W-12-stats.md) | W-08, W-11 | no | Accepted | Added 2026-11-18. Spec approved 2026-11-20 by Claude on Taylor's say-so; answers in the spec |
| 13 | W-13 | Spike: get Apple Health data into the app (Shortcut or Health export) | KF-12 (risk) | not yet | W-02 | yes | Not ready | Later; result only Taylor can observe |
| 14 | W-15 | Activities: runs, rides, hikes, swims and custom; duration, distance, optional effort/HR/calories, estimated calories | R-13.1–R-13.5 | [W-15](specs/W-15-activities.md) | W-06, W-11 | no | Accepted | Added 2026-11-18; release 2. Spec approved 2026-11-20 by Claude on Taylor's say-so; answers in the spec |
| 15 | W-16 | Warm-up routines attached to plans, checked off before a workout | R-14.1, R-14.2 | [W-16](specs/W-16-warmups.md) | W-06 | no | Accepted | Added 2026-11-18; release 2. Spec approved 2026-11-20 by Claude on Taylor's say-so; answers in the spec |
| 16 | W-17 | Logging as it really happened: as-run order, fold finished exercises, remove Rep change | R-05.9 (changed), R-05.11, R-05.12 | [W-17](specs/W-17-logging-as-run.md) | W-06 | no | Accepted | Added 2026-11-24 from Taylor's first workout; release 3; spec approved by Taylor 2026-11-24 with defaults; built 2026-11-24 |
| 17 | W-18 | Plan folders, duplicate a folder, Warm-ups easier to find | R-02.5, R-02.6 | [W-18](specs/W-18-plan-folders.md) | W-04 | no | Accepted | Added 2026-11-24; release 3; spec approved by Taylor 2026-11-24 with defaults; built 2026-11-24 |
| 18 | W-19 | Supersets and circuits in plans, workouts and warm-ups | KF-15, R-15.1–R-15.4 | [W-19](specs/W-19-supersets-circuits.md) | W-17 | no | Accepted | Added 2026-11-24; release 3; spec approved by Taylor 2026-11-24 with defaults; decision 0007; built 2026-11-24 |
| 19 | W-20 | UI redesign: Home / Calendar / Library / Progress, "Program" for split, restyle and rework flows, light and dark | KF-16, R-16.1–R-16.7 | [W-20](specs/W-20-ui-redesign.md) | none | no | Accepted | Added 2026-11-25. Spec approved by Taylor 2026-11-25 with all six defaults; built in eight slices (PRs #44–#51), each reviewed; released as v0.9.0 2026-11-25 (#54, tag v0.9.0) |
| 20 | W-21 | Progression predictions: when to add weight, the next weight, predicted 1-rep max | R-06.5–R-06.8 | [W-21](specs/W-21-progression.md) | W-08 | yes | Accepted | Pocketed by Taylor 2026-11-25 for later. W-08 already estimates a 1-rep max per set; this adds a forecast from the trend. Spec approved by Taylor 2026-12-02 (delegated, defaults: "For now approve the next specs") |
| 21 | W-22 | Duration predictions for a program, a workout and single exercises, from logged times | KF-17, R-17.7–R-17.11 | [W-22](specs/W-22-duration-predictions.md) | W-25 | no | Accepted | Pocketed by Taylor 2026-11-25 for later. Spec drafted 2026-11-28 on Taylor's request; approved by Taylor 2026-11-28 with all six defaults. Slice 1's accuracy check missed (+44%, too little data); Taylor: "Build, re-check later". Built in four PRs (#68, #70, #72, #73), each reviewed; final review Accept 2026-11-30 |
| 22 | W-23 | Strength vs cardio balance, week over week and overall | KF-19, R-19.1–R-19.4 | [W-23](specs/W-23-balance.md) | W-15 | yes | Accepted | Pocketed by Taylor 2026-11-25 for later. Activities (W-15) are already stored apart from lifts. Spec written 2026-12-14; approved by Taylor 2026-12-02 (delegated, defaults: "For now approve the next specs") |
| 23b | W-25 | Workout timer: start/stop, auto-stop at the last set, time per exercise (supersets by tick times), averages; save as you change on the remaining edit screens | KF-17, R-17.1–R-17.6 | [W-25](specs/W-25-workout-timer.md) | W-20 | no | Accepted | Asked by Taylor 2026-11-25 (minutes answer and saving answer); spec approved by Taylor 2026-11-25. Base for W-22 predictions. Blocked 2026-11-27 after slice 1 (#56): the spec says to check the timing model on the workouts already logged before building screens, and they are only on the phone. Backup received 2026-11-27; per-set times looked right; Taylor chose a 15-minute limit between ticks (answer 9) |
| 23c | W-26 | Override a workout's or exercise's derived time by hand | KF-17, R-17.12–R-17.13 | [W-26](specs/W-26-time-override.md) | W-25 | yes | Accepted | Asked by Taylor 2026-11-29 ("That's okay, spec it"). Spec approved by Taylor 2026-12-01 with the five default answers. Built and reviewed 2026-12-01 (Accept after one fix) |
| 23d | W-27 | General calisthenics and kettlebell workouts and warm-ups, logged by duration | KF-18, R-18.1–R-18.4 | [W-27](specs/W-27-general-sessions.md) | W-15, W-16 | yes | Accepted | Asked by Taylor 2026-11-30. Spec approved by Taylor 2026-12-01 with the five default answers. Taylor OK'd updating 8 older tests to expect the new items ("Yes, update them"). Built and reviewed 2026-12-01 (Accept, no must-fix) |
| 23e | W-28 | Progression advice v2: quiet unless there is something to do, NSCA 2-for-2 and RPE rules, stall reset, Conservative / Standard / Aggressive setting | R-06.9–R-06.12 (new), R-06.5–R-06.7 (changed) | [W-28](specs/W-28-progression-v2.md) | W-21 | no | Accepted | From Taylor's request 2026-12-14 and the [adversarial review](reviews/2026-12-14-progression-and-balance.md). Spec approved by Taylor 2026-12-14 ("Yes, build W-28"). Built 2026-12-14 |
| 23f | W-29 | Balance v2: cardio as moderate-equivalent minutes against 150 a week, strength days against 2, activity types | not yet | not yet (outline in the review) | W-23 | yes | Not ready | Proposed in the 2026-12-14 review; needs Taylor's yes before a spec |
| 24 | W-30 | Sick and rest days: mark any date sick or resting; sick days never count against you, rest days get recovery suggestions | KF-20, R-20.1–R-20.6 | [W-30](specs/W-30-sick-and-rest-days.md) | W-09 | yes | Accepted | Asked by Taylor 2026-12-17 with four answers (in the spec). Spec approved by Taylor 2026-12-17 with the six defaults ("Agree with all your decisions"). Built 2026-12-17; released as v0.14.0 on Taylor's OK (#104) |
| 25 | W-31 | User tests of the whole app, the problems they found, and what people expect of a workout app: rest timer, records as they happen, summary, start on the spot, plates, log a past day, undo, spreadsheet export | KF-21, R-21.1–R-21.13 | none: Taylor asked for it directly; the list is in [user-tests.md](user-tests.md) | W-30 | no | Accepted | Asked by Taylor 2026-12-23 ("do a full use test of the entire app… fix any bugs… use whatever industry standard ui and app features"). Built 2026-12-23. Brings the rest timer, once out of scope, into the app |
| 26 | W-32 | A new look: lime by default with five colours to choose from, weight plates, one set at a time, every screen redrawn | KF-22, R-22.1–R-22.8 | none: chosen by Taylor from mock-ups; [design system](design/design-system.md), decision [0010](decisions/0010-one-colour-one-set-at-a-time.md) | W-31 | no | Accepted | Asked by Taylor 2026-12-25 ("I don't love the look and feel"); mock-ups approved 2026-12-26 ("Yes build it"). Built 2026-12-26 |
| 27 | W-33 | Warm-ups and cool-downs that fit the day, one move at a time; stretching sessions; a list of moves to pick from; 288 exercises and 15 skills step by step | KF-23, R-23.1–R-23.8 | none: Taylor asked for it directly; decision [0011](decisions/0011-routines-follow-the-day.md) | W-32 | no | Accepted | Asked by Taylor 2026-12-26 (after v0.15.0). Built 2026-12-26; Taylor saw pictures first ("I like the addition of skills!"); released as v0.16.0 (#111) |
| 28 | W-35 | Snooze the backup reminder or turn it off; rest timer from 30 seconds | R-23.9, R-21.2 | none: Taylor asked for it directly | W-33 | no | Accepted | Asked by Taylor 2026-12-26, to go out with W-33; released as v0.16.0 (#111) |
| 29 | W-36 | Mark a past day (or one ahead) sick or resting again | R-20.1 | none: a fix, asked for by Taylor | W-30 | no | Awaiting release | Taylor 2026-12-26: "I can't go back and add sick days in the past. I would like to be able to do that in a future release". Built on `claude/gallant-newton-5hm6bi`, not released |
| 30 | W-34 | Rework the Progress page: an overview with a page each for strength, cardio, body and recovery; your lifts on one graph; a + on every tab that adds anything | KF-24, R-24.1–R-24.9 | none: picked by Taylor from drawings; decision [0012](decisions/0012-progress-against-your-own-usual.md) | W-33 | no | Awaiting release | **The next major focus** (Taylor, 2026-12-26: "the progress page is wildly unoptimized and should be the major focus of work after we improve warm ups and exercises"). Findings, research and mock-ups: `docs/design/progress-options/`. Picked 2026-12-26: "I like layout 1 (overview), a (one graph)"; "let's see these implementations". Built on `claude/gallant-newton-5hm6bi`, shown to Taylor, not released |
| 31 | W-37 | On the iPhone: no screen slides sideways, nothing rests in the blur at the top, and the words under the tabs show | R-21.13 | none: a fix, asked for by Taylor | W-34 | no | Awaiting release | Taylor 2026-12-26, with a screenshot: "if I scroll up and down it can also move horizontal"; "the top most words and details almost get blurred". Built on `claude/gallant-newton-5hm6bi`, not released |
| 23 | W-24 | Recommendations: weak spots and improvements from the logs, short user surveys and other inputs | not yet | not yet | W-21, W-23 | no | Not ready | Pocketed by Taylor 2026-11-25 for later. Rules-based first; no backend, so no cloud AI unless Taylor decides otherwise |

## Delivered

### W-37: sideways, the blur at the top, and the tab words

- Delivered in: not yet; on `claude/gallant-newton-5hm6bi`, for the next release
- Sideways: an iPhone adds the padding of a date or time box to its width, so the page was 16 px too wide wherever one shows (a program, moving a workout, weighing in, a measurement). The boxes now follow our sizes, and no screen can be pushed sideways any more
- The blur: iOS 26 lays it over the top of a home-screen app, to about 36 pt below the status bar, and a page can't turn it off. Every screen now starts below it, and so do the bars that stay in place while you scroll
- Found on Taylor's screenshot: the words under the tabs were missing. The phone makes the page short by the status bar and draws nothing below that line, and the words sat under it. True since v0.11.1. Two fixes: the page asks for the full height, and if the phone still refuses, everything stays above the line
- Also: on W-34's Progress (not released) the page buttons would have stuck 70 pt too low on a phone with a notch
- Evidence: e2e/iphone.spec.ts, five tests that act out what the iPhone does; all five fail on the version before. Picture in `docs/evidence/w37/`
- Not verified: on the iPhone. If the tab words show but there is a wide empty strip under them, the full-height fix didn't take: ask for a screenshot of Settings → Screen measurements

### W-34: Progress, and the + on every tab

- Delivered in: not yet; on `claude/gallant-newton-5hm6bi`, for the next release, with W-36
- Result: Progress opens on four tiles (strength, cardio, body, recovery), then what is worth knowing, the latest workouts and your numbers. Each tile has a page; swipe or tap between them. Lifts share one graph in percent. Everything goes by the last 7 days and your own usual. The round + adds a workout, cardio, a weigh-in, how you feel, a photo or measurement, or a sick or rest day, on any day
- Gone from Progress: "Latest records" by date, the one-lift graph, the body measurement cards (now rows on Body)
- Evidence: `npm run check` 604 tests; `npm run e2e` 83 user tests; pictures in `docs/evidence/w34/`
- Not verified: on the iPhone, above all swiping between pages with a thumb; in WebKit (runs on GitHub with the pull request). No independent review
- Later: health data (needs Taylor's phone, or a watch or ring); stretching done on its own isn't recorded

### W-36: sick and rest days on any date again

- Delivered in: not yet; on `claude/gallant-newton-5hm6bi`, for the next release
- Cause: the W-32 redesign (v0.15.0) kept the button on today only. Marks already saved were never affected, and the counting rules did not change
- Result: **Sick or resting** is on every day in Calendar and in the day's list, past, today and ahead, with "Not sick after all" in the same place. It has one name everywhere (it was "Not training" in one place). A missed day's list also has "Change this day" again, lost the same way
- Evidence: e2e/mistakes.spec.ts ("was sick last week"), which fails on the v0.16.0 build

### W-35: backup reminder and short rests

- Delivered in: [#110](https://github.com/HenGod-the-Many/rep-record/pull/110) to `dev`, with W-33; released as v0.16.0 (#111)
- Result: the reminder on Home has Snooze: tomorrow, 3 days, a week, or never. "Remind me to back up" is a switch in Settings, Backup. The rest timer goes down to 30 seconds, for everything or one exercise
- Evidence: src/db/backup.test.ts; e2e/looking-back.spec.ts, lifter.spec.ts

### W-33: warm-ups, cool-downs, stretches and the exercise library

- Delivered in: [#110](https://github.com/HenGod-the-Many/rep-record/pull/110) to `dev`; released as v0.16.0 when Taylor said "Please send the latest to my phone" (#111, deployed 2026-12-26)
- Result: every workout starts with a warm-up and ends with a cool-down that fit what it trains (push, pull, legs, upper body, whole body, calisthenics, skills, kettlebell, cardio). One move at a time, timed ones by themselves. 28 ready-made routines, 8 of them stretching sessions; 189 moves to pick from. 288 exercises with how-tos, 65 of them advanced; 15 skills step by step
- Evidence: `npm run check` 580 tests; `npm run e2e` 69 user tests; pictures in `docs/evidence/w33/`
- All 69 user tests also pass in WebKit, on GitHub (#110)
- Not verified: on the iPhone, above all the sounds; the exercise content was written from general knowledge and search summaries (coaches' own pages can't be opened from a cloud session) and nobody qualified has read it. No independent review
- Later, with Taylor: add the warm-ups Taylor actually does

### W-32: the new look

- Delivered in: [#108](https://github.com/HenGod-the-Many/rep-record/pull/108) to `dev`; released as v0.15.0 when Taylor said "Send it to my phone" (#109, deployed 2026-12-26)
- Result: every screen redrawn to the mock-ups Taylor approved. Colour choice in Settings (Lime, Blue, Green, Red, Black). A workout opens one set at a time, with the rest clock on the plate; Full list jumps anywhere. Tapping a day on Home opens all of it. Progress starts with one lift, week by week, and remembers which
- Moved: minutes, volume and trends from Home to Progress; body measurements to their own page in Settings; "New ..." boxes behind the round +
- Evidence: `npm run check` 534 tests; `npm run e2e` 58 user tests; pictures in `docs/evidence/w32/`
- All 58 user tests also pass in WebKit, on GitHub (#108). Not verified: on the iPhone. No independent review
- Your calls: (a) the first tab still says Home, the mock-up said Today; (b) the app icon is still the blue dumbbell

### W-31: user tests and everyday workout features

- Delivered in: [#107](https://github.com/HenGod-the-Many/rep-record/pull/107), merged into `dev` 2026-12-25; released as v0.15.0 (#109)
- Result: the 24 problems in [user-tests.md](user-tests.md) are fixed; new: rest timer, "New record" on the set, a summary after Finish, Start a workout from Home (saved or empty), plates for each side, set-up note and rest per exercise, exercises added to one workout, logging a day gone by, Discard and Undo, a bar back to an open workout, screen kept on, muscle filter and Create in the picker, sets by muscle, All workouts, readable chart points, CSV export
- Evidence: `npm run check` 501 tests; `npm run e2e` 33 user tests; screenshots in `docs/evidence/w31/`
- Not verified: on the iPhone (the short list is in user-tests.md); no independent review
- Your calls: (a) the rest timer is on at 1:30; Settings can turn it off; (b) Progress starts with Sets by muscle instead of this week's workouts and bodyweight, which were already at the top (cards you chose yourself stay); (c) `npm audit` lists build-tool warnings only, nothing in the app; left alone

A record of what each item delivered, newest first. All of it is accepted
(decision 0009); the "To accept" lines are kept for reference only.

### W-30: sick and rest days

- Delivered in: #103 to `dev`; released as v0.14.0 on Taylor's OK (#104, deployed 2026-12-23).
- Result: Home has **Not training today** → Sick or Resting. Any date's "…" menu has **Not training (sick or resting)…**, so future and past days can be marked too. A marked day says so at the top with **Clear**, and Home stops offering its workout. Calendar shows Sick (hatched) and Resting (filled), both in the key. A resting day gets a **Recovery** card with 2 to 4 suggestions (sleep, soreness, days in a row, hard sets, energy, then basics: protein in grams from your bodyweight, water, an easy walk). A sick day gets none.
- Counting: a sick day's planned workouts leave adherence, and a sick week keeps the streak alive without adding a week. Resting changes neither. Marks are saved on the day note, so they're in backups (no database upgrade).
- Evidence: `npm run check` 471 tests (19 in `src/db/sickrest.test.ts`; breaking the sick-day rules fails 5 of them); contrast script 0 failing pairs; screenshots in `docs/evidence/w30/`.
- Not done: no acceptance-reviewer pass (the agent isn't available in this cloud session), so requirements say `built`, not `verified`. Nothing seen on the iPhone. Screenshots show days with no planned workouts.

### W-28: progression advice v2

- Delivered in: one pull request to `dev` (feature/w28-progression-v2). Released as v0.13.0.
- Result: the logging card now speaks only when there is something to do: add weight ("Today: try 195 lb", with a **Use 195 lb** button that fills today's unlogged rows), add reps (light dumbbells, where one jump is over 10%), or reset after a stall ("reset to 112.5–120 lb and build back"). A normal day shows nothing. History still says where you are ("On track: …"). Settings → Progression advice: Off / Conservative / Standard / Aggressive, and Smallest weight jump. The forecast now starts from your latest real estimate and ignores light days and sets over 10 reps.
- Rules: Conservative = 2 sessions in a row at the top of the range, effort 8 or less (NSCA 2-for-2); Standard = 1 session, effort 9 or less; Aggressive = 1 session at any effort, as long as no set went to failure. Increase 2.5% upper body, 5% lower body (5% and 10% on Aggressive), rounded up to the jump. After 3 sessions with no more reps (2 Aggressive, 4 Conservative), a reset to a range 10–15% lighter in 2.5 lb steps ("reset to 112.5–120 lb"; a 15 lb lateral raise gets 12.5 lb), so you pick what your equipment allows.
- Evidence: 452 tests (50 in `src/db/progression.test.ts`; probe cases A to O are known-answer tests); acceptance-reviewer: Accept after fixes (two documentation fixes, made); the reset range change (2026-12-14) re-reviewed: Accept after doc fixes, made. R-06.5 to R-06.7 and R-06.9 to R-06.12 verified; screenshots in `docs/evidence/w28/`.
- Riskiest assumption, on Taylor's backup of 14 Dec: warm-ups, top sets and back-offs told apart right in 25 of 26 exercises; one questionable (squat: 3 × 135 then one heavier 155 set read as a top set, advice 165). Under the 1-in-10 stop line. Details in `docs/evidence/w28/README.md`.
- Use on a reset fills the nearest multiple of your smallest jump within or below the range (50–52.5 lb → Use 50 lb).
- Not verified: anything on the iPhone.
- To accept: the acceptance script in `docs/specs/W-28-progression-v2.md`.

### W-23: strength vs cardio balance

- Delivered in: one pull request to `dev` (feature/w23-balance). Released as v0.13.0.
- Result: Progress has a **Balance** section after Trends: "This week: Strength 30 min · Cardio 45 min · 60% cardio", the last 8 weeks as stacked bars (strength orange, cardio grey), and "Overall: Strength 4 h · Cardio 3 h". Cardio is every activity except Calisthenics and Kettlebell; strength is the rest of each workout's minutes, so the two add up to Home's minutes exercised.
- Evidence: `npm run check` 429 tests (14 in `src/db/balance.test.ts`); screenshots in `docs/evidence/w23/`; acceptance-reviewer: Accept, no must-fix. R-19.1 to R-19.4 verified.
- Choices to know: an activity of your own named "Kettlebell" or "Calisthenics" also counts as strength. Each week's bar is rounded on its own, so the bars may not add up exactly to Overall.
- Not verified: anything on the iPhone; the empty state ("No workouts yet") on screen.
- To accept: the acceptance script in `docs/specs/W-23-balance.md`.

### W-21: progression predictions

- Delivered in: pull requests to `dev`: #92 model, and the screens PR. Not released yet: waits for Taylor's OK.
- Result: each weight exercise's History has a **Next time** panel: "Ready to add weight … Next: 195 lb" or "Not yet: 135 lb × 10 on every set", and the estimated 1-rep max now and in 4 weeks. Each weight exercise's card in a workout shows "Today: try 195 lb" from last time, then "Next time: …" once today's target sets are logged; a finished exercise or superset keeps that line when it folds. Advice only: nothing pre-filled or stored changes.
- Evidence: `npm run check` 415 tests (27 in `src/db/progression.test.ts`); screenshots in `docs/evidence/w21/`; acceptance-reviewer: Accept after one fix (a folded superset hid the advice), re-check Accept. R-06.5 to R-06.8 verified.
- Choices to know: the forecast's "now" is the trend line today, so it can sit above your best set (Incline: now about 84 lb, best 80 lb). The card switches to next time's advice after today's target sets at today's heaviest weight, even if that is not the suggested weight.
- Not verified: anything on the iPhone; airplane mode.
- To accept: the acceptance script in `docs/specs/W-21-progression.md`.

### W-27: general calisthenics and kettlebell sessions

- Delivered in: one pull request to `dev` (feature/w27-general-sessions). Not released yet: waits for Taylor's OK.
- Result: two new activities, "Calisthenics" and "Kettlebell" (a duration, no distance, MET 8.0 and 9.8). Two ready-made workouts, "Calisthenics (general)" and "Kettlebell (general)", each one 30-minute entry. Two warm-ups, "Calisthenics warm-up" (7 moves) and "Kettlebell warm-up" (6 moves). A new install gets them at first start; existing data gets them once through the version 8 upgrade. Anything with the same name is left alone, and a deleted one does not come back.
- Evidence: `npm run check` 380 tests (7 new in `src/db/general.test.ts`; 8 older tests updated on Taylor's OK to expect the new items); screenshots in `docs/evidence/w27/` (taken after a real version 7 to 8 upgrade in the browser); acceptance-reviewer: Accept, no must-fix. R-18.1 to R-18.4 verified.
- Choices to know: if you already have a non-activity exercise named exactly "Kettlebell" or "Calisthenics", the matching general workout is skipped. Typed-in minutes count in minutes exercised; the workout timer shows clock time, as for every activity since W-25.
- Not verified: anything on the iPhone, including the upgrade on your real data; acceptance steps 3 and 4 were not shown on screen.
- To accept: the acceptance script in `docs/specs/W-27-general-sessions.md`.

### W-26: override a workout's or exercise's time

- Delivered in: one pull request to `dev` (feature/w26-time-override). Not released yet: waits for Taylor's OK.
- Result: a finished workout's timer has **Edit time** (whole minutes); each exercise card in a finished workout shows "Time m:ss" with **Edit time** (minutes and seconds). A time set by hand says "set by hand" on the timer, the card and the Progress week list, and replaces the worked-out time in minutes exercised, "Usually took", the exercise's "Average time" and the predictions. **Clear** brings the worked-out time back.
- Evidence: `npm run check` 373 tests (10 new in `src/db/override.test.ts`); screenshots in `docs/evidence/w26/`; acceptance-reviewer: Accept after one fix (the Progress week list lacked the mark), re-check Accept. R-17.12 and R-17.13 verified.
- Choices to know: a workout time set by hand changes the learned time between exercises, not the set-up, so it changes nothing in predictions for a one-exercise workout. A reopened workout keeps its time set by hand ("Stopped · set by hand") until cleared after Finish.
- Not verified: anything on the iPhone.
- To accept: the acceptance script in `docs/specs/W-26-time-override.md`.

### W-22: duration predictions

- Delivered in: pull requests to `dev`: #68 prediction model and `--predict`, #70 workout screen, Home and Library, #72 program screen, #73 time left under the timer. Not released yet: waits for Taylor's OK.
- Result:
  - **Workout screen:** "Predicted about N min", each exercise's time, and "Usually took about N min" once done. Changes at once when sets or exercises change.
  - **Home and Library:** "about N min" is now the prediction (answer 4).
  - **Program screen:** each day's time and "Predicted about 7 h 18 min a week".
  - **While logging:** "about N min left" under the timer, dropping as sets are ticked.
- Evidence: `npm run check` 361 tests; screenshots in `docs/evidence/w22/`; acceptance-reviewer on every slice and a final whole-W-22 review (Accept, no must-fix). R-17.7 to R-17.11 verified.
- Not verified: anything on the iPhone; accuracy on Taylor's data (slice 1 missed Pull by 44% with one other workout to learn from; Taylor chose to re-check once workouts repeat).
- To accept: the acceptance script in `docs/specs/W-22-duration-predictions.md`; later, `node scripts/timing-report.mjs <backup> --predict` on a newer backup.

### W-25: workout timer, exercise timing, save as you change

- Delivered in: pull requests to `dev`: #56 timing model, #57 15-minute limit (Taylor's answer 9), #58 timer on the logging screen, #60 averages and minutes, #62 save as you change, and #63 finish (warm-up move edit, screenshots, records). Released as v0.10.0 on Taylor's OK (#64, tag v0.10.0, deployed 2026-11-28).
- Result:
  - **Timer** at the top of the logging screen: runs from Start, Pause/Resume, stops by itself at the last target set, moves on after an extra set. With no set ticked for 15 minutes it holds ("Held: no set for 15 min").
  - **Times** per set and exercise from tick times (3 s per rep for an exercise's first set, at most 5 min a set, at most 15 min between ticks toward the workout). Supersets and added exercises work.
  - **Averages:** "Average time" on exercise history; "about N min" on Home's workout card and the Library's workout rows (last 5).
  - **Minutes exercised** (Home, Progress) now come from the timer.
  - **Save as you change:** exercise edit, renames (workout, folder, program, warm-up, metric), superset kind and rounds, warm-up moves. Cycle length, body-metric entry edit and create screens keep their button.
- Evidence: `npm run check` 334 tests; Taylor's backup through `scripts/timing-report.mjs` (Push 24 Nov 69:14, Pull 25 Nov 60:52); screenshots in `docs/evidence/w25/`; acceptance-reviewer on every slice and a final whole-W-25 review (accept after one fix; the re-check found one more small gap, fixed, not re-reviewed: R-17.6 is built, R-17.1 to R-17.5 verified).
- Not verified: anything on the iPhone.
- Calls made for you:
  - Four Home tests of the old minutes rule were rewritten, as R-17.5 replaces that rule (the spec also says "every existing test passes unchanged").
  - Sets ticked while paused do not count. Taylor decided 2026-11-29 that ticking a set resumes the timer: built in #71 (confirmed again 2026-12-23).
  - Rename boxes have no Cancel; on the phone, retype the old name to undo.
- To accept: the acceptance script in `docs/specs/W-25-workout-timer.md`.

### W-20: UI redesign (Plate)

- Delivered in: eight pull requests to `dev`: #44 foundation, #45 navigation, #46 Home, #47 Progress, #48 Calendar, #49 Library, #50 logging look, #51 slice 8 (accessibility pass, screenshots, tap counts). Released as v0.9.0 (#54, tag v0.9.0, deployed 2026-11-25).
- Result:
  - **Look:** Plate everywhere (colours, Barlow Condensed and Inter bundled, icons). Light and dark follow the phone, with Auto / Light / Dark in Settings.
  - **Tabs:** four of them, Home · Calendar · Library · Progress.
  - **Home:** today's workout with Start, this week's PRs, workouts and minutes, and trends (bodyweight in 2 taps, streak, volume, adherence).
  - **Library:** one switch for Programs · Workouts · Exercises · Warm-ups. The screens say Program and Workout.
  - **Progress:** this week in detail, records, exercises (each opens its history) and body.
  - **Calendar:** done, planned and missed days look different.
  - **Menus:** rare and risky actions sit in "…" menus.
  - **Logging:** restyled only; it works exactly as before.
- Evidence:
  - `npm run check`: 290 tests. The 32 new ones failed against stubs or deliberate breaks first.
  - Contrast script: 0 failing pairs (22 per mode).
  - An accessibility scan of 19 screens (`docs/design/a11y-scan.js`): no target under 44 pt, no unlabelled icon button, no text under 11 px, no sideways scroll at the default or the largest text size.
  - Screenshots of every screen in both modes: `docs/evidence/w20/final/`.
  - Tap counts before and after: `docs/evidence/w20/final/tap-counts.md`. Bodyweight 4 → 2, changing reps 6 → 5 with no Save tap, exercise history 3 → 2. Move day 6 → 7, because it now sits in the "…" menu.
  - acceptance-reviewer "accept" on every slice, with its fixes applied.
- Not verified:
  - On the iPhone: Dynamic Type, VoiceOver, airplane mode, the bodyweight keyboard opening by itself.
  - The minutes and adherence definitions in real use.
- Calls made for you:
  - **Minutes exercised:** each workout counts once, as the longer of start-to-finish and its activity time, so activities aren't counted twice (written into the spec).
  - **Adherence** (tile renamed so no screen says "plan"): counts every finished workout.
  - **Missed days:** a past day with a started but unfinished workout shows as missed.
  - **Trends:** the streak, volume and adherence tiles open Progress's Trends section.
  - **Theme choice:** kept on the phone, not in backups.
  - **Save as you change** (answer 2): built only on an exercise's targets in a workout. It saves shortly after each change and when you leave the screen, so there is no Save tap.
  - **Still has a Save button:** the exercise edit form; rename boxes for a workout, folder, program, warm-up and metric; a program's cycle length; superset/circuit settings; editing a body-metric entry.
  - **Screens that create something keep their button** (new exercise, new entry, new name).
  - **Taylor to decide:** extend save-as-you-change to the screens above, or keep it as is.
- To accept: the acceptance script in `docs/specs/W-20-ui-redesign.md`.

### W-19: supersets and circuits

- Delivered in: feature/w19-supersets-circuits, pull request to `dev`
- Result: in a plan, "Superset / circuit…" groups exercises in a row with a number of rounds (Edit changes kind or rounds, takes one out, or ungroups). In a workout the group is one card that goes round by round, one tap per set, pre-filled; each exercise's ⋯ has History, Swap, Weight change and Failed. Rating a round's last set or "Next round →" moves on. Warm-ups can have rounds. Sets are saved under their own exercise, so history and PRs work as before.
- Evidence: `npm run check` 257 tests (14 new; deliberate breaks fail them); 11 phone-size screenshots in `docs/evidence/w19/`; acceptance-reviewer "accept"; `/code-review` 5 findings, all fixed after the review.
- Not verified: on the iPhone; Weight change, Failed and Swap inside a group by tap (read in code).
- Calls made for you: the group lives on the plan's exercises, not a new table ([decision 0007](decisions/0007-groups-on-plan-entries.md)). Only the latest exercise's rating picker stays open in a group, so the next set stays on screen; rating an earlier one takes a tap on its chip first. A whole group is moved in a plan by moving the exercises around it.
- To accept: the acceptance script in `docs/specs/W-19-supersets-circuits.md`. Check especially a 3-exercise superset on the phone: three taps, then "Next round →" without scrolling.

### W-18: plan folders

- Delivered in: feature/w18-plan-folders, pull request to `dev`
- Result: the Plans tab has a Warm-ups row at the top, then your folders (tap to open; Rename, Duplicate, Delete, ▲ ▼), then plans not in a folder. A plan's screen has a "Folder" choice. Duplicating a folder makes "<name> (copy)" with independent copies of its plans. Deleting a folder keeps its plans.
- Evidence: `npm run check` 243 tests (13 new; deliberate breaks fail them); screenshots in `docs/evidence/w18/`; acceptance-reviewer "accept"; `/code-review` 3 findings, all fixed (after the review: a plan pointing at a missing folder still shows; open folders stay open after viewing a plan; "save as a new plan" keeps the folder).
- Not verified: the delete-folder confirm dialog by tap (tests only); on the iPhone.
- Calls made for you: copies are named "(copy)" like a duplicated plan; folder names must be unique.
- To accept: the acceptance script in `docs/specs/W-18-plan-folders.md`.

### W-17: logging as it really happened

- Delivered in: feature/w17-logging-as-run, pull request to `dev`
- Result: each exercise card in a workout has ▲ ▼ to put it in the order you really did it (that workout only; the plan and later workouts keep the plan's order; the Today card lists it in that order). A finished exercise folds to one line ("Bench press · 4 sets · best 135 lb × 8"); tap it to open, tap its title to fold. Rep change is gone; Weight change and Failed fill the row.
- Evidence: `npm run check` 231 tests (14 new; deliberate breaks fail them); screenshots in `docs/evidence/w17/`; acceptance-reviewer "accept after fixes", fixed, re-check "accept"; `/code-review` 5 findings, all fixed.
- Not verified: on the iPhone.
- Call made for you: a finished exercise folds when you rate one of its sets or log a set in another exercise, not the instant its last set is logged, so the one-tap rating stays in view. The last exercise of a workout stays open unless you rate it. Say if you want the instant fold.
- To accept: the acceptance script in `docs/specs/W-17-logging-as-run.md`.

### W-15: activities

- Delivered in: feature/w15-activities, pull request to `dev`; release v0.7.0
- Result: activities (run, walk, bike, hike, swim, row, elliptical, and your own) go in plans like any exercise; in a workout each has one row of minutes and distance, with effort, heart rate and calories under More; calories are estimated from MET × bodyweight × time when not typed, marked "(estimate)"; activity history shows distance, pace or speed and records; a Stats card counts activities this week.
- Evidence: `npm run check` 217 tests (16 activity tests; deliberate breaks fail them); screenshots in `docs/evidence/w15/`; acceptance-reviewer "accept"; `/code-review` 5 findings, all fixed; reviewer notes also fixed (Swap on activity cards, limited to activities; re-saving in km keeps the stored miles).
- Not verified: on the iPhone.
- Calls made for you: an activity's target minutes are kept in the plan entry's range fields ([decision 0006](decisions/0006-activities-as-set-logs.md)); two existing tests now expect the 7 built-in activities in the library (still exact).
- To accept: Release 2 step 10 in `docs/verification-plan.md`.

### W-12: stats overview

- Delivered in: feature/w12-stats, pull request to `dev`
- Result: the Body tab is now **Stats**: overview cards on top (workouts this week and month, sets and volume this week, recent PRs, bodyweight with 7-day average, one per switched-on metric), chosen and ordered with Edit cards; the body metrics list below.
- Evidence: `npm run check` 201 tests (11 stats tests with known answers); screenshots in `docs/evidence/w12/` (cards, after edit and reload, Edit cards panel, empty states); acceptance-reviewer "accept after fixes" (added the Edit cards screenshot); `/code-review` 5 findings, all fixed.
- Not verified: on the iPhone.
- Calls made for you: a session that sets both a heaviest-weight and an estimated-max record shows as two PR rows.
- To accept: Release 2 step 8 in `docs/verification-plan.md`.

### W-16: warm-up routines

- Delivered in: feature/w16-warmups, pull request to `dev`
- Result: Plans → Warm-ups builds routines (moves with reps or a time); a plan's Warm-up choice attaches one; starting that workout shows the warm-up first, one tap per move, folding to "Warm-up done".
- Evidence: `npm run check` 190 tests (12 warm-up tests; deliberate breaks fail them); screenshots in `docs/evidence/w16/`; acceptance-reviewer "accept"; `/code-review` 5 findings, 4 fixed, 1 skipped (a speed-up not needed at this size).
- Not verified: on the iPhone.
- Calls made for you: workouts started before a warm-up was attached show no warm-up (moves are copied when a workout starts).
- To accept: Release 2 step 11 in `docs/verification-plan.md`.

### W-11: body metrics

- Delivered in: feature/w11-body-metrics, pull request to `dev`
- Result: a sixth **Body** tab with bodyweight (entries and a 7-day average line), height (feet and inches, or cm), and any measurements, body fat, progress photos or your own metrics switched on in Settings → Body metrics. One entry per day; a second asks before replacing. Photos stay on the phone, shrunk to 1600 px, and go into backups.
- Evidence: `npm run check` 178 tests (body tests fail when the window, the always-on rule or the seed is broken); screenshots in `docs/evidence/w11/`; acceptance-reviewer "accept after fixes" (the first review attempt hung and was restarted), fixed; `/code-review` 5 findings, all fixed.
- Measured: a 3024 × 4032 photo is stored at 1200 × 1600, 439 KB, about 585 KB in a backup.
- Not verified: adding photos from the iPhone camera and library; storage limits on the phone.
- Calls made for you: the average line joins entries up to 7 days apart and breaks after a longer gap.
- To accept: Release 2 steps 5 to 7 and 9 in `docs/verification-plan.md`.

### W-09: journal

- Delivered in: feature/w09-journal, pull request to `dev`
- Result: a Note box on every workout (saves as you type; shown on the finished workout's day card and in history); a Day note on Today and every date with energy, sleep and soreness 1–5 and text; days with a note get a small bar on the Calendar.
- Evidence: `npm run check` 162 tests (10 journal tests; deliberate breaks fail them); screenshots in `docs/evidence/w09/`; acceptance-reviewer "accept after fixes", fixed; `/code-review` 4 findings, all fixed.
- Not verified: saving when the iPhone app is swiped away straight after typing (spec's riskiest assumption).
- To accept: Release 2 step 4 in `docs/verification-plan.md`.

### W-08: exercise history, PRs, chart

- Delivered in: feature/w08-history, pull request to `dev`
- Result: each exercise has a History screen (from the exercise in Exercises, or the History button while logging): heaviest weight and best estimated 1-rep max with dates, a two-line chart (3 months or All), every set by workout with parts, difficulty and to-failure.
- Evidence: `npm run check` 152 tests (10 history tests; deliberate breaks fail them); screenshots in `docs/evidence/w08/`; acceptance-reviewer "accept after fixes", fixed; `/code-review` 5 findings, all fixed (typed numbers now survive a trip to History).
- Not verified: kg display on this screen (uses the tested unit formatting); speed on the phone.
- Calls made for you: parts are written "135 lb × 5 → 115 lb × 3" as on the logging screen.
- To accept: Release 2 steps 1 to 3 in `docs/verification-plan.md`.

### W-07: backup (export and restore)

- Delivered in: feature/w07-backup, pull request to `dev`; release v0.3.0
- Result: Settings → Backup: Back up data then Save backup file (iPhone share sheet; download where sharing isn't possible), Restore from backup with a summary and "Replace my data", Last backup date; a reminder on Today after 7 days without a backup.
- Evidence: `npm run check` 142 tests (20 backup tests; deliberate breaks fail them); screenshots in `docs/evidence/w07/`; acceptance-reviewer "accept after fixes", all 3 fixed; `/code-review` 6 findings, 5 fixed, 1 not needed.
- Not verified: the iPhone share sheet and file picker in the home-screen app (spec's riskiest assumption).
- Calls made for you: backing up is two taps because the share sheet only opens straight from a tap; a damaged row is judged by its key and searchable fields only (decision 0004).
- To accept: the acceptance script in `docs/specs/W-07-export-import.md` on the iPhone.

### Release 2 specs approved for you (2026-11-20)

- You said yes to Claude approving the release-2 specs so the loop can keep
  building. Each was checked by the acceptance-reviewer and fixed.
- Every open question took a default, listed under "Answers" at the end of each
  spec (W-07, W-08, W-09, W-11, W-12, W-15, W-16). Overrule any of them and the
  build follows your answer.
- Biggest calls: restore replaces all data; a backup reminder on Today after 7
  days; a sixth **Body** tab that becomes **Stats**; one bodyweight per day;
  one rep counts as its own 1-rep max.

### W-06: logging screen

- Delivered in: feature/w06-logging, pull request to `dev` (see the PR for the tap-count table)
- Result: Start/Resume/Done on Today; one card per exercise with pre-filled sets, one-tap logging, 1–10 difficulty, Weight change / Rep change / Failed, session-only swap, finish and reopen; lb/kg in Settings.
- Evidence: `npm run check` 117 tests; screenshots in `docs/evidence/w06/`; acceptance-reviewer "accept after fixes", both fixed (Clear button size, tap table in PR); `/code-review` 10 findings, all fixed.
- Not verified: on the iPhone (needs the next release).
- Your calls: (a) the first time you do an exercise, set 2 onward copies the set above instead of starting empty; (b) timed exercises have no change/Failed buttons; (c) a plan edited mid-workout: the screen follows the new plan and sets from removed slots show under "Also logged" (the spec said to ask; this was built instead, easy to change).
- To accept, after the next release: W-06 acceptance script in `docs/specs/W-06-logging.md` (Release 1 steps 3 to 7 and 14).

### W-05, W-14: splits, schedules, Today and rescheduling

- Delivered in: [rep-record#4](https://github.com/HenGod-the-Many/rep-record/pull/4), squash-merged to `dev`
- Result: splits with timed multi-workout days go on the calendar; Today shows the day's workouts; a day can be moved later or earlier within the week (with rest-day warning and cut choice) or for all future; single dates can be cleared, replaced, edited and kept as a new plan; Undo after each change.
- Evidence: `npm run check` 79/79 tests; phone-size screenshots in `docs/evidence/w05-w14/`; acceptance-reviewer accept after fixes (2 rounds, all must-fix items fixed); `/code-review` 7 findings, 6 fixed.
- Not verified: on the iPhone (needs release v0.1.0 and W-02); the round-2 Undo fix was checked by tests only.
- To accept, do this after the next release: Release 1 acceptance steps 1, 2, 9 to 13 in `docs/verification-plan.md` (steps 3 to 8 and 14 need logging, W-06).

### W-01, W-03, W-04: skeleton, exercise library, plan builder

- Delivered in: [rep-record#1](https://github.com/HenGod-the-Many/rep-record/pull/1), squash-merged to `dev`
- Result: the app opens with the brief's 37 exercises, 5 plans and default split; exercises can be created, edited, archived and restored; plans can be built, reordered, duplicated, and have exercises replaced or given alternates.
- Evidence: `npm run check` passes (type-check, 26 tests, build); acceptance-reviewer verdict "accept after fixes", both fixes made (strict reorder test, missing screenshots); `/code-review` found 6 items, all fixed. Screenshots in `docs/evidence/foundation/`.
- Not verified: anything on a real iPhone or in Safari (that is W-02); offline loading was checked in desktop Chromium only.
- To accept, do this (needs release v0.1.0 so the site exists):
  1. Release 0.1 acceptance script steps 1–6 in `docs/verification-plan.md`.
