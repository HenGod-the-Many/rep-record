# Rep Record design system: Plates, one at a time

The rules every screen follows from W-32 on. Chosen by Taylor 2026-12-25 and 26
from mock-ups: weight plates, with the calm of one set at a time, notes that
stand out, one colour. Decision record:
[0010](../decisions/0010-one-colour-one-set-at-a-time.md), which replaces the
look of [0008](../decisions/0008-plate-design-system.md) and keeps its four tabs
and its words.

**The idea in one line:** a white page, one big thing on it, and one colour that
means "this is the one to press" or "this is done".

## 1. Colour

Five colours, one look: **lime** (the default), blue, green, red, black.
Taylor picks in Settings. Each has a light and a dark set, all in
`src/palettes.css` as `--name: light-dark(light, dark)`; `data-color` and
`data-theme` on `<html>` choose. No colour is written anywhere else.

`src/ui/palette.test.ts` measures every pair in all ten sets (text 4.5 : 1,
shapes that mean something 3 : 1). A new pair goes into that test first.

| Token | Used for |
|---|---|
| `--bg`, `--sheet` | The page; a sheet over it |
| `--ink`, `--sub` | Text; quieter text |
| `--soft` | Quiet buttons and panels |
| `--line` | Thin dividers. Decoration only, never the edge of a control |
| `--field` | The edge of a box you type in; the ring of a planned day |
| `--plate`, `--edge`, `--groove`, `--hub`, `--on-hub`, `--arc` | The weight plate, its middle, and the clock on it |
| `--go`, `--on-go` | The one main button |
| `--done`, `--on-done` | A finished day, a ticked set |
| `--bar`, `--half`, `--ring` | Progress through a workout; the ring round today |
| `--iron`, `--steel` | The barbell drawing |
| `--tint`, `--note`, `--note-line` | A note |
| `--card`, `--card-ink`, `--card-sub`, `--arc`, `--mark` | Charts: the dark card and what is on it; bars on the page |
| `--danger`, `--good` | Deleting (text only); getting stronger |

Rules:

- **One filled `--go` button per screen.** Everything else is `--soft` or plain text.
- The colour means *press* or *done*. Never decoration, and never a different
  colour for a different workout or day (Taylor: confusing).
- Lime on white is faint as a shape (1.3 : 1), so it never says anything alone:
  a done day also has a bold number or a tick, and its name says "done".

## 2. Type

**Figtree**, one variable font file (19 kB), bundled so the app works with no
signal (SIL Open Font License, in `src/fonts/`). No capitals for headings, no
handwriting.

Sizes are in `rem` from the iPhone's text-size setting (`html { font:
-apple-system-body }`), 1 rem = 17 px at the default size.

| Role | Size | Weight |
|---|---|---|
| Top-level title, short screen title | 2.6 rem | 750–800 |
| Longer screen title | 2 rem | 750 |
| The number you are working on | up to 6 rem, smaller as it gets longer | 700 |
| Section heading | 1.3 rem | 750 |
| Row title, button | 1 rem | 600–700 |
| Body | 1 rem | 400–500 |
| Caption | 0.88 rem | 400 |
| Under a small circle, tab label | 0.77 rem | 500 |

Lists in a sentence use commas ("71 min, 19 sets"), not dots or bars.

## 3. Shape and size

- Side margin 24 px (16 on a 320 px phone). Sections are apart by space, rows by
  a thin line. Few boxes: only the chart card, a group, and sheets.
- Buttons and fields are fully round; sheets 28 px on top; the chart card 28 px.
- Nothing rests above `--top` or below `--bottom` (`src/styles.css`): an iPhone
  blurs the top of the page and may not draw the last strip. Use those two, not
  `env(safe-area-inset-…)`.
- At least 44 × 44 pt to touch; 56 to 72 for the main button and − / +.

## 4. The pieces

Built once in `src/ui/` and `src/screens/logParts.tsx`; screens don't restyle them.

- **Plate:** the round thing on Home and at rest. Its middle is the button
  (Start, Resume, a tick when done) or the clock. An empty middle means nothing
  to start.
- **Day dot:** filled = done, ring = planned, dashed = missed, soft = rest or
  nothing. Today is on a small plate. The workout's short name goes under it.
- **Note:** a pale bubble with one square corner, normal type.
- **Big stepper:** − number +, one per line, the number typeable, one quiet line
  under it ("lb, 45 + 10 + 10 each side").
- **Barbell:** the plates as you load them. It takes the room that is left, and
  goes when there is none: the numbers and Done come first.
- **Main action:** one, `--go`, at the bottom within reach of a thumb.
- **Row:** title, optional caption, value or arrow at the right.
- **Choice row:** a row that opens a sheet of choices, for anything with more
  than three.
- **Sheet:** from the bottom. A question shows the filled action first, the way
  out last. A tall one (a day, the full list) has a round ✕.
- **One move at a time** (`Player`): a warm-up, cool-down or stretching session.
  The rest screen's plate with the time or the reps, the move and how it goes
  above it, what is next and one button below. Pause is the quiet button:
  nothing needs a tap while the clock runs. "Skip warm-up" is always in sight.
- **Short message:** `--ink` on the page's colour, above the tabs or above Done,
  4 seconds, 8 with Undo.
- **Chart card:** dark, one line in `--arc`, one axis, no legend for one line.
  Dragging reads any point in the same place as the big number.
- **Several lines on one card:** one in `--arc`, the others grey, each named at
  its end. Never a colour for each. Your usual is a soft grey band; a goal is a
  dashed line with its name.
- **Tile:** a dark card at half width: name, number, one line of words, a small
  graph to look at, not to read. All of it is the button. One thing to add, at
  most, as a soft + in its corner.
- **The round + in the tab bar:** adds anything, on every tab, for the day that is
  open. `--ink`, not `--go`: the main action of the screen stays the bright one.
- **Day pill:** in the corner of a sheet that saves to a day. Says which, and
  changes it.

## 5. The screens

- **Home:** today on the plate, the week under it, then what you did and wrote.
  Tapping the line under the name, or any day, opens that day's full list.
- **A workout:** one set at a time. Done → the rest, with the clock on the plate,
  how hard it was, and what is next → the next set. No tabs. "Full list" shows
  everything and jumps anywhere; "…" → Change sets or order opens every
  exercise with all its sets (also used for a day logged late). The warm-up
  comes before the first set and the cool-down after the last, on the same screen.
- **Calendar:** the month, and the chosen day under it.
- **Library:** Programs, Workouts, Exercises, Warm-ups. The round + adds one.
  Exercises shows yours, with doors to all of them and to the skills; Warm-ups
  also holds cool-downs and stretching.
- **Progress:** four tiles, then short lists. All, Strength, Cardio, Body and
  Recovery are one row that stays at the top; swipe goes to the next. Each page is
  one graph card, at most one bright button, then rows. The time is chosen once,
  top right, for all of them.
- **Settings:** colour first, then a workout, units, backup.

## 6. Words

**Program** (stored as "split"), **Workout** (stored as "plan"). Plain and short.
A button says what happens ("Log it late", "Not sick after all").
"In 7 days", not "this week", where it means the last 7 days. "Your usual", not
"baseline"; "training load" only with what it is made of beside it.

## 7. Motion

150 to 250 ms, only for sheets, folding and the clock. None with Reduce Motion.

## 8. Before a screen ships

1. `npm run check` and `npm run e2e` pass (contrast, 320 px, 135% text, WCAG 2.2
   AA in every colour, light and dark).
2. Looked at in light and dark at 390 × 844.
