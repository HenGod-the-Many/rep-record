# W-30: Sick and rest days

Status: approved by Taylor 2026-12-17 with the six defaults ("Agree with all your decisions"). Written 2026-12-17 from Taylor's request and answers.
Cleared to run unattended: yes (every line below can be shown by a test or a screenshot; the answers marked "default" are Claude's and Taylor can overrule them)
Satisfies: KF-20 (new), R-20.1–R-20.6 (new)

## Goal

Some days Taylor doesn't train: either sick, or choosing rest to recover.
Today the app shows a planned workout that wasn't done as **missed**, counts it
against adherence, and lets the week streak break. This lets Taylor mark the
day for what it was:

- **Sick:** never counted against Taylor. It keeps the streak alive and leaves
  adherence.
- **Resting:** a choice. It gets no protection (it counts in adherence and
  doesn't keep the streak), but the day shows a few recovery suggestions
  instead of nagging.

## Done when

- *R-20.1 Mark a day.* Home has a **Not training today** choice (in the
  today card's "…" menu) with **Sick** and **Resting**. Any date in Calendar,
  past, today or future, has the same choice in its "…" menu. A date holds one
  mark; choosing the other one replaces it, and **Clear** removes it. A marked
  day says "Sick" or "Resting" at the top of its day view and on Home. — test
  (set, replace, clear; a future date; a past date), demonstration
  (screenshots at 375 wide, light and dark)
- *R-20.2 Planned workouts are skipped, not moved.* A marked day's planned
  workouts stay where they are and are not offered to Start on Home
  (answer 1). Nothing else on the calendar moves. Calendar shows the day as
  **Sick** or **Resting**, each with its own look, instead of missed, planned
  or the program's rest. A workout can still be started from the day's "…"
  menu; if one is finished that day, the day shows as **done** and the mark
  stays in the day view (answer 5). — test (dayStatus for each case),
  demonstration
- *R-20.3 Sick days are never counted against Taylor.* A sick day's planned
  workouts are taken out of adherence (`planAdherence`: neither scheduled nor
  missed). A week with no finished workout but at least one sick day keeps the
  week streak alive: it doesn't break the streak and doesn't add a week to it
  (answer 2). — test (known answers: a 4-workout week with one sick day is
  3 scheduled; a sick-only week between two active weeks gives a streak of 2,
  not 0 or 3; a week with a sick day and a finished workout counts as 1)
- *R-20.4 Rest days get no protection.* A resting day's planned workouts still
  count in adherence as scheduled and not done. A week with only resting days
  breaks the streak. Calendar shows **Resting**, not missed. — test
- *R-20.5 Recovery suggestions on resting days only.* A resting day (today,
  or that date's view) shows a **Recovery** card with 2 to 4 short
  suggestions. No card on a sick day. The suggestions come from fixed rules,
  worked out on the phone (rules below). — test (known answers for each rule,
  the order, the 4-line cap, no card on a sick day), demonstration
- *R-20.6 Backups.* The marks are saved with the day note, so they go into
  backups and come back on restore. A backup from before W-30 restores with no
  marks. — test
- Calendar's key gains Sick and Resting. Colour pairs pass the contrast
  script in both modes.
- `npm run check` passes; every existing test passes unchanged, except tests
  of `dayStatus`, `planAdherence` and `weekStreak` that need a case added (no
  existing case changes its answer).

## Recovery rules (R-20.5)

From the 7 days before the date (finished workouts and their sets), the day
note's 1–5 ratings for that date (1 = low, 5 = high) and the latest bodyweight.
Each rule that applies adds one line, in this order, until there are 4:

1. **Sleep 1 or 2:** "Short on sleep: aim for 7–9 hours tonight."
2. **Soreness 4 or 5:** "Sore: 10–20 minutes of easy walking or mobility
   eases it better than sitting still."
3. **3 or more training days in a row** up to yesterday: "N days in a row
   trained: a full day off now lets you come back stronger."
4. **15 or more hard sets** in the 7 days (effort 9 or more, or to failure):
   "N hard sets this week: today is when that work turns into strength. Keep it
   easy."
5. **Energy 1 or 2:** "Low energy: keep today fully off, and eat normally."

Then the basics fill it to at least 2 lines, in this order:

6. "Protein spread through the day: about 0.7 g per lb of bodyweight" (with
   grams worked out, "about 130 g", when a bodyweight is logged; in kg units
   the line reads "1.6 g per kg").
7. "Drink water through the day."
8. "A 20–30 minute easy walk keeps you loose without adding fatigue."

The card ends with "General advice, not medical advice." Wording can be
polished in the build; the triggers and thresholds are what the tests check.

## Out of scope

- Easing back in after a sick day (lighter weights or changed progression
  advice). Taylor: "In general I don't think I'll want to do it." Parked in
  [ideas.md](../ideas.md).
- Suggestions on sick days.
- Moving the skipped workouts later (moving days already exists, R-04.4 to
  R-04.7; use it by hand).
- A reason or duration for an illness, symptoms, or a "how sick" scale.
- Using sick or rest days in the W-28 stall count or the W-22 predictions.
- Notifications or reminders.

## Decisions already made

Day notes (W-09, `DayNote` in `src/db/db.ts`, one per date, already in
backups). Day statuses `src/db/dayStatus.ts`, week streak and adherence in
`src/db/home.ts` (W-20). Calendar and its "…" menus (W-20). Effort and
to-failure on every set (W-06). Units setting (lb/kg).

The mark is stored as an optional `dayKind: 'sick' | 'rest'` on `DayNote`
(answer 6): no new table and no new index, so no database upgrade, and backups
carry it as they carry the day note.

## Riskiest assumption

That one mark per date is enough. A day with two planned workouts gets one
mark for the whole day; nothing marks only the morning workout. If Taylor often
does one workout of a two-workout day and skips the other, this needs a
per-workout skip instead. Checked by looking at Taylor's latest backup for
two-workout days before building.

## Slices

1. **Model** (tests first): the mark on `DayNote`, `dayStatus`,
   `planAdherence`, `weekStreak`, and the recovery rules in
   `src/db/recovery.ts`.
2. **Screens:** the Home choice and card, Calendar's menu, look and key;
   screenshots in `docs/evidence/w30/`; requirements and queue updated.

## Stop and ask if

- A change to how missed days, adherence or the streak are worked out would
  change an answer an existing test checks.
- A database upgrade turns out to be needed.
- A requirement or a test looks wrong; a new dependency is needed; the same
  failure happens twice.

## Acceptance script

(For reference: Taylor doesn't need to run it, see decision 0009.)

1. On Home, choose Not training today → Sick: Home says Sick, no Start
   button, no Recovery card.
2. Calendar shows today as Sick. Adherence this week goes down by one
   scheduled workout; the streak doesn't drop.
3. Mark tomorrow as Resting from Calendar. Open it: a Recovery card with at
   least 2 lines.
4. Rate sleep 2 on a resting day: "Short on sleep…" is the first line.
5. Clear both marks: everything looks as it did before.

## Answers

Taylor's answers, 2026-12-17:

- **Sick days don't count against you** and keep the streak alive.
- **Resting does not keep the streak alive.**
- **Future days can be marked** for resting (and sick, for a known surgery or
  the like).
- **Recovery suggestions on resting days only**, not on sick days.
- **No easing-in after illness** (parked in ideas.md).

Defaults, approved by Taylor 2026-12-17:

1. A marked day's planned workouts are **skipped, not moved**.
2. A sick-only week **keeps the streak alive but doesn't add a week** (a
   streak of 4, a sick week, then a training week reads 5, not 6).
3. Resting days **count in adherence** as scheduled and not done, as with no
   mark; only Calendar's look changes ("Resting", not "missed").
4. Recovery suggestions come from **fixed rules** (above), with no AI and no
   network, like the rest of the app.
5. A workout can still be done on a marked day; if one is finished the day
   shows as **done**.
6. The mark is saved **on the day note**, so it rides along in backups with no
   upgrade.
