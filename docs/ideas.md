# Ideas

Ideas that came up and were set aside. Nothing here is planned. An idea moves to
the queue (`docs/queue.md`) only when Taylor asks for it.

Newest first.

| Date | Idea | Where it came from | Taylor's view |
|---|---|---|---|
| 2026-12-26 | **Bring in health data** (sleep, resting heart rate, weight, steps) from iPhone Health, where Oura and Eight Sleep also save | Taylor, asking for the Progress rework: "think about how the app may eventually be able to pull in regular health data" | Wants it, "eventually". What is possible is in `docs/design/progress-options/README.md`. First step: try a shortcut on Taylor's phone |
| 2026-12-26 | **Small body pictures that show how to do each exercise and move**, beside the short how-to | Taylor: "Eventually would like for you to make small body icons that show how to do the exercise" | Wants it, "eventually"; the words are "okay for now". 288 exercises and 189 moves, so start with a style Taylor likes on a few, then the warm-up moves |
| 2026-12-26 | **A voice that talks you through a warm-up:** "arm circles for 30 seconds… rest for 10… other side" | Taylor: "I've had it in another app and it was really useful" | Wants it "in the future". W-33 is ready for it: `cueFor` in `src/routine.ts` already makes the sentence for each step. First to find out: whether the iPhone speaks from a web app with the screen on, over music, and in a voice worth hearing |
| 2026-12-26 | **Count stretching done on its own:** a session from the Library leaves no trace now; it could show in the calendar | Came up building W-33 | Not asked yet |
| 2026-12-23 | **Mark a set as a warm-up set**, so it doesn't count in volume, records or sets by muscle | Common in other workout apps; found while comparing for W-31. Warm-up routines already cover moves before the workout, so it was left out | Not asked yet |
| 2026-12-23 | **Pull a row to reorder** exercises instead of ▲ ▼ | Same comparison; the arrows work, and dragging in a scrolling list is easy to get wrong on an iPhone | Not asked yet |
| 2026-12-17 | **Easing back in after a sick day:** suggest lighter weights (about 90%) for the first workout after one or more sick days, through the W-28 progression advice | Proposed by Claude while scoping W-30 (sick and rest days) | "I don't know if I want the app to baby someone who is coming back from being sick… In general I don't think I'll want to do it." |
