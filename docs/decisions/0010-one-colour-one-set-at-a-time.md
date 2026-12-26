# 0010: One colour of your choice, one set at a time

Date: 2026-12-26 (W-32). Replaces the look in [0008](0008-plate-design-system.md).

## Context

Taylor, 2026-12-25: "overall I don't love the look and feel of the app. Idk what
to ask you for how to improve it." So the choices were made by tapping through
mock-ups instead of describing them. Taylor's answers, in order:

1. Plates, "but with the calm of one set at a time", with the full list one tap
   away and notes and numbers lower on Home.
2. Less yellow, no handwriting, but notes that stand out.
3. No different colours for different days ("What's with the different colors?").
4. "I like lime. Let's let it be user have the option to change colors but like
   can be the default."
5. Mock-ups of every screen, light and dark: "Yes build it".

## Decision

- The look in [design-system.md](../design/design-system.md): white (or near
  black) page, one big thing per screen, one colour.
- **The colour is a setting:** lime, blue, green, red or black. Like light and
  dark, it is kept on the phone (localStorage), not in backups.
- **Logging opens one set at a time.** The old screen with every exercise and
  every set stays, behind "Change sets or order", and opens first for a workout
  logged late. Both use the same code for sets (`src/screens/useSets.ts`), so
  they can't disagree.
- **Home loses numbers.** Minutes, volume and trends moved to Progress. Records,
  workouts done and bodyweight stay.
- **Figtree** replaces Barlow Condensed and Inter: one 19 kB file instead of
  several. No new dependency; two removed.
- **Contrast is measured by a unit test** (`src/ui/palette.test.ts`) over all ten
  colour sets. `contrast-check.py` is gone.

## Rejected

- Ruled paper and handwriting: Taylor didn't love it.
- A colour per workout: confusing.
- Free choice of any colour: most would fail contrast somewhere.

## Consequences

- No change to stored data, except one optional setting (`progressLift`, the lift
  last shown on Progress). Old backups restore, new ones open in the old version.
- Needs iOS 17.5 or later (`light-dark()`); Taylor's iPhone has iOS 26.
- "How hard was that set?" is asked while resting, so it no longer needs a tap to
  open.
