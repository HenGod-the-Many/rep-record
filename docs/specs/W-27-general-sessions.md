# W-27: General calisthenics and kettlebell workouts and warm-ups, by duration

Status: draft (Taylor asked for it 2026-11-30)
Cleared to run unattended: no, because Taylor has not approved the page or the default answers below
Satisfies: KF-18, R-18.1–R-18.4 (new, planned)

## Goal

Taylor's words: add warm-ups and workouts "generalized for calisthenics and
kettlebell exercises", with "a general version" where you "set a duration so
that I don't have to fiddle with making a detailed version in the middle of
the work out". So: ready-made general sessions that log in one or two taps as
a duration (like a run), and ready-made warm-ups for both, so nothing has to be
built before or during training.

## Done when

- *R-18.1 General activities.* Two new built-in activities, "Calisthenics" and
  "Kettlebell", log like a run without distance: a duration, optional effort,
  calories estimated from a standard MET (answer 2). They count in minutes
  exercised and the workout timer by their typed-in duration (W-25, as all
  activities). — test
- *R-18.2 Ready-made general workouts.* Two workouts in the Library,
  "Calisthenics (general)" and "Kettlebell (general)", each holding its activity
  with a target duration (answer 3). Start it, type or keep the minutes, tick:
  done. The target can be changed on the workout or just for today. — test,
  demonstration
- *R-18.3 Ready-made warm-ups.* Two warm-ups, "Calisthenics warm-up" and
  "Kettlebell warm-up", with the moves in answer 4, ready to attach to any
  workout (W-16). — test, demonstration
- *R-18.4 Arrives on the phone without losing anything.* A new install gets all
  of the above; Taylor's existing data gets it on update. Anything Taylor
  already has with the same name is left alone; nothing is ever added twice; a
  backup from before still restores. — test
- `npm run check` passes; every existing test passes unchanged.

## Out of scope

Detailed calisthenics or kettlebell exercise libraries beyond what answer 5
says; programs (Taylor can put the new workouts into one); interval or round
timers; video or how-to text for the moves.

## Decisions already made

Activities are an exercise kind (W-15); built-in activities have fixed ids so
the seed, the database upgrade and backups agree (`src/db/activityData.ts`,
version-6 upgrade in `src/db/db.ts`). Warm-ups are W-16/W-19. Activities count
their typed-in time (W-25 answer 10). History follows the exercise.

## Riskiest assumption

That new built-in items can reach an existing install through a database
upgrade (as version 6 did) without touching Taylor's own items or a later
backup restore. Slice 1 adds the upgrade with tests first: an install with a
same-named item, an older backup restored after the upgrade, and running it
twice.

## Slices

1. **Data** (tests first): the two activities, two workouts, two warm-ups; seed
   for new installs and a version-8 upgrade for existing data; backup restore.
2. **Check on screen:** Library, start a general workout, log 30 min, warm-up
   attached; both-mode screenshots.
3. **Finish:** review, release on Taylor's OK.

## Stop and ask if

- The upgrade would change or remove anything Taylor made.
- Logging a duration needs more taps than a run does now.
- A requirement or a test looks wrong; the same failure happens twice; a new
  dependency is needed.

## Acceptance script

1. After the update, open Library → Workouts: "Calisthenics (general)" and
   "Kettlebell (general)" are there, and your own workouts are unchanged.
2. Start "Kettlebell (general)", keep 30 min, tick it: the workout is done, and
   Home's minutes go up by 30.
3. Library → Warm-ups: both new warm-ups are there; attach one to a workout and
   start it.
4. Change "Calisthenics (general)" to 20 min: the next start shows 20.

## Answers (defaults in bold; Taylor to approve or change)

1. How a general session is logged: **as an activity, one duration** (with
   optional effort and calories), the way a run is, but no distance.
2. Calories: **MET 8.0 for calisthenics (vigorous) and 9.8 for kettlebell**,
   changeable on the exercise like the others.
3. Target durations: **30 min** for both; Taylor changes them once.
4. Warm-up moves (one round each):
   - Calisthenics: **arm circles 30 s, leg swings 10 each side, cat-cow 8,
     inchworms 5, bodyweight squats 10, scapular push-ups 10, glute bridges 10**.
   - Kettlebell: **arm circles 30 s, hip hinges (no weight) 10, halos 5 each
     way, goblet squats (light) 8, deadlifts (light) 8, swings (light) 10**.
5. Detailed exercises: **none in this item.** If Taylor wants detailed sets
   later (push-ups, pull-ups, swings, goblet squats, Turkish get-ups), that is
   a separate item.
