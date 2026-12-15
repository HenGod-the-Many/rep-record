# W-28: Progression advice v2 (standard rules, quiet, tuneable)

Status: approved by Taylor 2026-12-14 ("Yes, build W-28"), with the six default answers
Cleared to run unattended: yes, once approved (every line below can be shown by a test or a screenshot)
Satisfies: KF-06; changes R-06.5–R-06.7 and adds R-06.9–R-06.12
Replaces parts of: [W-21](W-21-progression.md). Why: [review of 2026-12-14](../reviews/2026-12-14-progression-and-balance.md)

## Goal

Taylor, 2026-12-14: the advice "should not be flagging me every single
exercise … it should use industry standard algorithms for determining when to
progress … it would be best if it were tuneable so the user could select how
aggressively they wish to progress."

The W-21 rule (double progression) stays as the base. What changes:

- It speaks up only when there's something to do: add weight, add reps, or reset after a stall.
- It uses two published rules: NSCA's "2-for-2" and its load increments, plus effort-based limits (RPE).
- It detects stalls.
- Settings has a choice: **Conservative / Standard / Aggressive / Off**.

## Done when

- *R-06.9 Quiet unless there's something to do.* The logging card and a folded
  card show a line only for **add weight**, **add reps** or **reset**. On a
  normal in-range day the card shows nothing new. History's panel still shows
  the status ("On track: 135 lb, last time 9, 8, 8"). — test (probe case A
  shows no card line), demonstration
- *R-06.10 When to progress (changes R-06.5).* Working sets are the sets at the
  session's heaviest weight. If fewer than the target sets were done there and
  the rest were lighter (a top set with back-offs, or a pyramid), the heaviest
  set is judged on its own. A session **qualifies** when every working set
  reached the top of the range, none went to failure, and none was rated above
  the effort cap. Progress happens after the required number of qualifying
  sessions in a row at that weight. Both numbers come from the setting
  (answer 1): Conservative, 2 sessions, effort ≤ 8 (NSCA 2-for-2); Standard,
  1 session, effort ≤ 9; Aggressive, 1 session, effort ≤ 10. A missing rating
  counts as being at the cap. — test (known answers for each level; probe cases
  C, D, G and K)
- *R-06.11 How much (changes R-06.6).* The increase is a share of the working
  weight, by body part, rounded up to the smallest weight jump, and always at
  least one jump (answer 2). Upper body: Conservative 2.5%, Standard 2.5%,
  Aggressive 5%. Lower body (quads, hamstrings, glutes, calves, lower back):
  Conservative 5%, Standard 5%, Aggressive 10%. These are the NSCA ranges. The
  smallest jump is a setting, 5 lb or 2.5 lb (2.5 kg or 1.25 kg). When one jump
  is more than 10% of the weight (light dumbbells), the advice is to **add reps**:
  top of range + 2 on every set, then jump. This replaces "add a set" (answer 3).
  — test (probe cases E, F, I and J give sensible numbers; stored pounds never change)
- *R-06.12 Stall and reset.* If the working weight has not gone up and total
  reps at that weight have not improved for 3 sessions (2 on Aggressive, 4 on
  Conservative), the advice is **reset**: a range 10% to 15% lighter, each end
  rounded down to 2.5 lb (1.25 kg), so you pick what your equipment allows,
  then build back (answer 4; changed from "about 10% lighter, rounded to a
  jump" at Taylor's request 2026-12-14: on a 15 lb lateral raise the old rule
  said 10 lb, but a cable can do 12.5). The Use button fills the nearest
  multiple of the smallest jump to the target, within or below the range
  (50-52.5 lb gives Use 50 lb; Taylor, 2026-12-14). This is the reset used by Starting Strength and
  5/3/1. — test (probe case B gives a reset after 3 sessions)
- *One tap to use it (answer 5).* When the card says add weight or reset, a
  **Use 140 lb** button sets the weight on today's not-yet-logged rows of that
  exercise. Nothing changes without that tap. — test, demonstration
- *Forecast (changes R-06.7).* It uses only sets of 1 to 10 reps, and leaves out
  sessions below 90% of the 8-week best (deloads, light days). "Now" is the
  latest real estimate, not the trend line. The weekly rate is a robust slope
  (Theil–Sen: the median of the slopes between pairs of points). "In 4 weeks"
  is shown only with at least 4 such sessions, and the rate is capped at 2.5% of
  "now" a week (answer 6). — test (probe cases M, N and O)
- *Setting.* Settings → Progression: Off / Conservative / **Standard** /
  Aggressive, with one line each saying what it means; and Smallest weight jump.
  Off hides every line and the History panel's advice. The forecast stays. Kept
  on the phone and in backups; an older backup without the setting restores as
  Standard. — test, demonstration
- `npm run check` passes. W-21 tests whose answers change are rewritten under
  this spec, and each one is named in the PR (as R-06.5 to R-06.7 change, the
  same as W-25 did for R-17.5).

## Out of scope

Bodyweight exercises (pull-ups, dips): progression by added weight or reps is
a later item. Per-exercise levels or increments. Periodised programs (5/3/1
cycles, percentage blocks). Auto-changing the pre-fill without a tap. W-24
recommendations. No database upgrade (settings go in the settings table).

## Decisions already made

Double progression as the base (W-21). Epley up to 12 reps for records (W-08)
is unchanged. The forecast alone limits to 10 reps. Difficulty 1–10 is read as
effort, 10 = nothing left (treated as RPE; W-06 does not define it further).
History follows the exercise. Weights are stored in pounds.

## Riskiest assumption

That telling working sets from warm-up, back-off and pyramid sets by weight
alone is right often enough. Slice 1 runs it on Taylor's own backup
(`scripts/`, as W-25 did). If more than about 1 in 10 exercises gets advice
that looks wrong, stop and ask.

## Slices

1. **Model** (tests first): qualify, count sessions, increment, stall, forecast. Probe cases A to O become known-answer tests.
2. **Settings and screens:** the Progression setting, quiet cards, the Use button, the History status, screenshots.

## Stop and ask if

- Taylor's backup shows the working-set rule misfiring (see above).
- A W-21 test must change for a reason not listed here; the same failure happens twice.

## Acceptance script

1. On a normal workout, cards in range show no advice line.
2. Hit the top of the range at effort 8 or lower: on Standard the card says
   "Next time: try 140 lb". Switch to Conservative: it waits for a second session.
3. Tap **Use 140 lb**: today's unlogged rows show 140.
4. Stay stuck for 3 sessions: the card suggests a reset to a range 10–15% lighter.
5. Choose Off: no advice anywhere; the forecast remains on History.

## Answers (defaults, for Taylor to confirm or change)

1. Levels: **Conservative 2 sessions ≤ 8, Standard 1 session ≤ 9, Aggressive 1 session ≤ 10**. Default **Standard**.
2. Increments: **NSCA, upper 2.5 / 2.5 / 5%, lower 5 / 5 / 10%**, smallest jump **5 lb**.
3. Big dumbbell jumps: **add 2 reps over the range, then jump** (replaces add a set).
4. Stall: **3 sessions (Aggressive 2, Conservative 4), reset −10%**.
5. **Use button: yes**, one tap, today's unlogged rows only.
6. Forecast: **1–10 reps, drop sessions under 90% of the best, Theil–Sen slope, show 4 weeks ahead only with 4+ sessions, rate capped at 2.5% a week**.
