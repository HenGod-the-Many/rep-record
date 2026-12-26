# 0011: Warm-ups and cool-downs follow the day

Date: 2026-12-26 (W-33).

## Context

Taylor had warm-up routines (W-16) and two ready-made ones (W-27) but none on any
workout: "I haven't had time to go put them in and the warm up features isn't as
robust as I would like it". Wanted: warm-ups that differ "depending on the primary
focus of the day's exercise", some ready-made, all of it changeable; cool-downs;
stretches; exercises "beyond the most basic stuff".

## Decision

- **Nothing to set up.** A workout with nothing chosen gets the warm-up and the
  cool-down that fit. What it trains is worked out from its exercises, weighted by
  their sets (`focusOf`): push, pull, legs, upper body, whole body, calisthenics,
  skills, kettlebell or cardio. With no exact match, the nearest one.
- **`warmupId` and `cooldownId` on a workout:** missing = the one that fits,
  `null` = none, an id = that one. Before, `null` meant none was ever chosen, so
  the upgrade turns it into "the one that fits".
- **A routine is one record** in the existing `warmups` table, with a `kind`
  (warm-up, cool-down, stretching) and, if it comes up by itself, the kind of day
  it `fits`. Your own can take over a kind of day.
- **A workout keeps its own copy** of both, as before, so changing a routine never
  changes the past. A copy that came by itself follows the workout until it is
  begun.
- **The ready-made content is code, not data,** except the routines, which are
  copied in once so they can be changed. Library exercises get a fixed id
  (`lib-…`) and become a row in `exercises` only when used, so your list stays
  yours, and an exercise you already have by that name is used instead.
- **The clock is a small pure module** (`src/routine.ts`) apart from the screen.
  It also makes the sentence for each step, so a voice can be added.

## Rejected

- Asking which warm-up you want when a workout starts: one more tap, every time.
- Putting all 288 exercises in your list: it would bury the ones you use.
- Logging moves as sets: they would end up in history, volume and records.
- Counting the cool-down in the workout's length: it would spoil the averages.

## Consequences

- Database version 9. Older backups restore and are upgraded; a new backup needs
  this version or later.
- Workouts start with one more screen. "Skip warm-up" is always one tap, and
  Settings can turn off the ones that come by themselves.
