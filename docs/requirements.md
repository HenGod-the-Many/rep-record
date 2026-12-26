# What Rep Record has to do, and what proves it does

Status: approved, revision 3. Written 2026-11-08 from Taylor's brief ("Workout
Planner, Journal & Log: Project Brief") and Taylor's answers in the first Claude
Code session. Revised 2026-11-18: the app is now Rep Record, and Taylor
confirmed KF-01 to KF-09 and added body metrics (KF-10), a stats overview
(KF-11) and an Apple Health goal (KF-12). Approved by Taylor 2026-11-18 ("Yes I approve").
Revision 3, same day, from Taylor's own additions: several workouts per day
with times, rescheduling (R-04.4 to R-04.9), a difficulty rating and mid-set
weight changes on every set, activities (KF-13) and warm-up routines (KF-14).
Revision 3 is approved together with the W-05/W-14 spec.
R-05.9 and R-05.10 added 2026-11-18 from Taylor's feedback on the W-06 spec
(change buttons that pick the set, and a "Failed" mark), approved with it.

Four levels, each traceable to the next:

```
Key function (KF-nn)    what the user needs to do, in the owner's words
  Requirement (R-nn.n)  something checkable that would satisfy it
    Item                the work, from the queue (docs/queue.md)
      Evidence          tests, screenshots and merged pull requests
```

**Priority:** must, should, could or later. Must means the project is pointless
without it.

Evidence screenshots are numbered files in `docs/evidence/foundation/`.

**Method:** Test (automated, fails if broken), Demonstration (run it; screenshot
or output), Inspection (read code/files against the requirement), Analysis
(measurement or reasoning against a threshold).

**Status:** `planned`, `in progress`, `built`, `verified` or `accepted`.
`verified` is written only from an independent reviewer's verdict. `accepted`
means released with no problem raised by Taylor: Taylor accepts everything
released unless Taylor gives feedback on it ([decision 0009](decisions/0009-accepted-unless-feedback.md),
2026-12-17). Feedback turns it back into a fix.

## The key functions, at a glance

| KF | The function, as the owner would say it | Priority | Release | Status |
|---|---|---|---|---|
| KF-01 | Keep a library of my exercises | must | 1 | accepted |
| KF-02 | Build reusable workout plans | must | 1 | accepted |
| KF-03 | Build a split that repeats on a cycle and schedule it on my calendar | must | 1 | accepted |
| KF-04 | Swap a plan or an exercise when I need to | must | 1 | accepted |
| KF-05 | Log every set quickly at the gym, pre-filled from last time | must | 1 | accepted |
| KF-06 | See each exercise's whole history, PRs and progress | must | 2 | accepted |
| KF-07 | Keep a journal per workout and per day | should | 2 | accepted |
| KF-08 | Use it on my iPhone with bad gym wifi without losing my data | must | 1 | planned |
| KF-09 | See the training tips | could | 3 | planned |
| KF-10 | Track my bodyweight, height and whichever other body metrics I choose | should | 2 | accepted |
| KF-11 | See an overview of my body, gym and workout stats, with the cards I pick | should | 2 | accepted |
| KF-12 | Pull heart rate and other health data from Apple Health | later | — | planned |
| KF-13 | Plan and log runs, rides, hikes, swims and any other activity | should | 2 | accepted |
| KF-14 | Build warm-up routines and use them before a workout | should | 2 | accepted |
| KF-15 | Do supersets and circuits in plans, workouts and warm-ups | should | 3 | accepted |
| KF-16 | Get around the app easily, with a sleek look and a home screen that shows my day and my numbers | should | 4 | accepted |
| KF-17 | Know how long workouts and exercises take, with a timer while I train | should | 4 | accepted |
| KF-18 | Log a general calisthenics or kettlebell session by its duration, with ready-made warm-ups | should | 5 | accepted |
| KF-19 | See how my training splits between strength and cardio | should | 6 | accepted |
| KF-20 | Mark days I'm sick or resting on purpose; being sick never counts against me, and choosing rest gets recovery suggestions | should | 7 | accepted |
| KF-21 | Do everyday things without thinking about the app | should | 8 | accepted |
| KF-22 | Like looking at the app and using it, in a colour I choose | should | 9 | accepted |
| KF-23 | Warm up, cool down and stretch for what I train that day, and find any exercise, up to advanced calisthenics | should | 10 | accepted |
| KF-24 | See how my training, cardio, body and recovery are going, and add anything from anywhere | should | 11 | accepted |

---

## KF-01 Keep a library of my exercises

*Every exercise is a permanent "brick" that history hangs off.*

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-01.1 On first launch the library holds every exercise named in the brief's five plans, once each; "A or B" entries become two separate exercises | must | Test | W-01 | accepted | seed.test.ts "library holds every exercise…"; reviewer: met |
| R-01.2 You can create and edit an exercise's name, muscle group, equipment and kind (weight × reps, bodyweight reps, or timed) | must | Test, Demonstration | W-03 | accepted | exercises.test.ts create/edit; evidence 2, 8; reviewer: met |
| R-01.3 Archiving an exercise hides it from pickers but keeps it and its history; it can be restored; there is no delete | must | Test | W-03 | accepted | exercises.test.ts archiving; evidence 9, 10; reviewer: met |
| R-01.4 Two exercises cannot have the same name (ignoring case and surrounding spaces) | should | Test | W-03 | accepted | exercises.test.ts unique names; evidence 2; reviewer: met |

## KF-02 Build reusable workout plans

*A plan is an ordered list of exercises with targets, reusable across splits.*

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-02.1 A plan is an ordered list of exercises, each with target sets and a rep range (a seconds range for timed exercises); you can add, remove and reorder them | must | Test, Demonstration | W-04 | accepted | plans.test.ts plan builder (strict reorder); evidence 3, 6; reviewer: met |
| R-02.2 On first launch the five plans from the brief exist with the brief's exercises, order and targets | must | Test | W-01 | accepted | seed.test.ts "five plans match the brief"; reviewer: met |
| R-02.3 Duplicating a plan makes an independent copy: editing the copy does not change the original | must | Test | W-04 | accepted | plans.test.ts duplicating; reviewer: met |
| R-02.4 A plan entry can list alternate exercises (seeded for the brief's "A or B" entries) | should | Test | W-04 | accepted | plans.test.ts alternates; evidence 6; reviewer: met |
| R-02.5 Plans can be grouped into folders (one level); a plan is in one folder at most, and deleting a folder keeps its plans | should | Test, Demonstration | W-18 | accepted | folders.test.ts (create, rename, reorder, move, delete keeps plans, upgrade, backup); evidence w18/01, 02; reviewer: met |
| R-02.6 A folder can be duplicated, making independent copies of every plan in it | should | Test | W-18 | accepted | folders.test.ts duplicating a folder (targets, alternates, warm-up, independence); evidence w18/03; reviewer: met |

## KF-03 Build a split that repeats on a cycle and schedule it on my calendar

*Taylor's model: a split has a cycle of N days; a schedule puts a split on the calendar from a start date for a set length.*

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-03.1 A split has a cycle length (in days, entered as days or weeks) and one slot per day, each a plan or rest; several splits can exist | must | Test | W-05 | accepted | PR #4; reviewer: met (schedule/reschedule tests, evidence w05-w14) |
| R-03.2 On first launch the default split exists: 7-day cycle, Push, Pull, Legs & Abs, Rest, Chest/Back/Arms, Shoulders & Legs, Rest | must | Test | W-01 | accepted | seed.test.ts default split; reviewer: met |
| R-03.3 You can schedule a split from a start date for a length (days or weeks); every date in that range shows its planned workout or rest, and dates outside it show nothing | must | Test | W-05 | accepted | PR #4; reviewer: met (schedule/reschedule tests, evidence w05-w14) |
| R-03.4 Today's planned workout follows the calendar: a missed day does not shift later days | must | Test | W-05 | accepted | PR #4; reviewer: met (schedule/reschedule tests, evidence w05-w14) |
| R-03.5 Where two schedules overlap, the most recently created one decides the date | should | Test | W-05 | accepted | PR #4; reviewer: met (schedule/reschedule tests, evidence w05-w14) |
| R-03.6 A date can hold more than one workout (e.g. a bike ride in the morning and lifting in the evening), in a split day, an override or a rescheduled day; each has a time: morning, noon, evening or night by default, or a custom clock time | must | Test | W-05 | accepted | PR #4; reviewer: met (schedule/reschedule tests, evidence w05-w14) |
| R-03.7 The week runs Monday to Sunday by default; Settings can change the first day of the week | should | Test | W-05 | accepted | PR #4; reviewer: met (schedule/reschedule tests, evidence w05-w14) |

## KF-04 Swap a plan or an exercise when I need to

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-04.1 You can override a single date with a different plan or rest without changing the split | must | Test | W-05 | accepted | PR #4; reviewer: met (schedule/reschedule tests, evidence w05-w14) |
| R-04.2 You can permanently replace an exercise in a plan; the old exercise's past history is unchanged | must | Test | W-04 | accepted | plans.test.ts permanent swap; evidence 5; reviewer: met |
| R-04.3 During a session you can swap an exercise for that session only; its sets are logged against the substitute and the plan is unchanged | must | Test | W-06 | accepted | logging.test.ts swap tests; browser: Machine fly → Cable fly, plan unchanged; reviewer: met |
| R-04.4 *Move within the week:* moving a planned day to a later or earlier date in the same week puts it there; the other planned days from the earlier of the two dates on keep their order and move later only as far as needed, so rest days (and the day left empty) absorb the shift; nothing moves past the last day of the week (moving earlier added by Taylor, 2026-11-18) | must | Test | W-14 | accepted | PR #4; reviewer: met (schedule/reschedule tests, evidence w05-w14) |
| R-04.5 After a move within the week, if the number of rest days between the new date and the end of the week has gone down, the app says so before you confirm | must | Test | W-14 | accepted | PR #4; reviewer: met (schedule/reschedule tests, evidence w05-w14) |
| R-04.6 If the shifted workouts don't fit before the week ends, you choose: drop the trailing workouts, or pick which workouts to drop | must | Test | W-14 | accepted | PR #4; reviewer: met (schedule/reschedule tests, evidence w05-w14) |
| R-04.7 *Move all future:* shifting a schedule by N days (later or earlier) from a date moves every later planned day by N days, keeping the order and the rest days; the schedule's end moves by N days too; moving later leaves the skipped days as rest, moving earlier replaces what was planned on the days it now covers; days before both dates are unchanged | must | Test | W-14 | accepted | PR #4; reviewer: met (schedule/reschedule tests, evidence w05-w14) |
| R-04.8 You can quickly clear a planned day (make it rest), replace its workout with another plan, or add a second workout to it, for that date only | must | Test | W-14 | accepted | PR #4; reviewer: met (schedule/reschedule tests, evidence w05-w14) |
| R-04.9 Editing the workout on one date (add, remove or change exercises or targets) changes that date only; a button on that edited workout then lets you either update the plan everywhere or save it as a new plan for future splits | should | Test | W-14 | accepted | PR #4; reviewer: met (schedule/reschedule tests, evidence w05-w14) |

## KF-05 Log every set quickly at the gym, pre-filled from last time

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-05.1 You can log each set's weight and reps (seconds for timed exercises; reps with optional added weight for bodyweight) | must | Test | W-06 | accepted | logging.test.ts "three kinds"; reviewer: met |
| R-05.2 Each exercise's sets are pre-filled from the last session that exercise was done, whichever plan it was in | must | Test | W-06 | accepted | logging.test.ts pre-fill tests; evidence w06/02; reviewer: met |
| R-05.3 Tap targets on the logging screen are at least 44 × 44 points, and a pre-filled set is logged with one tap | must | Inspection, Demonstration | W-06 | accepted | browser size script: no control under 44×44 (incl. Clear, evidence w06/05); 1 tap per pre-filled set; reviewer: met after fix |
| R-05.4 Weights show in lb by default and in kg when set in Settings; switching units does not change stored values | must | Test | W-06 | accepted | units.test.ts; browser: 135 lb ↔ 61.23 kg; reviewer: met |
| R-05.5 Every logged set is saved the moment it is tapped, so closing the app mid-workout loses nothing | must | Test | W-06 | accepted | logSet writes at once; evidence w06/01 after reload; reviewer: met |
| R-05.6 Every set can carry a difficulty rating from 1 to 10, entered with one tap; it is shown next to that set in history and in the next session's pre-fill, because it is the main sign of being ready to go up in weight | must | Test, Demonstration | W-06 | accepted | logging stored and shown in pre-fill (evidence w06/02; reviewer: met); shown in history by W-08 (screenshot w08/01; reviewer: met) |
| R-05.7 Within one set you can record a weight change partway through (e.g. 5 reps at 135 lb then 3 at 115 lb) in a few taps; history and PRs count each part at its own weight | should | Test | W-06 | accepted | parts stored, 135→115 at rep 6 tested (reviewer: met); W-08 shows each part and counts each part at its own weight (test fails if later parts are ignored; reviewer: met after test fix) |
| R-05.8 Logging a set, its difficulty and a weight change each takes no more than a few seconds, so it fits in a rest period | must | Demonstration | W-06 | accepted | tap counts 1/1/3/3/4 counted in the browser; reviewer: met |
| R-05.9 Weight changes are recorded with their own button, separate from adjusting a set's planned weight and reps; you pick which set changed and at which rep, and every other set keeps its listed weight and reps. (Changed 2026-11-24: the Rep change button is removed; reps are changed by editing the set.) | should | Test, Demonstration | W-06, W-17 | accepted | W-06: logging.test.ts "only the chosen set changes"; evidence w06/04; reviewer: met. W-17: Rep change removed (evidence w17/02); reviewer: met |
| R-05.10 A set can be marked as taken to failure, with the number of reps reached (e.g. aimed for 10, failed after 8); the mark shows on the set and in the next session's pre-fill | should | Test | W-06 | accepted | logging.test.ts "failed"; evidence w06/01, 02; reviewer: met |
| R-05.11 During a workout the exercises can be put in the order they were actually done; that order is kept on the workout only, and the plan and later workouts keep the planned order | should | Test, Demonstration | W-17 | accepted | asrun.test.ts as-run order (6 tests); evidence w17/02, 04, 05; reviewer: met |
| R-05.12 An exercise whose target sets are all logged folds to one line and opens again with a tap | should | Test, Demonstration | W-17 | accepted | asrun.test.ts fold rule and summary; evidence w17/01, 03, 06, 07; reviewer: met, with the fold waiting for a rating or the next exercise (spec "As built") |

## KF-06 See each exercise's whole history, PRs and progress

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-06.1 An exercise's history shows every set logged for it (date, weight, reps) from any plan or split, in one list | must | Test | W-08 | accepted | history.test.ts (any plan, swap, scratch workout, archived); evidence w08/01 |
| R-06.2 Personal records shown per exercise: heaviest weight, and best estimated 1-rep max | should | Test | W-08 | accepted | records tests incl. parts at own weight |
| R-06.3 Estimated 1-rep max uses the Epley formula, only from sets of 1–12 reps | should | Test | W-08 | accepted | Epley test 225×5=262.5, 13 reps excluded |
| R-06.4 A chart shows weight and estimated 1-rep max over time | should | Demonstration | W-08 | accepted | chart points test; screenshot w08/01 |
| R-06.5 For a weight exercise, the app says when to add weight (changed by W-28: the rule is now R-06.10) | should | Test | W-21, W-28 | accepted | W-28: src/db/progression.test.ts (probe cases A–O as known answers); docs/evidence/w28/. Changed by W-28; review pending |
| R-06.6 The next weight after progress (changed by W-28: the rule is now R-06.11) | should | Test | W-21, W-28 | accepted | W-28: src/db/progression.test.ts (probe cases A–O as known answers); docs/evidence/w28/. Changed by W-28; review pending |
| R-06.7 A forecast of the estimated 1-rep max on History: now is the latest real estimate (sets of 1–10 reps, sessions under 90% of the 8-week best left out), the weekly rate is the Theil–Sen slope capped at 2.5% of now, 4 weeks ahead only with 4 sessions; needs 3 sessions over 14 days | should | Test, Demonstration | W-21, W-28 | accepted | W-28: src/db/progression.test.ts (probe cases A–O as known answers); docs/evidence/w28/. Changed by W-28; review pending |
| R-06.8 The predictions run inside the app on the phone, update by themselves after every logged set or workout, and work offline: no step on the PC, no export or script, no backend (Taylor, 2026-12-02) | should | Test, Inspection, Demonstration | W-21 | accepted | #92 model and src/db/progression.test.ts; screens PR; docs/evidence/w21/; acceptance-reviewer 2026-12-14: Accept after one fix (folded superset), re-check Accept. Not seen on the iPhone |
| R-06.9 The logging card and folded card show advice only for add weight, add reps or reset; History still shows the status ("On track: …"); a "Use 140 lb" button puts the advised weight on today's unlogged rows | should | Test, Demonstration | W-28 | accepted | progression.test.ts (probe A, isActionable); evidence w28 card-use-before/after. acceptance-reviewer 2026-12-14: Met (Accept after doc fixes). Not seen on the iPhone |
| R-06.10 When to progress: working sets are the sets at the heaviest weight (the heaviest set alone for a top set or pyramid); a session qualifies when every working set reached the top of the range, none to failure, none above the effort cap (a missing rating counts as at the cap); Conservative needs 2 such sessions in a row at effort 8 or less, Standard 1 at 9 or less, Aggressive 1 at 10 or less. The level is a setting (Off / Conservative / Standard default / Aggressive), kept in backups; an older backup restores as Standard; Off hides the advice and keeps the forecast | should | Test, Demonstration | W-28 | accepted | progression.test.ts (probes C, D, G, K; setting; backup); evidence w28 settings, history-on-track. acceptance-reviewer 2026-12-14: Met (Accept after doc fixes). Not seen on the iPhone |
| R-06.11 How much: the working weight plus 2.5% upper body or 5% lower body (quads, hamstrings, glutes, calves, lower back), 5% / 10% on Aggressive, rounded up to the smallest jump (a setting: 5 or 2.5 lb, 2.5 or 1.25 kg) and at least one jump; when one jump is over 10% of the weight, aim for the top of the range + 2 reps first | should | Test | W-28 | accepted | progression.test.ts (probes E, F, I, J). acceptance-reviewer 2026-12-14: Met (Accept after doc fixes). Not seen on the iPhone |
| R-06.12 After 3 sessions at one weight with no more total reps (2 on Aggressive, 4 on Conservative) the advice is a reset to a range 10–15% lighter, each end rounded down to 2.5 lb (1.25 kg) (range: Taylor, 2026-12-14); the Use button fills the nearest multiple of the smallest jump within or below the range (Taylor, 2026-12-14) | should | Test | W-28 | accepted | progression.test.ts (probe B, levels, light dumbbell, kg range, Use 50 for 50–52.5). acceptance-reviewer 2026-12-14: Met (range and Use changes re-reviewed). Not seen on the iPhone |

## KF-07 Keep a journal per workout and per day

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-07.1 Each workout session has a free-text note | should | Test | W-09 | accepted | journal.test.ts; saved after typing then tapping Back at once (browser); evidence w09/03; reviewer: met |
| R-07.2 Each day has a note with energy, sleep and soreness (1–5, optional) and free text | should | Test | W-09 | accepted | journal.test.ts (1–5, clear, empty removed, rest day); evidence w09/01, w09/02; reviewer: met |

## KF-08 Use it on my iPhone with bad gym wifi without losing my data

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-08.1 The app installs to the iPhone home screen and opens and works with no network after the first load | must | Demonstration | W-02 | planned | |
| R-08.2 Data is still there after closing the app, restarting the phone, and 8 days without opening it | must | Demonstration | W-02 | planned | |
| R-08.3 Export writes all data to a JSON file; importing that file into an empty app restores it exactly | must | Test | W-07 | accepted | round-trip test in src/db/backup.test.ts; browser check docs/evidence/w07/; reviewer: met |
| R-08.4 Importing a damaged or wrong file is refused with a message, and existing data is left unchanged | must | Test | W-07 | accepted | 9 refusal tests and an all-or-nothing test compare all data before and after; reviewer: met after test fix |

## KF-09 See the training tips

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-09.1 The four training tips from the brief are visible in the app | could | Demonstration | W-10 | planned | |

## KF-10 Track my bodyweight, height and whichever other body metrics I choose

*Taylor, 2026-11-18: bodyweight and height are the defaults; every other metric
is optional and the user chooses what to see. Entries come as often as the user
makes them; show the real data and a rolling average.*

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-10.1 You can log bodyweight with a date (several days, any gaps); entries can be edited and deleted | should | Test | W-11 | accepted | body.test.ts (gaps, replace, edit, delete); browser replace prompt; reviewer: met |
| R-10.2 You can record height; it is kept as the current value and used wherever height is needed | should | Test | W-11 | accepted | body.test.ts; 5 ft 10.5 in shown as 5′ 10.5″; reviewer: met |
| R-10.3 A bodyweight chart shows every real entry and a 7-day rolling average, where the average for a date uses only entries from that date and the 6 days before it; a gap in entries leaves a gap, not an invented value | should | Test, Demonstration | W-11 | accepted | worked example 180/182/179 → 180/181/179 in tests and chart (w11/02); reviewer: met |
| R-10.4 In Settings you can switch on optional metrics: body measurements (waist, chest, hips, upper arm, thigh, neck, calf), body fat %, progress photos, and custom metrics you name with a unit; switched-off metrics are hidden but their data is kept | should | Test | W-11 | accepted | switch off keeps entries; custom metrics (tests, browser, w11/03); reviewer: met |
| R-10.5 Each switched-on numeric metric can be logged by date and shows its own history and chart | should | Test | W-11 | accepted | each metric page has list, entry and chart; reviewer: met |
| R-10.6 Progress photos are taken or picked on the phone, stored only on the phone, shown by date, and included in the export | could | Test, Demonstration | W-11 | accepted | photos stored, shrunk to 1600 px (439 KB measured), backup byte-for-byte test (w11/04); reviewer: met |
| R-10.7 Bodyweight and measurements store in pounds and inches and display in kg and cm when the unit setting is metric | should | Test | W-11 | accepted | kg/cm display tests; browser 81 kg, 83.8 cm and back; reviewer: met |

## KF-11 See an overview of my body, gym and workout stats, with the cards I pick

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-11.1 A Stats screen shows cards; available cards include current bodyweight and its 7-day average, workouts this week and this month, total sets and volume this week, recent PRs, and the latest value of each switched-on metric | should | Test, Demonstration | W-12 | accepted | stats.test.ts (known answers for each card, week setting, PRs); evidence w12/01; reviewer: met |
| R-11.2 You can choose which cards appear and their order; the choice is kept | should | Test | W-12 | accepted | stats.test.ts (show, hide, order, metric cards return); browser: kept after reload (w12/02); reviewer: met |

## KF-12 Pull heart rate and other health data from Apple Health

*A goal for later. A web app cannot read Apple Health directly. The candidate
routes are an iOS Shortcut that reads Health data and hands it to the app, or
importing the file Health exports. W-13 is a spike to find out which works on
Taylor's phone before any requirement is written.*

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-12.1 To be written after the W-13 spike | later | — | W-13 | planned | |

## KF-13 Plan and log runs, rides, hikes, swims and any other activity

*Taylor, 2026-11-18: the app is not only for lifting. Type and duration at the
least; distance by default; calories estimated; other details optional.*

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-13.1 Activities are a kind of exercise: run, walk, bike, hike, swim, row and elliptical are built in, and you can add your own | should | Test | W-15 | accepted | activities.test.ts (7 built-ins, upgrade leaves an existing Run alone, custom activity); browser: Rock climbing added; reviewer: met |
| R-13.2 An activity is logged with duration and distance (miles or km by the unit setting); distance can be left out for activities without one | should | Test | W-15 | accepted | tests for duration and distance, none for elliptical; browser 30 min 8 mi with ± taps; reviewer: met |
| R-13.3 Optional fields per activity: effort 1–10, average heart rate, and calories typed in by hand | should | Test | W-15 | accepted | effort, heart rate, typed calories (tests; browser w15/02); reviewer: met |
| R-13.4 If calories are not typed in, the app estimates them from the activity's standard MET value, the duration and your latest bodyweight, and labels the number as an estimate | should | Test | W-15 | accepted | worked example 30 min bike at 180 lb = 305 kcal in tests and browser (w15/01); bodyweight on or before the date; reviewer: met |
| R-13.5 Activities can go in plans and splits like lifting exercises, so a day can hold "Bike ride 45 min" | should | Test | W-15 | accepted | activity in a plan with 45 min · 12 mi target (tests, browser); reviewer: met |

## KF-14 Build warm-up routines and use them before a workout

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-14.1 You can build named warm-up routines: an ordered list of moves, each with reps or a time | should | Test | W-16 | accepted | warmups.test.ts (build, edit, reorder, refuse bad moves); evidence w16/01; reviewer: met |
| R-14.2 A plan can have a warm-up routine attached; starting that workout shows the warm-up first, and each move is checked off with one tap | should | Test, Demonstration | W-16 | accepted | warmups.test.ts (attach, copies keep it, checks, copy at start, backup); browser: card first, one tap each, folds, survives reload (w16/02, w16/03); reviewer: met |

## KF-15 Do supersets and circuits in plans, workouts and warm-ups

Added 2026-11-24 from Taylor's first real workout; approved with the W-19 spec.

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-15.1 Two or more exercises in a row in a plan can be grouped as a superset or circuit with a number of rounds; each keeps its own targets, and duplicating the plan copies the group | should | Test, Demonstration | W-19 | accepted | groups.test.ts (make, refuse, change, ungroup, take out, reorder, duplicate); evidence w19/06, 07; reviewer: met |
| R-15.2 A group is logged round by round, one tap per set; every set is saved under its own exercise, so history, PRs and pre-fill are unchanged | should | Test, Demonstration | W-19 | accepted | groups.test.ts logging rounds and pre-fill; evidence w19/01-05, 11; reviewer: met (Weight change, Failed and Swap inside a group read in code, not shown) |
| R-15.3 A warm-up routine can have rounds, and each move is checked off in each round | should | Test | W-19 | accepted | groups.test.ts warm-up rounds; evidence w19/08, 09; reviewer: met |
| R-15.4 Circuit exercises (kettlebell, calisthenics) come from the library, and timed moves log seconds | should | Test | W-19 | accepted | groups.test.ts kettlebell + plank circuit; evidence w19/10; reviewer: met |

## KF-16 Get around the app easily, with a sleek look and a home screen that shows my day and my numbers

Added 2026-11-25 from Taylor's UI review answers (navigation option A, "Program" and "Workout", Plate look, light and dark). Spec W-20 approved by Taylor 2026-11-25; built in eight slices the same day (PRs #44–#50 plus slice 8).

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-16.1 Every screen uses the Plate design system (docs/design/design-system.md; replaced by R-22.1) | should | Demonstration | W-20 | accepted | W-20 PRs #44–#50 and slice 8; evidence in docs/evidence/w20/ |
| R-16.2 The app follows the phone's light/dark setting, with Auto, Light and Dark in Settings; every colour pair passes WCAG AA in both modes | should | Test, Demonstration | W-20 | accepted | W-20 PRs #44–#50 and slice 8; evidence in docs/evidence/w20/ |
| R-16.3 Four tabs (Home, Calendar, Library, Progress) with icons and labels; the current tab is announced; old links still work | should | Test, Demonstration | W-20 | accepted | W-20 PRs #44–#50 and slice 8; evidence in docs/evidence/w20/ |
| R-16.4 Home shows today's workout with Start, this week's new PRs, workouts and minutes, and trends: bodyweight (tap to add), week streak, weekly volume and plan adherence | should | Test, Demonstration | W-20 | accepted | W-20 PRs #44–#50 and slice 8; evidence in docs/evidence/w20/ |
| R-16.5 Library holds Programs, Workouts, Exercises and Warm-ups behind one switch; screens say Program and Workout, stored data is unchanged | should | Test, Demonstration | W-20 | accepted | W-20 PRs #44–#50 and slice 8; evidence in docs/evidence/w20/ |
| R-16.6 Progress holds PRs, stats, body metrics and charts; an exercise opens on its history | should | Demonstration | W-20 | accepted | W-20 PRs #44–#50 and slice 8; evidence in docs/evidence/w20/ |
| R-16.7 Adding bodyweight takes 2 taps plus typing; rare and risky actions sit in a "…" menu; the calendar shows done, planned and missed days differently | should | Demonstration | W-20 | accepted | W-20 PRs #44–#50 and slice 8; evidence in docs/evidence/w20/ |

## KF-17 Know how long workouts and exercises take, with a timer while I train

Added 2026-11-25 from Taylor's answer on minutes exercised. Spec W-25 approved by Taylor 2026-11-25.

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-17.1 Start workout starts a timer shown on the logging screen; it can be paused and resumed, and paused time is not counted | should | Test, Demonstration | W-25 | accepted | #58; src/db/timer.test.ts; docs/evidence/w25/timer-*.jpg; final W-25 review (acceptance-reviewer, 2026-11-27): Met. Not seen on the iPhone |
| R-17.2 The timer stops at the last target set's tick and runs on if more sets are logged; the workout ends at the last tick | should | Test, Demonstration | W-25 | accepted | #56, #58; timing.test.ts, timer.test.ts; timer-stopped-*.jpg; final W-25 review (acceptance-reviewer, 2026-11-27): Met |
| R-17.3 Each exercise gets the time before its own ticks (3 s per rep for its first set), so alternating supersets and exercises added mid-workout are timed correctly | should | Test | W-25 | accepted | #56, #57; src/db/timing.test.ts known answers; checked on Taylor's backup; final W-25 review (acceptance-reviewer, 2026-11-27): Met |
| R-17.4 Exercise history shows an average time; workouts show about N min, from the last 5 times | should | Test, Demonstration | W-25 | accepted | #60; src/db/averages.test.ts; history-average-*, home-about-min-*, library-about-min-*.jpg; final W-25 review (acceptance-reviewer, 2026-11-27): Met |
| R-17.5 Minutes exercised uses the timed workout duration | should | Test | W-25 | accepted | #60; home.test.ts (four old-rule tests rewritten, as R-17.5 replaces that rule); final W-25 review (acceptance-reviewer, 2026-11-27): Met |
| R-17.6 Edit screens save as you change, except where a button is better (listed in the W-25 spec) | should | Demonstration | W-25 | accepted | #62 and the warm-up move fix in the W-25 finish PR; browser demonstration by the author (exercise edit, renames, superset, warm-up move); re-check: the warm-up fix met, but a change still in a box could be lost when the editor closes; guarded in cfcc580 (not re-reviewed; this browser cannot show the gap). Not seen on the iPhone |
| R-17.7 Each exercise in a workout shows a predicted time from its own pace per set (last 5), with a starting estimate when never done | should | Test | W-22 | accepted | #68, #70; src/db/prediction.test.ts, predictions.test.ts; final W-22 review (acceptance-reviewer, 2026-11-30): Met. Not seen on the iPhone. Accuracy re-check (`--predict`, 25% line) waits until workouts repeat (Taylor: "Build, re-check later") |
| R-17.8 A workout's predicted time is set-up + its exercises + the time between exercises, from the last 5 workouts | should | Test | W-22 | accepted | #68, #70; known answers in prediction.test.ts and predictions.test.ts (straight sets, superset, never done, no history); final W-22 review (acceptance-reviewer, 2026-11-30): Met. Not seen on the iPhone. Accuracy re-check (`--predict`, 25% line) waits until workouts repeat (Taylor: "Build, re-check later") |
| R-17.9 The workout screen shows the prediction with each exercise's time; Home and Library show "about N min" from it; it follows edits at once | should | Test, Demonstration | W-22 | accepted | #70; predictions.test.ts ("follows edits at once"); docs/evidence/w22/workout-predicted-*, library-predicted-light, home-predicted-dark.jpg; final W-22 review (acceptance-reviewer, 2026-11-30): Met. Not seen on the iPhone |
| R-17.10 A program shows each day's predicted time and the total for one cycle | should | Test, Demonstration | W-22 | accepted | #72; predictions.test.ts (program tests); docs/evidence/w22/program-week-*.jpg; final W-22 review (acceptance-reviewer, 2026-11-30): Met. Not seen on the iPhone |
| R-17.11 During a workout, "about N min left" shows under the timer | should | Test, Demonstration | W-22 | accepted | #73; predictions.test.ts (time-left tests); docs/evidence/w22/timer-left-*.jpg; final W-22 review (acceptance-reviewer, 2026-11-30): Met. Not seen on the iPhone |
| R-17.12 A finished workout's time can be set by hand and cleared; while set it replaces the worked-out time in minutes exercised, averages and predictions | should | Test, Demonstration | W-26 | accepted | W-26 PR; src/db/override.test.ts; docs/evidence/w26/*.jpg; acceptance-reviewer re-check 2026-12-01: Met. Not seen on the iPhone |
| R-17.13 An exercise's time in a finished workout can be set by hand and cleared; while set it replaces that exercise's time in its average and pace | should | Test | W-26 | accepted | W-26 PR; src/db/override.test.ts; acceptance-reviewer re-check 2026-12-01: Met. Not seen on the iPhone |

## KF-18 Log a general calisthenics or kettlebell session by its duration, with ready-made warm-ups

Added 2026-11-30 from Taylor's request. Spec W-27 drafted 2026-11-30, waiting for Taylor's approval.

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-18.1 Built-in "Calisthenics" and "Kettlebell" activities log a duration (no distance), with effort and estimated calories, and count in minutes exercised | should | Test | W-27 | accepted | W-27 PR; src/db/general.test.ts; docs/evidence/w27/home-minutes-45.png; acceptance-reviewer 2026-12-01: Met. Not seen on the iPhone |
| R-18.2 Ready-made "Calisthenics (general)" and "Kettlebell (general)" workouts hold their activity with a target duration that can be changed | should | Test, Demonstration | W-27 | accepted | W-27 PR; src/db/general.test.ts; docs/evidence/w27/library-workouts.jpg, calisthenics-workout.jpg, kettlebell-started.jpg; acceptance-reviewer 2026-12-01: Met. Not seen on the iPhone |
| R-18.3 Ready-made calisthenics and kettlebell warm-ups can be attached to any workout | should | Test, Demonstration | W-27 | accepted | W-27 PR; src/db/general.test.ts; docs/evidence/w27/library-warmups.jpg, kettlebell-warmup-moves.jpg; acceptance-reviewer 2026-12-01: Met. Not seen on the iPhone |
| R-18.4 Existing data gets the new items on update without changes to Taylor's own items or duplicates; older backups still restore | should | Test | W-27 | accepted | W-27 PR; src/db/general.test.ts (v7 upgrade, no duplicates, v7 backup); acceptance-reviewer 2026-12-01: Met. Not seen on the iPhone |

## KF-19 See how my training splits between strength and cardio

Added 2026-12-14 with the W-23 spec (approved by Taylor 2026-12-02 by delegation, defaults).

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-19.1 Each workout's minutes split into cardio (activities except Calisthenics and Kettlebell) and strength (the rest); for any week they add up to minutes exercised | should | Test | W-23 | accepted | src/db/balance.test.ts (14 known-answer tests); docs/evidence/w23/; acceptance-reviewer 2026-12-14: Met. Not seen on the iPhone |
| R-19.2 Progress shows this week's strength and cardio minutes with cardio's share, and the last 8 weeks as stacked bars | should | Test, Demonstration | W-23 | accepted | src/db/balance.test.ts (14 known-answer tests); docs/evidence/w23/; acceptance-reviewer 2026-12-14: Met. Not seen on the iPhone |
| R-19.3 Progress shows overall strength and cardio totals since the first workout | should | Test | W-23 | accepted | src/db/balance.test.ts (14 known-answer tests); docs/evidence/w23/; acceptance-reviewer 2026-12-14: Met. Not seen on the iPhone |
| R-19.4 The balance is worked out on the phone and updates by itself after a workout is logged, finished or retimed | should | Test, Inspection | W-23 | accepted | src/db/balance.test.ts (14 known-answer tests); docs/evidence/w23/; acceptance-reviewer 2026-12-14: Met. Not seen on the iPhone |

## KF-20 Mark days I'm sick or resting on purpose

Added 2026-12-17 from Taylor's request. Spec: [W-30](specs/W-30-sick-and-rest-days.md), approved by Taylor 2026-12-17 with the six defaults.
Taylor's words: being sick is not punished and keeps the streak; choosing rest
does not keep the streak; recovery suggestions on chosen rest days only, not
sick days; future days can be marked for rest.

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-20.1 Any date (past, today or future) can be marked **Sick** or **Rest**, from Home for today and from the date in Calendar; one mark per date, which can be changed or cleared | should | Test, Demonstration | W-30 | accepted | src/db/sickrest.test.ts (19 tests; breaking the sick rules fails 5); docs/evidence/w30/. No independent review. Not seen on the iPhone; e2e/mistakes.spec.ts (W-36: lost for past and future days in v0.15.0 and v0.16.0, back in the next release) |
| R-20.2 A marked day's planned workouts are skipped, not moved; the calendar shows the day as Sick or Rest instead of missed or planned | should | Test, Demonstration | W-30 | accepted | src/db/sickrest.test.ts (19 tests; breaking the sick rules fails 5); docs/evidence/w30/. No independent review. Not seen on the iPhone |
| R-20.3 A sick day is never counted against Taylor: its planned workouts leave adherence, and a week with a sick day keeps the week streak alive | should | Test | W-30 | accepted | src/db/sickrest.test.ts (19 tests; breaking the sick rules fails 5); docs/evidence/w30/. No independent review. Not seen on the iPhone |
| R-20.4 A rest day gets no such protection: its planned workouts still count in adherence and it does not keep the streak alive | should | Test | W-30 | accepted | src/db/sickrest.test.ts (19 tests; breaking the sick rules fails 5); docs/evidence/w30/. No independent review. Not seen on the iPhone |
| R-20.5 A rest day (not a sick day) shows 2 to 4 recovery suggestions, worked out on the phone from the last 7 days of training and that day's note | should | Test, Demonstration | W-30 | accepted | src/db/sickrest.test.ts (19 tests; breaking the sick rules fails 5); docs/evidence/w30/. No independent review. Not seen on the iPhone |
| R-20.6 The marks go into backups and come back on restore | should | Test | W-30 | accepted | src/db/sickrest.test.ts (19 tests; breaking the sick rules fails 5); docs/evidence/w30/. No independent review. Not seen on the iPhone |

## KF-21 Do everyday things without thinking about the app

Added 2026-12-23 from Taylor's request: "I want this app to be easy and
desireable to use… use whatever industry standard ui and app features." Found
by [user tests](user-tests.md) and by comparing with other workout apps. No spec.

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-21.1 From Home, any saved workout or an empty one starts in two taps; an empty one can be kept as a workout afterwards | should | Test | W-31 | accepted | src/db/usertest.test.ts; e2e/new-user.spec.ts. Not seen on the iPhone |
| R-21.2 Ticking a set starts a rest timer (off, or 30 seconds to 3 minutes; an exercise can have its own); it can be made longer, shorter or skipped, survives leaving the app, waits for the whole round in a superset, and makes a sound at the end while the app is open | should | Test, Demonstration | W-31 | accepted | e2e/lifter.spec.ts. The sound was not heard. Not seen on the iPhone |
| R-21.3 A set that beats every earlier one says so when it is ticked | should | Test | W-31 | accepted | src/db/usertest.test.ts; e2e/lifter.spec.ts. Not seen on the iPhone |
| R-21.4 Finish says when planned sets are missing, and then shows time, sets, weight lifted, records and last time | should | Test, Demonstration | W-31 | accepted | src/db/usertest.test.ts; e2e/new-user.spec.ts. Not seen on the iPhone |
| R-21.5 A workout can be discarded and a set deleted, each with Undo | should | Test | W-31 | accepted | src/db/usertest.test.ts; e2e/mistakes.spec.ts. Not seen on the iPhone |
| R-21.6 An open workout is one tap away from every screen, and still offered the next morning | should | Test | W-31 | accepted | src/db/usertest.test.ts; e2e/mistakes.spec.ts. Not seen on the iPhone |
| R-21.7 A workout can be logged for a day gone by; its time is an estimate and leaves averages and pace alone | should | Test | W-31 | accepted | src/db/usertest.test.ts; e2e/mistakes.spec.ts. Not seen on the iPhone |
| R-21.8 An exercise can be added to one workout only, and one that doesn't exist can be made on the way | should | Test | W-31 | accepted | src/db/usertest.test.ts; e2e/lifter.spec.ts, new-user.spec.ts. Not seen on the iPhone |
| R-21.9 Barbell sets show the plates for each side, for the bar chosen in Settings | should | Test | W-31 | accepted | src/db/usertest.test.ts; e2e/new-user.spec.ts. Not seen on the iPhone |
| R-21.10 An impossible weight, rep count or time is refused, and the message shows at the set | should | Test | W-31 | accepted | src/db/usertest.test.ts; e2e/mistakes.spec.ts. Not seen on the iPhone |
| R-21.11 Back returns to the place you left; a card that folds never moves the set you are tapping | should | Test | W-31 | accepted | e2e/lifter.spec.ts (Chromium; Safari holds its place differently). Not seen on the iPhone |
| R-21.12 Progress shows sets by muscle and every past workout, a chart point can be read by tapping, and all sets can be saved as a spreadsheet | should | Test, Demonstration | W-31 | accepted | src/db/usertest.test.ts; e2e/looking-back.spec.ts. Not seen on the iPhone |
| R-21.13 Every screen fits a 320 px phone and 135% text, and passes the automatic WCAG 2.2 AA checks in light and dark | should | Test | W-31 | accepted | e2e/every-screen.spec.ts. Not seen on the iPhone |

## KF-22 Like looking at the app and using it, in a colour I choose

Added 2026-12-26. Taylor: "I don't love the look and feel of the app", then chose
from mock-ups; the answers are in [decision 0010](decisions/0010-one-colour-one-set-at-a-time.md). No spec.

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-22.1 Every screen follows the [design system](design/design-system.md) of W-32 (replaces R-16.1) | should | Demonstration | W-32 | accepted | docs/evidence/w32/. Not seen on the iPhone |
| R-22.2 Settings offers Lime (the default), Blue, Green, Red and Black; the choice stays, and works in light and dark | should | Test, Demonstration | W-32 | accepted | src/theme.test.ts; e2e/looking-back.spec.ts |
| R-22.3 Text and shapes with a meaning are readable in every colour, light and dark (WCAG 2.1 AA) | should | Test | W-32 | accepted | src/ui/palette.test.ts; e2e/every-screen.spec.ts |
| R-22.4 A workout shows one set at a time: weight, reps, Done, then the rest with the clock and what comes next | should | Test, Demonstration | W-32 | accepted | e2e/lifter.spec.ts, new-user.spec.ts |
| R-22.5 The whole workout is one tap away, and any exercise in it can be done next; every set can still be seen and changed at once | should | Test | W-32 | accepted | e2e/lifter.spec.ts |
| R-22.6 Tapping a day on Home or in Calendar shows everything done or planned that day, with what can be done about it | should | Test, Demonstration | W-32 | accepted | src/db/look.test.ts; e2e/looking-back.spec.ts, mistakes.spec.ts |
| R-22.7 Notes stand out from everything else, and this week's are on Home | should | Test, Demonstration | W-32 | accepted | e2e/looking-back.spec.ts |
| R-22.8 Progress opens on one lift, week by week, and remembers which (R-16.4: minutes, volume and trends moved here from Home) | should | Test, Demonstration | W-32 | accepted | src/db/look.test.ts; e2e/looking-back.spec.ts |

Totals: 32 must, 107 should, 2 could, 1 later.

## KF-23 Warm up, cool down and stretch for what I train that day, and find any exercise

Added 2026-12-26. Taylor: warm-ups "can be different depending on the primary
focus of the day's exercise… having some preset things would be good", "varied
and advanced calisthenics, exercises, and stretches", "we should definitely add
cool downs". No spec; how it works is in [decision 0011](decisions/0011-routines-follow-the-day.md).

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-23.1 A workout starts with a warm-up and ends with a cool-down that fit what it trains, without setting anything up; one can be picked for a workout instead, or none, or changed for today only, or all of it turned off | should | Test, Demonstration | W-33 | accepted | src/db/routines.test.ts; e2e/warming-up.spec.ts |
| R-23.2 A warm-up, cool-down or stretching session goes one move at a time: reps have Done; timed moves count down by themselves with time to get ready and to change sides, a sound, pause, skip and back | should | Test, Demonstration | W-33 | accepted | src/routine.test.ts; e2e/warming-up.spec.ts. The sound was not heard, only checked in code |
| R-23.3 There are ready-made warm-ups and cool-downs for ten kinds of day, and stretching sessions to do on their own | should | Test | W-33 | accepted | src/db/routines.test.ts; e2e/warming-up.spec.ts |
| R-23.4 A routine is put together by picking from a list of moves that say how they go, from any exercise, or in your own words; it can take over a kind of day | should | Test, Demonstration | W-33 | accepted | e2e/warming-up.spec.ts |
| R-23.5 A cool-down does not make the workout longer in history, averages and predictions | should | Test | W-33 | accepted | e2e/warming-up.spec.ts |
| R-23.6 The app knows 288 exercises with how to do each, its level and equipment, a good part of them bodyweight and advanced; one joins yours when you use it, also while planning or swapping | should | Test, Demonstration | W-33 | accepted | src/db/library.test.ts; e2e/finding-exercises.spec.ts |
| R-23.7 Fifteen skills (handstand, muscle-up, front lever, planche, splits and more) go step by step, with what to reach before the next step, and find your place from what you have logged | should | Test, Demonstration | W-33 | accepted | src/db/library.test.ts; e2e/finding-exercises.spec.ts |
| R-23.8 The update keeps everything: picked and changed warm-ups stay, no duplicates, older backups restore | must | Test | W-33 | accepted | src/db/routines.test.ts; update from v0.15.0 rehearsed, see the journal |
| R-23.9 The backup reminder on Home can be snoozed (until tomorrow, for 3 days or a week) or turned off, and turned on again in Settings | should | Test | W-35 | accepted | src/db/backup.test.ts; e2e/looking-back.spec.ts |

## KF-24 See how my training, cardio, body and recovery are going, and add anything from anywhere

Added 2026-12-26. Taylor: "it feels like random exercises are … displayed and I
have to scroll too far to see body weight information", "maybe a graph could show
multiple exercises", "navigation is clunky in general", "all weight lighting
centric and does not account for cardio and other types of metrics". Picked from
drawings ([progress-options](design/progress-options/README.md)): the overview,
and one graph for the lifts. How the numbers are worked out is in
[decision 0012](decisions/0012-progress-against-your-own-usual.md).

| Requirement | Priority | Method | Item | Status | Evidence |
|---|---|---|---|---|---|
| R-24.1 Progress opens on strength, cardio, body and recovery together, with your weight in sight without scrolling and a few things worth knowing; each opens its own page | should | Test, Demonstration | W-34 | accepted | e2e/progress.spec.ts; docs/evidence/w34/ |
| R-24.2 Pages change by tap or by swipe and stay in reach while scrolling; Progress reopens on the page you left; one choice of time (4 weeks, 3 months, 1 year, all) goes for all of them | should | Test | W-34 | accepted | e2e/progress.spec.ts; src/tabs.test.ts |
| R-24.3 Your lifts share one graph, in percent since the start, with one lit up that you can read week by week; the app picks one lift for each movement, always in the same order, and you can choose up to 8 yourself | should | Test, Demonstration | W-34 | accepted | src/db/progress.test.ts; e2e/progress.spec.ts |
| R-24.4 "Now" is the last 7 days, not the calendar week, so a Monday isn't empty; it is set against your own usual | should | Test | W-34 | accepted | src/db/progress.test.ts |
| R-24.5 Cardio has its own page: minutes against a goal you can change, pace, distance, heart rate if you enter it, and what you did | should | Test, Demonstration | W-34 | accepted | src/db/progress.test.ts; e2e/progress.spec.ts |
| R-24.6 Body shows the trend of your weight, not single weigh-ins, and your measurements with what changed; weigh in from there | should | Test, Demonstration | W-34 | accepted | src/db/progress.test.ts; e2e/progress.spec.ts |
| R-24.7 Recovery shows sleep, energy, soreness, training load and rest from what you enter yourself, with no made-up score | should | Test, Demonstration | W-34 | accepted | src/db/progress.test.ts; e2e/progress.spec.ts |
| R-24.8 A round + on every tab adds a workout, cardio, bodyweight, how you feel, a photo or measurement, or a sick or rest day, for today or any other day, with Undo | should | Test, Demonstration | W-34 | accepted | e2e/adding.spec.ts; src/db/progress.test.ts |
| R-24.9 Nothing already logged changes, and with two years of data a page opens in about a second or less | must | Test | W-34 | accepted | src/db/stats.test.ts (speed); no change to the database |

Changes to earlier ones: R-11.1 and R-11.2 (the cards are now "In numbers", at the
end of the overview, still yours to choose and order; bodyweight, records and
muscles have their own places), R-16.6 and R-22.8 (Progress opens on the overview
or the page you left, not on one lift), R-19.2 and R-19.3 (strength and cardio
minutes follow the choice of time, "All time" included, instead of 8 weeks and a
total).

## Riskiest assumption

**An iPhone home-screen web app keeps its data indefinitely.** Safari can clear
website storage after 7 days without a visit; home-screen apps are said to be
exempt. If that is false on Taylor's phone, local-only storage is unsafe and the
plan needs a backup or sync design. Tested by W-02, right after the skeleton.

## Out of scope

- Accounts, sign-in, multiple users, cloud sync or cloud backup (JSON export is the backup)
- Reading Apple Health directly, until the W-13 spike shows a way (KF-12)
- Nutrition or calorie tracking (the calorie tip is shown as text only)
- Interval timers for workouts (timed warm-up, cool-down and stretching moves moved into scope as R-23.2 on 2026-12-26; the rest timer as R-21.2 on 2026-12-23; warm-up routines moved into scope as KF-14 on 2026-11-18; supersets and circuits as KF-15 on 2026-11-24)
- Android-specific testing (it should work, but only iPhone is checked)

## Assumptions to confirm

1. **Hosting:** GitHub Pages (Taylor has GitHub Pro, confirmed 2026-11-08). The
   site deploys from `main`, so the first iPhone test (W-02) needs a first
   release, which waits for Taylor's OK.
2. **Weights are stored in pounds** at full precision; kg is a display setting
   converted on screen.
3. **Timed exercises** (plank) log seconds; **walking lunges** log reps per leg.
4. **Plans can be deleted**; past sessions keep the plan's name. Exercises can
   only be archived.
5. **The default split's Day 1 is Push**; scheduling it from a Monday gives the
   brief's Mon–Sun layout.
6. **Release 1** (plan, schedule, log, export, install) comes before history,
   PRs and journal.
7. **Body metrics and the stats overview ship in release 2**, with history and
   journal (Taylor, 2026-11-18).
8. **Measurement list:** waist, chest, hips, upper arm, thigh, neck, calf. Others
   can be added as custom metrics.
9. **Progress photos** make the export file much larger; the size per photo is
   measured when W-11 is built.
