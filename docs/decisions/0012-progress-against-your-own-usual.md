# 0012: Progress compares you with your own usual

Date: 2026-12-26 (W-34).

## Context

Taylor found Progress random, long, and only about lifting, and picked the
overview and the one graph from the drawings in `docs/design/progress-options/`.
Health data from a watch or ring may come later; there is none now.

## Decision

- **The last 7 days** (today and the six before) replace "this week" on Progress.
  The plan, the calendar, the week streak and Home still go by calendar weeks.
- **Usual** is the middle half of the 12 weeks of 7 days before that, and shows
  after four of them. For sets by muscle it is the mean of the last 8 weeks you
  trained. No outside norms, except two with a source: 150 minutes of cardio a
  week (WHO, can be changed) and waist under half of height (NICE).
- **Lifts on one graph, in percent** since each lift's first point in the time
  chosen, so a big and a small lift fit one axis. One is lit, the rest grey, each
  named at its end. The number is the best estimate for one rep in each week.
- **Which lifts:** the one you do most for legs, chest, hinge, back and shoulders,
  then two bodyweight moves; or up to 8 you choose. Always in the same order.
- **Records and "stuck"** look at your lifts first. Stuck: still trained, three
  or more tries, no new best for four weeks.
- **Body weight** is the 7-day average. Single weigh-ins are dots.
- **Training load** is minutes times how hard it was, lifting and cardio together.
  It says above, in or below your usual, nothing about injury.
- **No total score** for recovery or health: nobody could check it.
- **One reading of the data** (`loadProgress`) feeds every page, through plain
  functions in `src/db/progress.ts`, so pages can't disagree. Health data can join
  there later as one more thing that is read.
- **One round + in the tab bar** adds anything, on the day that is open.

## Rejected

- One timeline and plain answers (drawings 2 and 3), a small graph for each lift,
  then and now: Taylor picked otherwise.
- Strength standards by body weight: published ones disagree.
- VO2max from pace: a guess without a watch.

## Consequences

- No database change; four settings (`progressRange`, `progressLifts`,
  `progressLift`, `cardioGoalMin`), in backups like the rest.
- Stretching done on its own still leaves no trace, so Recovery can only count
  warm-ups and cool-downs in workouts.
