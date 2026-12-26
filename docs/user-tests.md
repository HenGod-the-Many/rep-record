# User tests

How Rep Record is tested by using it, not only by testing its code (W-31).
Nine people, each with a reason to open the app, use the built app at iPhone
size and try to get something done. What they do is automated in `e2e/`, so the
whole program runs again with one command.

## Run it

- `npm run e2e`: builds the app and runs every test (88 tests, about three minutes).
- `npx playwright test mistakes`: one file. Add `--headed` to watch, or
  `--ui` to step through.
- A failed test leaves a screenshot in `screenshots-tmp/e2e/`.
- The first time on a computer: `npx playwright install chromium`.
- On GitHub, `.github/workflows/test.yml` runs it on every pull request to
  `dev` and `main`.

Each test starts with an empty phone, or with twelve weeks of made-up training,
on Monday 21 December 2026 at 5:30 pm. Any error in the page fails the test.

## Who, and what they try

| Person | File | What they try |
|---|---|---|
| **Sam**, first day | `new-user.spec.ts` | Start a workout with nothing set up. Tick an empty set. Start with no plan, make an exercise that is missing, keep the result as a workout. Start by mistake and leave nothing behind. Follow a program |
| **Jordan**, five days a week | `lifter.spec.ts` | Go through an exercise one set at a time, then with all its sets on the screen. Tap Done twice. Do another exercise first. Swap one. Rest, leave the screen, reload. Beat a record. Look at History mid-workout. Add an exercise for today. Superset. Run |
| **Riley**, makes mistakes | `mistakes.spec.ts` | Start the wrong workout. Delete a set, or find it was one rep short. Type 99999. Finish too early. Forget to finish until morning. Log a workout from another day. Mark last week's missed day as sick. Open a day that hasn't come |
| **Casey**, looks back | `looking-back.spec.ts` | Pick a day on Home. Write a note. Change the colour. Every past workout, a point on a chart, which numbers to show, sets as a spreadsheet, a backup onto a new phone. Snooze the backup reminder, then turn it off |
| **Casey**, reads Progress | `progress.spec.ts` | See strength, cardio, weight and rest without scrolling. Swipe from page to page. Light up one lift and read an earlier week. Choose the lifts. Look at 4 weeks. Change the cardio goal. Weigh in. The same pages on day one, with nothing logged |
| **Casey**, adds things | `adding.spec.ts` | Put in this morning's run from the Library. Take a mistake back. Thursday's weight, sleep and being sick. A missed workout from two weeks ago. A waist measurement |
| **Robin**, warms up properly | `warming-up.spec.ts` | Run the warm-up with the phone on the floor. Pause, go back, skip, take the short one. Cool down after the last set. Pick one for a workout, or none. Put one together, with a move of their own. Stretch on a day off |
| **Lee**, wants something harder | `finding-exercises.spec.ts` | Find an advanced bodyweight exercise and put it in a workout. Follow the front lever step by step. Add one while planning, and swap one in mid-workout |
| **Alex**, small phone or large text | `every-screen.spec.ts` | All 33 screens at 320 px wide, and at 135% text: nothing off the side, and Done always within reach |
| **Taylor**, on an iPhone with a notch | `iphone.spec.ts` | All 33 screens and a workout with the notch, the home bar and the iPhone's date boxes acted out: nothing in the blur at the top, nothing slides sideways, the words under the tabs show |
| **Morgan**, uses VoiceOver or needs contrast | `every-screen.spec.ts` | All 33 screens, a running warm-up, a running workout and the sheets against the automatic WCAG 2.2 AA checks, light and dark, and the main ones in every colour |
| **Kai**, basement gym | `offline.spec.ts` | Open the app and log with no signal |

## What this can't show

Only a phone can show these. Worth a look on the iPhone after a release:

1. Tick a set: does the sound play when the rest ends, over music, with the app open?
2. Does the screen stay on during a workout? One set at a time: is Done easy to reach with one hand, and is anything cut off?
3. Tick the last set of an exercise: does the next one slide into place smoothly?
4. Swipe back from History: is the workout where you left it?
5. VoiceOver through one set.
6. A warm-up with the phone on the floor: are the two sounds (go, and time is up) loud enough, also over music? Does the screen stay on?
7. Progress: swipe between the pages with your thumb. Does it feel right, and does swiping back from the left edge still work?
8. The top line of every screen is sharp, no screen slides sideways, and the tabs have words under them with only a small gap below.

With no signal, the app was also checked in WebKit with its server shut down
(2026-12-25): it opened, logged a set and kept it.

The tests run in Chromium. `test.yml` also tries them in WebKit, the engine
behind Safari, without failing the pull request; make it required once it has
passed on GitHub a few times.

## Found by hand, 2026-12-23

Found by using the app this way: v0.14.0 first, then the new build (3, 13 and
23 showed up there). All are fixed in W-31.

| # | What happened | Now |
|---|---|---|
| 1 | A free day had no way to start: six taps to a workout | **Start a workout** on Home, two taps |
| 2 | Ticking an empty set put the message at the bottom of the card, off the screen | It shows under the set |
| 3 | ✓ tapped before last time's numbers had loaded said "Enter the reps first" | It waits for them |
| 4 | Finish with 4 of 18 sets, or none, ended the workout without a word | It says what is missing and asks |
| 5 | Nothing after Finish but "Nice work" | A summary: time, sets, weight, records, last time, note |
| 6 | A workout started by mistake could not be removed | Discard, with Undo |
| 7 | A deleted set was gone | Undo |
| 8 | 99999 lb was accepted, and would have been the record for good | Refused, with the reason |
| 9 | A workout left open overnight vanished from Home | A bar on every screen leads back to it |
| 10 | A missed day could not be logged afterwards | **Log this workout** on the day |
| 11 | Back from History opened the workout at the top | It opens where you were |
| 12 | Rating the last set folded the card and jumped past the next exercise | The next exercise comes up |
| 13 | A card folding above moved the set under your thumb; in Safari's engine still about one time in three after the first fix | The set stays put (50 tries in a row in WebKit) |
| 14 | Monday said "-100% on last week" | Compared with the same days of last week |
| 15 | New workouts were always "Morning" | The part of the day it is |
| 16 | "Reset to the program" was offered with no program | Only with one |
| 17 | The first + on empty reps gave 1 | It gives the bottom of the target |
| 18 | An exercise missing from the picker was a dead end | **Create "…"**, and it is added |
| 19 | Home, the day page and warm-ups ran off the side of a 320 px phone | They fit |
| 20 | Estimated 1-rep max read "221.67 lb" | Whole numbers |
| 21 | Days of other months in the calendar were too faint to read; days were spoken as "2026-12-21" | Readable, and spoken "Mon 21 Dec" |
| 22 | Dates from last year looked like this year's | They show the year |
| 23 | A number typed the instant a set appeared was wiped (found by the first WebKit run) | It is kept |
| 24 | Small things: misaligned buttons, a heading bigger than the rest, cards shown twice on Progress, a wrapped button, "Anything about today" on other days | Fixed |
