# W-23: Strength vs cardio balance

Status: approved by Taylor 2026-12-02 (delegated, defaults): Taylor said "For now approve the next specs"; the default answers below stand until Taylor changes them. Written 2026-12-14
Cleared to run unattended: yes (every line below can be shown by a test or a screenshot; the answers are defaults Taylor can overrule)
Satisfies: KF-19 (new), R-19.1–R-19.4 (new)

## Goal

Taylor lifts and also runs, rides and walks (W-15). The app already counts
minutes exercised (W-25) and keeps activities apart from lifts, but nothing
shows how the time splits between the two. This adds that split, for this week,
week over week and overall, so Taylor can see at a glance whether cardio is
being skipped or is crowding out lifting. It shows numbers only. Advice about
the balance belongs to W-24.

## Done when

- *R-19.1 Strength and cardio minutes.* Every workout's minutes (the same
  minutes Home's "minutes exercised" counts, R-17.5, with W-26 overrides) are
  split in two. **Cardio** is the logged time of its activities, except
  Calisthenics and Kettlebell (answer 1). **Strength** is the rest of the
  workout's minutes, never below zero. So for any week, strength + cardio =
  minutes exercised. — test (known answers: a lifting-only workout; a run on
  its own; a lift with a 20-minute run at the end; a kettlebell session counts
  as strength; a workout with its time set by hand; the sum equals
  `minutesExercised` for the same week)
- *R-19.2 This week and week over week.* The Progress tab gets a **Balance**
  section after Trends. It shows this week's strength and cardio minutes and
  cardio's share ("Strength 180 min · Cardio 60 min · 25% cardio"). Below that,
  the last 8 weeks as stacked bars, this week last, using the week start from
  Settings (answer 2). — test (week boundaries follow the week-start setting;
  an empty week shows as an empty bar), demonstration (screenshots at 375 wide,
  light and dark)
- *R-19.3 Overall.* The section ends with the totals since the first logged
  workout: "Overall: 62 h strength · 14 h cardio · 18% cardio" (answer 3). —
  test
- *R-19.4 Updates by itself, on the phone.* Worked out in the app from the data
  on the phone, with no network call. It changes after a workout is logged,
  finished, or has its time set by hand, with no reload. — test, inspection
- With nothing logged, the section says "No workouts yet" and shows no bars.
- `npm run check` passes; every existing test passes unchanged.

## Out of scope

A target ratio, warnings or advice (W-24); per-activity choice of strength or
cardio (answer 1 lists the fixed rule); heart-rate zones or calories in the
balance; counting warm-ups apart (they sit inside the workout's time and count
as strength); a Home tile or a Stats card (answer 4); new storage (no database
upgrade).

## Decisions already made

Minutes exercised and how a workout's time is worked out: W-25 (R-17.5,
`countedMs` in `src/db/timing.ts`), W-26 overrides. Activities are set logs
of kind `activity` ([decision 0006](../decisions/0006-activities-as-set-logs.md)).
General Calisthenics and Kettlebell sessions are activities (W-27). Week start
setting and `weekRange` in `src/db/stats.ts`. Plate look (W-20).

## Riskiest assumption

That a workout's cardio time can be taken out of its counted minutes without
the parts adding up to more than the whole. `countedMs` takes the longer of the
clock time and the typed activity time, so cardio can never exceed the counted
minutes, and strength is never negative. Slice 1's known-answer tests check
this first, including a run typed longer than the clock ran.

## Slices

1. **Model** (tests first) in `src/db/balance.ts`: split per workout, sums per
   week, the 8-week series, overall totals.
2. **Screen:** the Balance section on Progress; screenshots in
   `docs/evidence/w23/`; requirements and queue updated.

## Stop and ask if

- The split would need a change to how minutes exercised are counted.
- A requirement or a test looks wrong; a new dependency is needed; the same
  failure happens twice.

## Acceptance script

1. Open Progress: the Balance section shows this week's strength and cardio
   minutes. Strength plus cardio equals Home's minutes this week.
2. Log a 20-minute run in a new workout and finish it: cardio this week goes up
   by 20 at once, and this week's bar grows.
3. Log a Kettlebell (general) session: it adds to strength, not cardio.
4. Look at the 8 bars: do the weeks you remember as cardio-heavy look that way?
5. The Overall line roughly matches how you have trained since you started.

## Answers (defaults; approved by Taylor 2026-12-02 by delegation; Taylor can overrule)

1. Cardio = **every activity except Calisthenics and Kettlebell**, which count
   as strength. Built-in and your own activities (run, walk, bike, hike, swim,
   row, elliptical, custom) are cardio.
2. Week over week = **the last 8 weeks as stacked bars**, matching the 8-week
   window of the week streak tile.
3. Overall = **all time**, in hours once over 120 minutes.
4. Shown **only on Progress** (a Balance section after Trends). No Home tile.
5. Measure = **minutes**, not workouts or sets, so a long run and a long lift
   weigh the same.
