# Adversarial review: progression advice (W-21) and strength vs cardio balance (W-23)

2026-12-14, on Taylor's request: check realism, usability and correctness. Neither feature is released yet; both sit in [Release v0.13.0 (#96)](https://github.com/HenGod-the-Many/rep-record/pull/96).

How it was checked: I read `src/db/progression.ts`, `src/db/balance.ts` and both screens. I also fed 15 realistic training patterns through the real W-21 code with a throwaway test (results below; the test was deleted afterwards).

## Verdict

- **W-21 progression advice: do not ship as it is.** The base rule is a recognised one (double progression), but it fires on every exercise every workout, gives wrong advice for common set schemes, never notices a stall, and cannot be tuned. The fix is [W-28](../specs/W-28-progression-v2.md).
- **W-23 balance: works as specified, but the measure is weak.** It splits *clock minutes*, so strength gets the rest periods between sets. The cardio share has no reference point, so "25% cardio" says nothing about whether that is enough. A standards-based version is proposed as W-29 (see the end).

## W-21: what the probe showed

Each line shows a training pattern and what the card says today.

| | Pattern | Card says | Problem |
|---|---|---|---|
| A | Normal day, 135 × 9, 8, 8 (3 × 8–10) | "Today: 135 lb × 10 on every set" | **Noise.** It repeats the target already printed above it, on every weight exercise, every workout. This is what you saw. |
| B | Stuck at 135 × 10, 9, 8 for 3 sessions | Same line, forever | **No stall logic.** Standard programs reset (about −10%) after 2–3 failed sessions. |
| C | Top set 225 × 5, then back-offs 185 × 8 × 3 (3 × 5–8) | "225 lb × 8 on every set" | **Wrong.** It asks for three sets of 8 at your top-set weight. |
| D | Pyramid 135 / 145 / 155 × 10 | "155 lb × 10 on every set" | **Wrong**, for the same reason: only the heaviest set is treated as the working weight. |
| E, F | Lateral raise 15 lb × 15 × 3 (12–15) | "add a set: 4 × 15", then at 5 sets "try 20 lb" | **Volume creep, then a 33% jump.** The usual answer for big dumbbell jumps is extra reps, not extra sets. |
| G | Squat 225 × 8 × 3, every set rated 9 | "try 230 lb" | Effort only blocks at 10, so near-max sets still count as "ready". That's fine if you want aggressive progress, but you can't choose. |
| I | 139 lb × 10 × 3, all done | "try 140 lb" | A 1 lb "increase", because it rounds up to the next 5. |
| J | Deadlift 405 × 5 | "try 410 lb" | +1.2%. Fixed 5 lb steps ignore load size and body part. The NSCA guide is 2.5–5% for upper body and 5–10% for lower. |
| K | One great day after two poor ones | "try 140 lb" | One session is enough, with no option to require two (the NSCA "2-for-2" rule). |

The 1-rep max forecast:

| | Data | Shows | Problem |
|---|---|---|---|
| M | 185 → 195 → 200 × 5 over 2 weeks | "now about 243; in 4 weeks about 278 (+9 a week)" | A straight line from 3 points runs ahead of you. The latest real estimate is 233, and +9 lb a week does not last. |
| N | 135 × 12, 185 × 3, 135 × 12 | flat, 0 a week | Sets of 12 make a poor 1-rep max estimate. Mixing rep ranges hides the trend. |
| O | 225 × 5 every week, one deload week at 185 | "now about 244 (−2 a week)" | **Misleading.** One light week drags it down. Your real estimate is 262 and steady. |

Usability:

- The advice is not one tap away. The card says "try 195" while every row is pre-filled at 190, so you change each set by hand.
- Bodyweight exercises (pull-ups, dips) get no advice at all.
- The History panel only works when the exercise was last logged in a plan slot.

What is right and should stay: no network, nothing stored or pre-filled is changed behind your back, history follows the exercise, the card switches to "next time" once the day's work is logged, and a folded card keeps the advice.

## W-23: findings

1. **Strength minutes include rest.** A 60-minute lifting session has about 15–20 minutes of work. Cardio minutes are all work, so the share leans heavily toward strength.
2. **No reference point.** The standard guideline (WHO 2020, ACSM) is 150–300 minutes of moderate cardio a week (vigorous minutes count double), plus muscle strengthening on at least 2 days. "25% cardio" can't tell you whether you are meeting that.
3. **Intensity is ignored.** A walk (MET 3.5) and a run (MET 9.8) count the same. The app already stores a MET value for each activity, so it could tell moderate from vigorous.
4. **Classification is fixed by name.** Kettlebell is conditioning as much as strength, and yoga or stretching is neither. There's no way to set an activity's type.
5. **Chart usability.** The bars have no numbers or axis, a small week is almost invisible, and nothing can be tapped. "Overall 4 h" rounds 3.6 h to whole hours.
6. **Correct as built:** strength + cardio equals Home's minutes, the week-start setting is followed, and it updates live (all tested).

## What I recommend

1. **Hold the release (#96)**, or release it with W-21's card line switched off, until W-28 lands. W-23 can ship as it is.
2. **Approve W-28** (progression v2): standard rules, quiet unless there's something to do, and a setting for Conservative / Standard / Aggressive.
3. **Decide on W-29** (balance v2), described below. It needs your yes, because it changes what W-23 measures.

### W-29 outline (not yet a spec)

- Cardio as **moderate-equivalent minutes against 150 a week**: vigorous counts double, where vigorous means the activity's MET is at least 6 or its effort rating is at least 7.
- Strength as **days with strength work against 2 a week**.
- Each activity gets a type: **Cardio / Strength / Both / Neither**. Defaults: Kettlebell is Both, Calisthenics is Strength, the rest are Cardio, and you can change any of them.
- Bars labelled with their numbers and a 150-minute guide line. Tap a week for its details.
