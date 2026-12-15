# W-21: Progression predictions

Status: approved by Taylor 2026-12-02 (delegated, defaults): Taylor said "For now approve the next specs"; the default answers below stand until Taylor changes them. Amended 2026-12-02 with Taylor's requirement that it works continuously on the phone (R-06.8, answers 7 and 8)
Cleared to run unattended: yes (every line below can be shown by a test or a screenshot; the answers are defaults Taylor can overrule)
Satisfies: KF-06, R-06.5–R-06.8 (new)

## Goal

Taylor decides when to add weight by looking at last time's reps and how hard
they felt (W-08). This makes the app say it: for each weight exercise, whether
you are ready to add weight, what the next weight is, and where your estimated
1-rep max is heading. W-08 already estimates a 1-rep max per set (Epley, 1 to 12
reps); this adds the rule for adding weight and a forecast from the trend. It is
advice only: nothing pre-filled, logged or stored changes.

Taylor, 2026-12-02: "I would prefer the feature to predict increased sets and
max single weight lifts etc to be something that works continuously from my
phone. From the app." So it runs in the app, by itself, with nothing to do on
the PC. "Increased sets" is when to add a set or weight and the next weight;
"max single weight lifts" is the predicted 1-rep max.

## Done when

- *R-06.5 Ready to add weight.* For a weight exercise in a plan slot with a rep
  range, the app looks at the last workout it was done in (history follows the
  exercise) and takes the working weight: the heaviest weight of that
  workout's sets (a set's weight and reps are its first part's). It is **ready**
  when at least the slot's target sets at that weight each reached the top of
  the range, none was marked to failure, and none was rated 10 (answer 1).
  Otherwise it is **not yet**, and says which reps to beat. — test (known
  answers: ready; one set short; failure mark; a 10; warm-up sets at a lighter
  weight ignored; a drop set counted by its first part; no history)
- *R-06.6 Next weight.* Ready: next weight = the next 5 lb or 2.5 kg
  step above the working weight, by the unit setting (the existing `WEIGHT_STEP`,
  same rule as the ± button: 135 → 140 lb, 139 → 140 lb, 61.23 → 62.5 kg), on
  that step in the display unit (answer 2). Not yet: stay at the working weight.
  When one step would add more than 10% to the working weight (light
  dumbbells: 15 → 20 lb is a third more) and fewer than 5 sets reached the top,
  ready means **add a set** at the same weight instead (answer 7). — test (lb and
  kg known answers; the add-a-set case; stored pounds never change)
- *R-06.7 Predicted 1-rep max.* From each workout's best estimated 1-rep max in
  the last 8 weeks, a straight-line trend (least squares by date) gives
  "Estimated 1-rep max now about N; in 4 weeks about M (+X a week)" (answer 3).
  Needs at least 3 workouts spread over at least 14 days; otherwise
  "Not enough workouts yet for a forecast (3 over 2 weeks)". A falling trend is
  shown as it is. — test (known answers: rising, flat, falling, too few)
- *Where it shows (answer 4).* The exercise's History screen gets a "Next time"
  panel above the records: the ready / not yet line, the next weight and the
  forecast. On the logging screen, each weight exercise's card gets one line
  under its name: "Today: try 140 lb" or "Today: 135 lb × 8 on every set",
  from last time; once today's target sets are logged it changes by itself to
  the verdict for next time from today's sets (answer 8). The
  History panel uses the range of the plan slot the exercise was last logged in;
  with no slot it shows only the forecast. — test, demonstration (screenshots
  at 390 wide, light and dark)
- Weight exercises only (answer 5). Bodyweight, timed and activities show
  nothing new.
- *R-06.8 On the phone, by itself.* Everything above is worked out inside the
  app from the data on the phone: no step on the PC, no export or script, no
  backend, no network. It updates by itself after every logged set and every
  workout, and works offline. — test (the card's line changes after the last
  target set is logged; a finished workout joins the forecast with no other
  step), inspection (`src/db/progression.ts` reads only the local database and
  makes no network call), demonstration (browser: tick sets, the line changes)
- `npm run check` passes; every existing test passes unchanged.

## Out of scope

Changing the pre-fill or any logged value; deloads, stall warnings and
recommendations (W-24); bodyweight, timed and activity progression; per-exercise
step sizes; plate maths; a forecast chart (the W-08 chart is unchanged); new
storage (no database upgrade).

## Decisions already made

Epley with the 12-rep cap and 1 rep = the weight (W-08 spec, answers 3);
history follows the exercise (`CLAUDE.md`); set shape with parts and difficulty
([decision 0003](../decisions/0003-set-shape-parts-and-difficulty.md));
`WEIGHT_STEP` in `src/db/units.ts`; weights stored in pounds.

## Riskiest assumption

That the rule fires sensibly on real logging, where warm-up sets, drop sets and
a forgotten difficulty are mixed in. Slice 1's known-answer tests cover each of
those before any screen. Taylor's logs start in late November, so most
forecasts will say "not enough workouts yet" for the first weeks: expected, not
a fault.

## Slices

1. **Model** (tests first) in `src/db/progression.ts`: working weight, ready /
   not yet, next weight in lb and kg, trend forecast.
2. **Screens:** History "Next time" panel and the logging card line;
   screenshots in `docs/evidence/w21/`; requirements and queue updated.

## Stop and ask if

- The rule would need the pre-fill or logged sets to change.
- A requirement or a test looks wrong; a new dependency is needed; the same
  failure happens twice.

## Acceptance script

1. Open an exercise where last time you hit the top of the range on every set:
   its History says "Ready" and shows the next weight (5 lb more).
2. Open one where you fell short: it says "Next: <weight> × <top reps> on every
   set".
3. Start a workout: each weight exercise's card has a "Today:" line under its
   name. Log the target sets: the line changes by itself to next time's advice.
4. Do step 3 in airplane mode: it still works.
5. After about 3 workouts over 2 weeks of an exercise, its History shows the
   estimated 1-rep max now and in 4 weeks. Does the direction match how it feels?

## Answers (defaults; approved by Taylor 2026-12-02 by delegation; Taylor can overrule)

1. Ready = **every target set at the working weight reached the top of the
   range, none to failure, none rated 10.** A missing difficulty counts as fine.
2. Step = **5 lb (2.5 kg in kg mode)** for every exercise.
3. Forecast = **straight-line trend of each workout's best estimated 1-rep max
   over the last 8 weeks, 4 weeks ahead; needs 3 workouts over 14 days.**
4. Shown on **the History screen and as one line on the logging card**; the
   pre-fill is not changed.
5. **Weight exercises only** for now.
6. Not ready shows **the reps to beat** ("135 lb × 8 on every set; last time 8, 7, 6").
7. Add a set instead of weight **when one step is more than 10% of the working
   weight, up to 5 sets**; at 5 sets, add weight.
8. The logging card **shows today's aim from last time, then switches to next
   time's advice once today's target sets are logged.**
