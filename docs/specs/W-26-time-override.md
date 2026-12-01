# W-26: Override a workout's or exercise's time

Status: draft (Taylor asked for it 2026-11-29: "That's okay, spec it")
Cleared to run unattended: no, because Taylor has not approved the page or the default answers below
Satisfies: KF-17, R-17.12–R-17.13 (new, planned)

## Goal

W-25 works out every workout's and exercise's time from when sets were ticked.
That is usually right, but not always: a forgotten tick, a workout logged
afterwards from memory, or the phone left behind for the last exercise. Taylor
wants to type in the right time when the worked-out one is wrong, so minutes
exercised, the averages and W-22's predictions stop being thrown off by one bad
workout.

## Done when

- *R-17.12 Workout time override.* A finished workout's time can be set by hand
  in minutes, and cleared again. While set, it replaces the worked-out time
  everywhere a workout's time is used: minutes exercised (Home, Progress),
  "Usually took about N min", and the pace W-22 learns (set-up and time between
  exercises). — test (known answers before, with and after clearing)
- *R-17.13 Exercise time override.* In a finished workout, one exercise's time
  can be set by hand and cleared. While set, it replaces that exercise's
  worked-out time in its "Average time" (exercise history) and in its pace per
  set for predictions. History follows the exercise (`SetLog.exerciseId`). — test
- Each overridden time is marked "set by hand" where it shows, and the
  worked-out time is never lost: clearing brings it back. — test, demonstration
- A backup carries the overrides; an older backup without them still loads. — test
- The timer while logging is unchanged; an override can only be set on a
  finished workout. — test
- `npm run check` passes; every existing test passes unchanged.

## Out of scope

Changing how W-25 works out times (3 s per rep, 5 min per set, 15 min between
ticks); editing tick times one by one; overriding a time while the workout is
still running; overriding activities (they already use their typed-in duration).

## Decisions already made

W-25 spec and its answers 1–12; W-22 spec. `src/db/timing.ts` stays the
worked-out time; the override is a separate stored value read on top of it.
Storage: optional fields on the workout (no database upgrade, as W-25's pauses).

## Riskiest assumption

That every place a workout's or exercise's time is read goes through a few
functions (`countedMs`, `exerciseTimes`, `paceFrom`), so the override can be
applied in one layer without touching the timing rules. Slice 1 starts by
listing every caller; if a screen works time out on its own, stop and ask.

## Slices

1. **Model** (tests first): store the overrides on the workout; apply them in
   the time readers; backup and restore.
2. **Screens:** "Edit time" on a finished workout and on each exercise in it;
   "set by hand" marks; Clear.
3. **Finish:** both-mode screenshots, review, release on Taylor's OK.

## Stop and ask if

- A slice would change W-25's worked-out times or how logging behaves.
- A screen works out time without the shared functions.
- A requirement or a test looks wrong; the same failure happens twice; a new
  dependency is needed.

## Acceptance script

1. Open a finished workout and set its time to a round number, say 60 min. It
   shows "60 min · set by hand".
2. Home's minutes this week change by the difference.
3. Open that workout again: "Usually took" reflects the new time.
4. Set one exercise's time by hand; its history's "Average time" changes.
5. Clear both: the worked-out times come back.

## Answers (defaults in bold; Taylor to approve or change)

1. Where to edit: **on the finished workout's own screen** (the timer area shows
   "Edit time"), and **on each exercise card in that workout**.
2. Unit: **whole minutes** for a workout; **minutes and seconds** for an exercise.
3. If an exercise is overridden but the workout is not: **the workout's time
   stays as worked out** (the override changes that exercise's pace only).
4. A workout with no tick times at all (logged afterwards): **can be given a
   time by hand**, and then counts like any other.
5. Mark: **"set by hand"** next to the time.

## Assumptions to confirm

- The defaults above.
- "Finished" means after Finish; a reopened workout keeps its override until cleared.
