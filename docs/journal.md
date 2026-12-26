# Journal

Newest first.

## 2026-12-26 (very last): v0.17.0 released

- On Taylor's "Yes, send it to my phone": #112 into `dev`, release PR #113 into `main` (merge commit `6d2f592`). The Pages deploy run 52006101879 succeeded. This session can't open the live site, so it wasn't checked there.
- Contains W-34, W-36 and W-37, all Accepted under decision 0009. The released files are exactly the ones tested on #112: 604 unit tests, 88 user tests in Chromium, 84 in WebKit (the 4 with a notch need Chromium).
- **Update rehearsed** with the final build, from v0.16.0 with a workout half done: 57 workouts and 1,285 sets came through.
- **Tag `v0.17.0` not on GitHub**, the same proxy limit as before; in the queue's housekeeping list.
- **Confirmed on Taylor's iPhone** the same day: "1-3 all look great". The top line is sharp, the program stays put, and the tabs have their words, so both fixes for the short page can stay as they are.
- **To do with the next change:** take out Settings → Screen measurements (`ScreenCheck.tsx`); it was only there until the tab bar was right.

## 2026-12-26 (last): W-37, three things only the iPhone shows

- **Taylor,** with a screenshot: a program slides sideways, and the top words look blurred. The screenshot also showed tabs without their words.
- **Causes:** date boxes 40 px wider than their room on an iPhone; iOS 26's own blur at the top of home-screen apps; and the page being drawn only down to 894 of 956 pt, which cut off the tab words since v0.11.1 (that fix trusted `100lvh`, but nothing below the short page gets painted). Measured on the screenshot; the rest from other developers' reports, since the WebKit bug pages can't be opened from here.
- **Not done on purpose:** the other cure is a different status-bar style, but an iPhone reads that only when the app is added to the home screen. Taking the app off the home screen deletes its data, so that needs a backup and a restore. The style stays as it is.
- **Tests:** `e2e/iphone.spec.ts` pretends to have a notch, a short page and an iPhone's date boxes. No test had a notch before, which also hid a bar in the wrong place on the new Progress.
- **Checks:** 604 unit tests, 88 user tests. Not seen on the iPhone. Not released.

## 2026-12-26 (later still): W-34 built

- **Taylor picked** the overview and one graph for the lifts, wants to see the navigation built, and has no ring, watch or smart scale: "I'm relying on you to find reference and screenshots online".
- **Built:** Progress as an overview with four pages; the last 7 days against your own usual instead of "this week" ([decision 0012](decisions/0012-progress-against-your-own-usual.md)); the round + on every tab, for any day. No database change.
- **References:** Oura, Apple Vitals and Eight Sleep pages with screenshots are blocked from a cloud session; written descriptions only, in `docs/design/progress-options/`. They matter for health data, which is for later.
- **Found on the way:** buttons announced differently from what they show (three on Progress, one on Home since v0.15.0), "7 of 4 workouts done", a mostly blank "1 year" with three months of data, a sick day counted as a rest day. All fixed, with tests.
- **Speed:** with two years of data (10,500 sets) the first opening takes about a second in the test browser; going back to it about 0.03 seconds.
- **Checks:** 604 unit tests, 83 user tests. Not seen on the iPhone. Not released: waiting for Taylor's word.

## 2026-12-26 (late): W-34, Progress drawn three ways

- **Taylor:** records look random, body weight is too far down, lifting could be denser, navigation is clunky, nothing for cardio. Asked for a look at other apps and measures, health data later, and pictures.
- **Done:** measured today's page, read up on other apps and measures, drew three layouts, three ways to show several lifts, the pages behind the first layout, an Add button, and health data. All in `docs/design/progress-options/`. Nothing built.
- **Claude's pick:** the overview with four pages, and one graph in percent. Waiting for Taylor.

## 2026-12-26 (night, last): W-36, sick days in the past

- **Taylor:** "I can't go back and add sick days in the past." True since v0.15.0: the redesign left the button on today only, and no test covered another day. Back on every day, with a test. For "a future release", so not released.

## 2026-12-26 (night): v0.16.0 released

- On Taylor's "Please send the latest to my phone": #110 into `dev`, release PR #111 into `main` (merge commit `937701b`). The Pages deploy run 51908871271 succeeded. This session can't open the live site, so it wasn't checked there.
- Contains W-33 and W-35, both Accepted under decision 0009. The released files are exactly the ones tested on #110: 580 unit tests, 69 user tests in Chromium and in WebKit.
- **Update rehearsed again** with the final build, from v0.15.0: every set and workout came through.
- **Tag `v0.16.0` not on GitHub**, the same proxy limit as before; in the queue's housekeeping list.
- **Next, from Taylor:** the Progress page (W-34), and Taylor's own warm-ups when they send them.

## 2026-12-26 (night, later): W-35, and the go for v0.16.0

- **Taylor on W-33:** "I like the addition of skills!" The short how-tos are "okay for now"; small body pictures are on the ideas list.
- **Taylor:** "Please send the latest to my phone once" the backup reminder can be snoozed and turned off, and the rest timer goes down to 30 seconds. All three built.
- **Checks:** 580 unit tests, 69 user tests. Not seen on the iPhone.

## 2026-12-26 (night): W-33, warm-ups, cool-downs, stretches and exercises

- **Taylor** hadn't put a warm-up on any workout: no time, and the feature couldn't do timed moves on their own or offer moves to pick from. So a workout now gets one by itself, by what it trains (`src/db/focus.ts`), and Taylor's own can take over later. The choices are in [decision 0011](decisions/0011-routines-follow-the-day.md).
- **Built:** content in `src/db/moveData.ts` (189 moves), `routineData.ts` (28 routines), `exerciseData.ts` (288 exercises, 15 paths); `routines.ts` picks and copies into the workout; `src/routine.ts` is the clock, `Player.tsx` the screen; `Exercises.tsx` and `MovePicker.tsx` to find things. Database version 9.
- **Content:** order from the usual warm-up advice (get warm, loosen, switch on, first light set), nothing held over 30 seconds before training, longer holds after. Skill steps from common progressions. Coaches' pages can't be opened from here, only search summaries. The app doesn't claim that cooling down prevents soreness or injury: the studies found little effect.
- **Update rehearsed:** v0.15.0 with 12 weeks of data and a workout half done, then this build at the same address. Every set (1,241) and workout (55) the same; only the two old warm-ups changed. A warm-up picked for Pull stayed, one changed by hand kept its change, and the open workout went on, with a cool-down at its end.
- **Found while testing, fixed:** after skipping a move and leaving the screen, the warm-up went back to the skipped one.
- **Tests that had to change:** four user tests started a workout and expected the first set; the warm-up comes first now, so they skip it. One unit test checked the old moves of the two W-27 warm-ups.
- **Checks:** 579 unit tests, 67 user tests in Chromium. In WebKit (WebKitGTK) the warm-up, its clock and the new screens look and work the same. Not heard: the sounds. Not seen on the iPhone.
- **Next, from Taylor:** the Progress page (W-34) is the major focus. Voice for warm-ups is on the ideas list.

## 2026-12-26 (later): v0.15.0 released

- On Taylor's "Send it to my phone": #108 into `dev`, release PR #109 into `main` (merge commit `75487b1`). The Pages deploy run 51894494209 succeeded. This session can't open the live site, so it wasn't checked there.
- Contains W-31 and W-32. Both Accepted under decision 0009.
- **Update rehearsed first:** v0.14.0 with 12 weeks of data (54 workouts, 1,240 sets) in a browser, then the new build served at the same address. "A new version of Rep Record is ready", Update, and every table in the database was the same as before.
- **Tag `v0.15.0` not on GitHub**, the same proxy limit as v0.14.0; in the queue's housekeeping list.
- **Next, from Taylor:** fix the warm-ups and add more exercises.

## 2026-12-26: W-32, the new look

- **Taylor** couldn't say what was wrong with the look, only that it was. Tappable mock-ups worked: five rounds, each answered in a sentence or two (all in [decision 0010](decisions/0010-one-colour-one-set-at-a-time.md)).
- **Built:** `src/palettes.css` (five colours, light and dark), Figtree, one set at a time (`LogFocus.tsx`), a day's full list (`DaySheet.tsx`, `src/db/dayInfo.ts`), one lift on Progress (`LiftCard.tsx`), and every other screen. `styles.css` split by area. Set logic moved out of the cards into `useSets.ts`, shared by both logging views.
- **Found while testing, fixed:** the set could jump again after switching views (the code that holds the place was never attached); 99999 lb drew so many plates that Done moved away from the finger; a message covered Done; on a small phone the barbell pushed the reps under Done; "Next: set 2" after a superset didn't say of what; planned days were too faint (2.4 : 1, now 3.1).
- **User tests:** 25 more (58). The old ones for the list view still run there; the same things are now also checked one set at a time.
- **First run on GitHub (#108): 53 of 58 in both engines.** All five failures were the test, not the app: it tapped "I'm ready" within 0.3 s of Done, which the app takes for a double tap. The test now waits as long as a person would (6 of 24 tries failed before, 0 of 36 after).
- **Checks:** 534 unit tests, 58 user tests in Chromium. In WebKit (Ubuntu's WebKitGTK) the main screens and one logged set look and work the same, light and dark; the whole program runs there on GitHub with the pull request. Not seen on the iPhone.

## 2026-12-25: W-31, what Safari's engine found

- **First WebKit run on GitHub (#107): 28 of 31 passed.** The three failures:
  - **The set you tap jumped** when a card above folded. Real, about one time in three: the code that holds the place took its own scroll for the user's. It now tells scrolling and layout changes apart. 0 of 50 tries after the fix, 12 of 32 before.
  - **No warning for 99999.** Not a Safari problem: a number box reset itself just after it appeared, wiping anything typed in that instant. Fixed; a person would hardly have hit it.
  - **Reload with no signal.** The browser's "offline" switch, not the app: with the server really shut down it works in WebKit. The test now does that.
- **WebKit without GitHub:** Ubuntu's `webkit2gtk-driver` package runs a real WebKit in a cloud session (Playwright can't drive it, a small WebDriver script can).
- Two new tests; both fail on the build before the fix.

## 2026-12-23 (evening): W-31 user tests and everyday workout features

- **Taylor asked** for a full use test of the whole app, fixes for everything found, and what people expect of a workout app. No spec; the list is in [user-tests.md](user-tests.md).
- **How:** used v0.14.0, then the new build, in a real browser at iPhone size the way different people would; wrote down 23 problems and fixed them; then turned that into seven people in `e2e/` (31 tests, `npm run e2e`) with a pull-request workflow.
- **Data:** only new optional fields, so no database upgrade, and old backups still restore: `Exercise.setupNote`, `restSeconds`; `Session.loggedLater`, `extraEntries`, `startedNow`.
- **Scope:** the rest timer was out of scope; Taylor's request brings it in, with Off in Settings.
- **The tests found bugs too:** ✓ tapped before last time's numbers had loaded, and a jump when a card folded just after scrolling.
- **New dev tools:** `@playwright/test`, `playwright-core` (both 1.63.0, which match the browser in cloud sessions), `@axe-core/playwright`, `@types/node`. Nothing new in the app itself.
- **Comparison with other apps** is from general knowledge and search results; the makers' own pages could not be opened from here.
- **Checks:** `npm run check` 501 tests; `npm run e2e` 31; contrast 0 failing. No independent review. Not seen on the iPhone.

## 2026-12-23 (later): stale timer question closed; re-check reminder

- The W-25 note still asked whether ticking a set should resume a paused timer. Taylor said yes again, but it was already decided on 2026-11-29 and built in #71 (`logSet` closes an open pause). Note corrected; no code change.
- A one-off scheduled task on 2027-01-13 reminds Taylor to send a fresh backup for the W-22 accuracy re-check (`scripts/timing-report.mjs --predict`).

## 2026-12-23: v0.14.0 released

- On Taylor's "Release it": release PR #104 (dev into main, merge commit `9ccf167`). The Pages deploy run 51237646688 succeeded. This session can't reach the live site, so the bundle wasn't checked.
- Contains W-30 (sick and rest days) and the 17 December docs (decision 0009, ideas log). W-30 is Accepted under decision 0009; R-20.x accepted.
- **Tag `v0.14.0` not on GitHub:** the git proxy cut off the tag push (three tries) and the API refused it. Added to the queue's housekeeping list for a session on the PC.
- Fixed stale queue notes: W-23 and W-28 said "not released yet" but went out in v0.13.0.

## 2026-12-17 (evening): W-30 built

- **Model:** `dayKind` on `DayNote` (no upgrade); `setDayKind`, `dayKinds`; `dayStatuses` gains sick and resting (a finished workout still wins); `planAdherence` leaves out sick days' workouts unless one was finished; `weekStreak` lets a sick week hold the streak without adding to it; `src/db/recovery.ts` holds the spec's rules.
- **Screens:** Home's Not training today, the day view's "…" item, the mark card with Clear, the Recovery card, and Calendar's looks and key.
- **Found in the browser:** a mark alone made the calendar show the "has a note" bar. `datesWithNotes` now ignores a note that holds only a mark (test added).
- **Checks:** `npm run check` 471 pass; deliberate breaks of the sick rules fail 5 tests; contrast 0 failing. No acceptance-reviewer agent in this session, so R-20.x are `built`.

## 2026-12-17 (later): W-30 approved; housekeeping logged

- **W-30 approved** by Taylor with all six defaults ("Agree with all your decisions"); queue item Ready.
- **Commit hook** turned on in this cloud session (`core.hooksPath .githooks`) on Taylor's OK. It was off; a session on the PC should check its own clone.
- **Branches left on GitHub:** cloud sessions may not delete branches, so six merged branches remain. Listed under "Housekeeping for a local session" in the queue, for a session on Taylor's PC.

## 2026-12-17: accepted unless feedback; W-30 drafted

- **Acceptance changed** on Taylor's word: "most everything should be accepted unless I provide feedback on it." Everything released is now accepted; acceptance scripts are optional ([decision 0009](decisions/0009-accepted-unless-feedback.md)). 24 queue items moved from Awaiting owner to Accepted; 102 requirements from verified or built to accepted; KF-08 stays planned (W-02 not done).
- **Tracking feature use** (reading backups, or a log inside the app) was offered and dropped: Taylor's feedback replaces it.
- **W-30 sick and rest days** added (KF-20, R-20.1 to R-20.6) and spec drafted with Taylor's answers: sick days never count against you and keep the streak; resting doesn't keep the streak; future days can be marked; recovery suggestions on resting days only. Six defaults wait for Taylor's OK.
- **Ideas log started** (`docs/ideas.md`): easing back in after a sick day, which Taylor doesn't expect to want.
- Noted: the queue's Delivered notes for W-23 and W-28 said "not released yet", but both are in v0.13.0.

## 2026-12-01 (evening): v0.12.0 released

- On Taylor's "Yes release it": release PR #86 (dev into main, merge commit), tag v0.12.0 pushed, Pages deploy run 46725119940 succeeded. The live bundle contains "Kettlebell (general)" and "set by hand".
- Contains W-26, W-27 and Stair climber. Not seen on the iPhone yet.

## 2026-12-01 (evening): W-27 built

- **W-27 built and reviewed.** Two activities (Calisthenics, Kettlebell), two general workouts with a 30-minute target, two warm-ups; added by first-start setup and by a version 8 upgrade, skipping anything with the same name or id.
- **Stopped once:** 8 older tests assumed a new install has no warm-ups and only the brief's plans and eight activities, and the spec said existing tests pass unchanged. Taylor said "Yes, update them". Each now expects the new items as well; none was loosened otherwise (reviewer checked each).
- **Browser:** the dev data from W-26 upgraded from version 7 to 8; both workouts and warm-ups appear; Kettlebell (general) started, ticked at 30 min, finished: Home minutes 15 → 45. The stopped timer read 0:03 (clock time), the W-25 rule for all typed-in activities.
- **Review:** Accept, no must-fix. `npm run check`: 380 pass.

## 2026-12-01 (later): tags, hotfix v0.11.1, W-26 built

- **v0.11.0 tagged** on Taylor's request (this session could push tags). **Hotfix v0.11.1 (#81)** merged into main on Taylor's "Yes", tagged, deployed (Pages run succeeded), synced back to dev (#83). Taylor still saw the tab bar floating, but that was before v0.11.1 deployed: needs a recheck on the phone.
- **W-26 and W-27 approved** by Taylor ("I approve the next two Ws"), with all default answers.
- **W-26 built:** times set by hand stored on the workout (`timeOverrideMs`, `exerciseTimeOverrides`; no database upgrade) and read in `countedMs`, `exerciseTimes`, the stopped timer and `paceFrom`. Edit time on a finished workout's timer and on each exercise card; "set by hand" marks. Tests first (9 of 10 failed before the code). Browser: 75 min → "Usually took" 37 → 45 min, Clear back to 37 and 59:30; Lat pulldown 8:30 → Average time about 7 min.
- **Review:** Accept after one fix: the Progress week list showed a time set by hand without the mark. Fixed (test seen failing with the flag off); reopened stopped timer now says "Stopped · set by hand"; backup test checks both fields. Re-check: Accept. `npm run check`: 373 pass.
- **Choice made without asking:** a workout time set by hand goes into the learned time between exercises, not the set-up (set-up was never taken from the total in W-22).

## 2026-12-01: three fixes from Taylor's phone; v0.11.0 released

- **Pre-fill after a failed set (#76):** a set taken to failure pre-filled the reps reached at failure next time. Now it keeps its weight, and its reps come from the last set before it that didn't fail, or the plan's top rep (seconds for timed). The "last:" line is unchanged. Test changed and one added; `npm run check` passes.
- **Settings gear (#78):** the teeth were drawn about 1 unit right of the hole; redrawn on the centre (12, 12).
- **Tab bar gap (#78):** in the home-screen app with the see-through status bar, iPhone makes 100% / 100dvh short by the status bar, so the tab bar floated above a gap (Taylor's screenshot). `.app` is now `position: fixed; inset: 0`; the page still never scrolls, so the v0.9.1 fix holds. **Only checkable on the iPhone: Taylor to confirm.**
- **v0.11.0 released** on Taylor's OK ("Yes approved"): #79 merged into main, deploy succeeded. Includes W-22 and the timer resume fix (#71). **The `v0.11.0` tag is not on GitHub yet:** this session's git proxy refused tag pushes. Tag commit fd41a66 from a session that can push tags.
- Merged `fix/` branches could not be deleted from this session (proxy refused).

## 2026-11-30: W-22 finished (slices 2 to 5); timer fix; W-26 and W-27 specs drafted

- **W-22 slice 2 (#70):** predictions on the workout screen, Home and Library. Browser: Pull "Predicted about 80 min" with no history; 4 → 3 sets on Lat pulldown gave 80 → 77 min at once; after one past Pull workout, "Predicted about 60 min · Usually took about 60 min". Review: Accept; its suggestion (a database-level superset test) added, seen failing with the grouping removed.
- **Slice 3 (#72):** program screen, each day and "about 7 h 18 min a week"; a workout's own time shows when a day has two or more. Review: Accept.
- **Slice 4 (#73):** "about N min left" under the timer; the workout being logged is left out of its own pace. Browser: 55 → 54 min left after a tick (1¼ min a set). Review: Accept.
- **Slice 5:** screenshots in both modes (`docs/evidence/w22/`). Final whole-W-22 review: Accept, no must-fix; R-17.7 to R-17.11 verified. Queue: W-22 Awaiting owner. `npm run check`: 361 pass. The accuracy re-check still waits for repeated workouts.
- **Taylor's answers (2026-11-29, "1. Yes 2. That's okay 3. That's okay, spec it"):**
  1. Ticking a set while paused now resumes the timer (#71, fix; test seen failing first; review Accept). Editing a logged set does not.
  2. Renames have no Cancel on the phone: accepted as is. Nothing built.
  3. Overriding derived times: specced as W-26 (#74), Not ready until Taylor approves.
- **New request (Taylor, 2026-11-30):** general calisthenics and kettlebell workouts and warm-ups logged by duration. Specced as W-27 (#75), five default answers, Not ready until Taylor approves.
- **Suggestions left alone:** the workout screen, Home and Library say "about 60 min" while the program screen says "about 1 h" (two formatters); a test each for a swapped slot and a superset in time left; the logging screen reloads all history to work out pace on every tick (fine for one person; look here if ticking ever feels slow).
- **Tripped up:** a shell line with `cat > file` and no input hung for two minutes; write scripts with the file tool. GitHub dropped the connection once mid-merge; the retry worked.

## 2026-11-28 (late, handoff): W-22 slice 1 merged, slice 2 in progress

- **Slice 1 merged (#68):** the prediction model in `src/db/timing.ts` (`paceFrom`, `slotMs`, `predictWorkout`, `timeLeftMs`) and `--predict` in the report script. Review: accept after two fixes (past supersets learned as one block; `--predict` read activities 60x too long); re-check Accept.
- **Slice 2 in progress** on `feature/w22-workout-predictions` (pushed, commit f467595, not merged): `src/db/predictions.ts` (loads your pace from the database, superset grouping from plan slots; leaves out workouts in progress today and ones without a start time) with 4 tests; the workout screen shows "Predicted about N min", "Usually took about N min" and each exercise's time; Home's card and Library rows use the prediction. `npm run check`: 352 pass. **Not yet checked in the browser, not reviewed.**
- **Left:** slice 2's browser check and review; slice 3 (program day and cycle totals); slice 4 ("about N min left" under the timer); slice 5 (screenshots, final review, requirements R-17.7 to R-17.11, queue Awaiting owner, release on Taylor's OK). The accuracy re-check (`--predict`) waits until workouts repeat.
- **Why handed off:** this conversation grew very large and was interrupted once; Taylor asked to continue in a fresh session.

## 2026-11-28 (night): W-22 approved; slice 1 stopped at its accuracy check

- Taylor approved the W-22 spec with all six defaults.
- Slice 1 built on `feature/w22-prediction-model` (not merged): `paceFrom`, `slotMs`, `predictWorkout`, `timeLeftMs` in `src/db/timing.ts`; 13 known-answer tests, seen failing first; `npm run check` 347 pass; `--predict` added to the report script.
- On Taylor's backup: Push +11% (forgotten tick), Pull +44%, over the spec's 25% stop line. Cause: Pull shares no exercises with Push, the only other timed workout, so it used the never-done estimate (2½ min per set against a real 1:18). Taylor's own average per set (2:17, from Push) still gives +32%. Details in the spec under "Slice 1 result".
- Stopped and asked Taylor: build on and re-check once workouts repeat, or wait for more logged workouts first. Taylor: "Build, re-check later".

## 2026-11-28 (end): W-22 spec drafted

- Taylor asked for W-22 next. A separate session could not be started over Remote Control, so the spec was written here: docs/specs/W-22-duration-predictions.md, R-17.7 to R-17.11 (planned), six default answers.
- Key fact from Taylor's backup: about half of each workout is time between exercises (about 4½ min per exercise on both Push and Pull), so a prediction counts set-up, each exercise, and the time between.
- Nothing built; waiting for Taylor's approval.

## 2026-11-28 (handoff): W-25 and two releases done; W-22 next

- **State:** v0.9.1 (tab bar hotfix) and v0.10.0 (W-25) released and live; dev = main plus the release docs. `npm run check` on dev: 334 tests pass. No open pull requests, no leftover worktrees.
- **Waiting on Taylor:** the W-25 acceptance script at tomorrow's workout; whether ticking a set should resume a paused timer; renames have no Cancel on the phone; an item to override derived times (not yet specced).
- **Next:** Taylor asked for W-22 (duration predictions) to be specced in a fresh session; it builds on `src/db/timing.ts` and `src/db/averages.ts`.
- **What tripped me up this session:**
  - Appending to a CRLF file with a shell heredoc left mixed line endings, and the next exact-match edit failed. Edit through a Python script that normalises endings.
  - A dev server run from a worktree under the scratchpad crashed: once on the short `TAYLOR~1` path (Vite's file watcher), once because `node_modules` was a junction. Serving the built app with `vite preview` worked. Working outside the project folder also caused many permission prompts that Taylor disliked: keep work inside the project.
  - Chromium reports a box as left when it disappears, so it cannot reproduce the iPhone "tap Back mid-typing" case; such fixes can only be checked on the phone.
- **Left alone (not mine):** the local branch `feature/foundation` and the remote branch `feature/w06-logging` from early work.

## 2026-11-28 (later): v0.10.0 released

- Taylor: "Yes, release". Release PR #64 (dev into main, merge commit 08843df); tag v0.10.0 pushed. The GitHub Pages deploy succeeded, and the live bundle contains "Stopped at the last set", "Held: no set for 15 min" and "last 5 workouts".
- Not verified on the iPhone: the W-25 acceptance script is Taylor's.

## 2026-11-28: W-25 finished (slices 4 and 5), v0.9.1 released

- **v0.9.1 released** on Taylor's OK: the tab bar hotfix (#59 merged into main, tag v0.9.1, deploy succeeded; the live stylesheet has the new layout). main synced into dev (#61).
- **Slice 4, save as you change (#62):** exercise edit saves each box when it is left; a taken name shows its error under the box and keeps the old name; "Measured as" asks first when the exercise has logged sets. One shared rename box (workout, folder, program, warm-up, metric) saves on leaving it or Enter; Escape cancels. Superset kind and rounds change at once. The workout timer now sticks below the iPhone status bar. Review: Accept; its two suggestions done (a refused save also resets "Measured as"; the spec's 0.7 s sentence corrected to say renames and the exercise form save when a box is left).
- **Slice 5:** screenshots in both modes (`docs/evidence/w25/`). Final whole-W-25 review: accept after one fix. Editing a warm-up move still had Save and Cancel and is not in the table; it now saves as you change (Done closes it). The re-check confirmed that, and found one more gap: a change still in a box could be lost if the editor closed without the box being left (iPhone). Guarded like the rename box (cfcc580). Chromium saves either way, so the browser could not show the gap; not re-reviewed, so R-17.6 stays built.
- **Requirements:** R-17.1 to R-17.6 updated from the reviewers' verdicts. Queue: W-25 Awaiting owner.
- **Open for Taylor:** release v0.10.0; whether ticking a set should resume a paused timer; renames have no Cancel on the phone.

## 2026-11-27 (night): W-25 slice 3 (averages, minutes from the timer); hotfix for the tab bar

- **Slice 3 built:** `src/db/averages.ts`. An exercise's average time per workout (keyed on the exercise) and each workout's average timed duration, over the last 5, leaving out a workout still in progress today; one-date copies count toward their original. Shown as "Average time" on exercise history, and "about N min" on Home's workout card and the Library's workout rows. Home's and Progress's minutes exercised now use the timing model (R-17.5).
- **Tests rewritten, said plainly:** four tests in `home.test.ts` checked the W-20 minutes rule (Start to Finish), which R-17.5 replaces. They were rewritten for the timer rule. The new ones fail against the old code (5 failures) and pass on the new. The reviewer judged this a real requirement change, not a loosening, but noted the spec line "every existing test passes unchanged" is not met word for word: Taylor's call.
- **Review:** accept after one fix. Home showed no "about N min" for a workout edited for one date (it looked up the copy's id). Fixed with `averageFor`; the new assertion was seen failing with the old lookup.
- **Browser (dev data):** Library "Pull · 7 exercises · about 4 min"; Home "3 sets logged · about 4 min"; Bench press history "Average time · about 1 min"; Home minutes 33 (the old rule gave 50 on the same data).
- **Hotfix (Taylor, during today's workout):** the tab bar got stuck mid-screen on the iPhone and covered the exercise buttons. Cause: a `position: fixed` bar on a scrolling page, which iPhone Safari leaves stuck after the keyboard closes. Fix: the page no longer scrolls, only the content area does, and the tab bar is the last row of the layout (`src/styles.css` only). Reviewed: Accept. PR #59 to main is open and waits for Taylor's OK to release as v0.9.1. Not testable off the iPhone.
- **Permissions:** Taylor asked for fewer approval prompts. I cannot change my own permission settings; pointed Taylor to `/permissions` and `/fewer-permission-prompts`. Most prompts came from working outside the project folder (the hotfix worktree); stay inside it.

## 2026-11-27 (evening): W-25 slice 2, the timer on the logging screen

- **Built:** a timer pinned to the top of the logging screen: running m:ss, Pause and Resume (saved with the workout as `pauses`; no database upgrade; backups carry them; older backups load). It stops by itself when every target set is ticked and shows Start to the last tick; an extra set moves it on. Finish closes an open pause.
- **Held after 15 minutes:** with no tick for 15 minutes the clock holds, labelled "Held: no set for 15 min", so it never shows more than will be counted (answer 9). Found in the browser: a running clock that did not move looked broken without the label.
- **Checks:** 11 new tests (seen failing first); `npm run check` 325 pass. In the browser at phone size: pause froze the clock; ticking the last target set gave "Stopped at the last set: 20:20" with no Pause button; an extra set moved it to 20:54.
- **Review:** acceptance-reviewer: Accept, no must-fix. Its suggestion fixed before merging: if the workout was paused when the last target set was ticked, Resume was hidden; it now stays. Checked in the browser.
- **For Taylor:** sets ticked while paused do not count toward the workout's time. Should ticking a set resume the timer by itself? (Changes how logging behaves, so not done without a yes.)

## 2026-11-27 (later): W-25 unblocked by Taylor's backup; 15-minute limit between ticks

- **Real data:** Taylor sent a backup (3 workouts, 41 sets; the file stays out of the repo). `node scripts/timing-report.mjs` gave per-set times of about 1 to 4 minutes within an exercise; Pull (25 Nov) 60:52 against 61:02 start to Finish.
- **Found:** Push (24 Nov) came out at 1 h 55 min. The last set was ticked an hour after the one before, four seconds before Finish (a forgotten tick). Two sets hit the 5-minute set limit.
- **Taylor's answers** (recorded as answers 9 to 12 in the spec): A, a stretch of more than 15 minutes between ticks counts 15 (Push now 69:14, Pull unchanged); activities count typed-in time; long activities never cut; supersets fine. Taylor would like to override the derived time: suggested as a new item.
- **Built:** the 15-minute limit in `workoutMs`; the stretch before an activity's tick holds the activity plus up to 15 minutes. Tests first (the forgotten-tick test failed before the change). `npm run check`: 314 tests pass.
- **Suggestion (new item, not W-25):** let the user override a workout's or exercise's derived time.

## 2026-11-27: W-25 slice 1 (timing model) built; blocked on real workouts

- **Built:** src/db/timing.ts, the timing model. Tests first: 20 known-answer tests (straight sets, alternating superset, circuit, added exercise, pause, 5-minute limit, activities, end at last tick, minutes exercised, averages). Seen failing before the model existed. `npm run check`: 310 tests pass (290 old ones unchanged).
- **Report script:** `node scripts/timing-report.mjs <backup.json>` prints each logged workout's time, per-exercise and per-set times, and flags sets at the 5-minute limit or under 10 s. Tried on a made-up backup.
- **Choices to confirm with Taylor:**
  - Activities count their typed-in duration, not the time since the previous tick. The literal rule plus the 5-minute limit would turn a 30-minute run into 5 minutes.
  - A workout still counts at most 4 hours, carried over from the old rule.
  - A superset's two exercises add up to slightly less than the time on them: each exercise's first set is cut to 3 s per rep, as approved.
- **Review:** acceptance-reviewer: accept after one fix (a test did not pin the activity-only rule). Fixed; the new test was seen failing with the rule removed; a second reviewer confirmed it met.
- **Blocked:** the spec says to run the model over the workouts already logged before building screens. They exist only on Taylor's phone; no backup is on this computer. Next step: Taylor exports a backup (Settings, Backup) and puts it where this PC can read it; then run the script and show Taylor the per-set times.
- Backup files (`rep-record-backup-*.json`) are now git-ignored: they hold personal data.

## 2026-11-25 (end): v0.9.0 released, W-25 approved, handoff

- **Released v0.9.0, the Plate redesign (W-20)**, at Taylor's request ("push what you have to main now").
  - Release PR #54 (dev into main, merge commit 027c259); tag v0.9.0 pushed.
  - The GitHub Pages deploy succeeded. The live bundle contains the new screens ("Adherence", "Changes save as you make them"), and its offline list holds the bundled fonts.
- **W-25 approved by Taylor** ("I approve w-25"): workout timer, exercise timing, save as you change. All default answers stand, except answer 8 (release with W-20), which no longer applies.
  - Recorded in the spec and the queue (#53). W-25 is Ready.
  - Taylor: "we will release the next features after they're done too".
- **Minutes exercised:** the live app still uses the interim rule (the longer of start-to-finish and activity time) until W-25 replaces it with the timer.
- **Checks:** `npm run check` on dev: 290 tests pass, build OK.
- **What tripped me up this session:**
  - Long inline Python inside a bash command broke twice on quoting. Once it left edits uncommitted on dev; nothing was lost, and I moved them back to the branch. Scripts saved to a file avoid this.
  - Fetching a non-app file from the Vite dev server made Vite try to compile it, and its error overlay covered every screenshot. A reload cleared it.
- **The final whole-W-20 review's last must-fix** (an edit lost when tapping Back mid-typing) was fixed and checked in the browser. It was not sent back to the reviewer, so R-16.1–R-16.7 stay "built", not "verified".
- **Not verified on the iPhone:** the whole W-20 acceptance script.

## 2026-11-25 (later): W-25 spec drafted, release held

- Taylor held the v0.9.0 release ("Not yet") pending two answers.
- On minutes exercised, Taylor wants a real workout timer: it starts at Start workout, can be paused and resumed, and stops at the last tick. Exercise times come from tick times, at 3 s per rep, so they work for supersets and for exercises added mid-workout. Taylor also wants averages per exercise and per workout.
- On saving, most edit screens should save as they change, with a button kept where it is better.
- Drafted docs/specs/W-25-workout-timer.md: KF-17, R-17.1 to R-17.6, five slices, eight default answers, and a table of which screens keep Save.
- Key fact: every set already stores its tick time and every workout its start time, so past workouts can be timed too.
- Nothing built; waiting for Taylor's approval. W-20 stays merged on dev, unreleased.

## 2026-11-25 (night): W-20 built in eight slices

- **Approval:** Taylor approved the W-20 spec ("Yes to all. Approved."). It was built the same night, one pull request per slice, each reviewed by the acceptance-reviewer before merging. #44 foundation, #45 tabs and Library, #46 Home, #47 Progress, #48 Calendar, #49 Library menus, #50 logging look, then slice 8.
- **What the reviewers caught (all fixed before merging):**
  - Four screens still said "plan".
  - The folder "…" menu was clipped by its card.
  - "Edit" from an exercise's history dropped you into Library.
  - Small marks on done calendar days were too faint in dark mode.
  - My own pass caught a logging-screen change that would have rebuilt a card, and closed the difficulty picker, when it stopped being "Now". It was replaced with a stable wrapper before the review.
- **Minutes definition:** clarified while building, and written into the spec. Activities are logged inside workouts, so each workout counts once (the longer of start-to-finish and its activity time). Taylor to confirm.
- **Slice 8:**
  - An accessibility scan of 19 screens came back clean. The scan was first shown to catch a planted 20 px button and 8 px text.
  - At the largest iPhone text size, the stepper unit labels overlapped the numbers. Fixed by letting the steppers grow.
  - Settings' selected options now use ink, not orange (one orange fill per screen).
- **Whole-W-20 review:** it asked for the tap counts (now in docs/evidence/w20/final/tap-counts.md), full both-mode screenshots (added) and the scan script (docs/design/a11y-scan.js). It also showed that approved answer 2, save as you change, had not been built. An exercise's targets in a workout now save as you change, with no "Save targets" tap. Create screens keep their button.
- **Not verified:** anything on the iPhone itself (Dynamic Type, VoiceOver, airplane mode). That is the acceptance script.
- **Not released:** v0.9.0 waits for Taylor's OK.

## 2026-11-25 (late): Plate picked, design system, W-20 spec

- Taylor picked **Plate** ("Plate for sure"). Wrote the design system
  (docs/design/design-system.md: colours, type, spacing, icons, navigation,
  components, checks) and decision 0008 (Plate, bundled fonts, rem type,
  four tabs; stored data names unchanged).
- Colours are now measured, not worked out by hand: docs/design/contrast-check.py
  checks 17 pairs per mode. Its first run failed 3 pairs (light field edges
  2.95 : 1, empty progress segments 1.62 and 2.10 : 1); after darkening them
  it reports 0 failing. The step 2 mock-ups still show the old, fainter shades.
- Drafted the W-20 spec (eight slices, each its own PR) and KF-16 with
  R-16.1 to R-16.7 (planned). Waiting for Taylor's approval; nothing built.

## 2026-11-25 (evening): hotfix v0.8.1, UI answers, step 2 directions

- **Hotfix v0.8.1 released** (#37 into main, tag v0.8.1, #41 main → dev). Bug
  from Taylor's workout: after a weight change, the reps after the drop could
  not be edited (120 × 6 → 100 × 1 instead of → 100 × 5). Each weight in a
  weight-changed set now has its own weight and reps steppers. Two new tests
  (failed before, pass after); `npm run check` 259 pass; checked in the app at
  phone size; deploy succeeded and the live bundle contains the new text.
  Not tried on the iPhone. Own bug caught before merge: "Back to one weight"
  briefly kept the second weight; fixed and re-checked.
- Lesson: the audit session shared this folder, so switching branches here
  would have moved its work. The hotfix moved to its own worktree
  (../rr-hotfix, now removed).
- **Taylor's UI answers** (brief): option A, "Program" for split, "Workout"
  for plan, restyle and rework flows, home in three groups, both proposed
  metrics (weekly volume, plan adherence). Future features W-21 to W-24
  pocketed in the queue (#40).
- **Step 2 started:** three visual directions for the home screen, each in
  light and dark, on a design canvas:
  [Rep Record home screen: three visual directions](https://claude.ai/artifact/Mg4JmpVt4THJMbJqAE5RKw)
  (private to Taylor). Source kept in docs/design/home-directions/. Sample
  numbers. Colours chosen to pass 4.5 : 1 in both modes (worked by hand, not
  measured on the rendered page). Waiting for Taylor to pick one.

## 2026-11-25: UI audit (step 1 of the UI review)

- Read-only audit of dev (6793e5f) at 390 × 844, published as an artifact:
  [Rep Record UI audit](https://claude.ai/artifact/2PvXoTtXL2MpDM7hiS1tM3)
  (private to Taylor). No app code changed. Seeded data through the app's own
  functions in the dev server's browser storage only.
- Finding: logging is fast (1 tap a set, +1 to rate); navigation is the
  problem. Six text-only tabs, half for setup; no home screen; bodyweight is 4
  taps, changing a plan's reps 6 taps plus a scroll, backup 2 taps, a scroll
  and the share sheet. The look is one grey card style (cards 1.13 : 1 against
  the page, edges 1.4–1.6 : 1).
- Measured: text contrast passes (16.3 : 1 body, 7.4 : 1 grey); every button
  is at least 44 × 44 pt. Fails: placeholders 3.06–3.55 : 1 (the set inputs'
  target text among them), other-month calendar days 3.46 : 1, field and card
  edges below 3 : 1, current tab not announced to VoiceOver, no focus ring on
  buttons, no Dynamic Type, dark only.
- Offered Taylor three navigation options (A four tabs with a Library, B three
  tabs and a Start button, C five tabs), a home-screen wireframe, and names
  for "split" (Program, Rotation, Cycle, Routine, Block). Decisions are
  Taylor's; steps 2–4 wait for them.
- Lesson: the artifact tool only attaches files from folders the session may
  read, not the scratchpad; the shared notes folder worked.
- Same evening: release 3 was released as v0.8.0 (#36 dev → main, tag
  v0.8.0), so the "not released" line in the handoff entry below is out of
  date. Taylor answered the appearance question: light and dark, following
  the phone (recorded in the UI brief). The app has no light theme yet, so
  the audit measured dark only; the design system must pass in both.

## 2026-11-25: release 3 built; UI review next (handoff)

- Release 3 is on dev, not released: W-17 (#32), W-18 (#33), W-19 (#34),
  all Awaiting owner. `npm run check`: 257 tests pass. Latest tag is still
  v0.7.0, so the live site doesn't have release 3 yet.
- Taylor wants to try release 3 on the phone; that needs release v0.8.0
  (dev to main), which waits for Taylor's OK. Asked twice, not answered yet.
- Taylor finds the UI bland and clunky, especially navigation. Agreed a
  four-step plan; step 1 (read-only audit) approved. Brief and Taylor's
  answers (home screen with stats, metrics and the day's plan; rename
  "split") in [ui-review-brief.md](ui-review-brief.md).
- Context was ~420k tokens; Taylor asked for this handoff.

## 2026-11-24: release 3 specs approved; W-17 built

- Taylor's first real workout went well. Requests became three specs (W-17
  logging as-run, W-18 plan folders, W-19 supersets and circuits); Taylor
  approved them with every default answer (#31).
- W-17 built: as-run order (`Session.slotOrder`, no database version bump as
  it isn't indexed), folding, Rep change removed. Reviewer round 1 "accept
  after fixes": folding waited for a rating. Fixed by folding also when a set
  is logged in another exercise; folding at the instant the last set is logged
  would hide the one-tap rating (R-05.6), recorded as "As built" in the spec
  for Taylor to overrule. Re-check: accept.
- Lesson: `git checkout -- <file>` to undo a deliberate test break also threw
  away uncommitted work in that file (restored from a copy). Commit before
  breaking things on purpose, then undo with `git restore`.
- Reviewer note left alone: deleting a set in the next exercise can reopen
  the folded card above (harmless).
- W-18 built: `folders` table (database version 7), Folder choice on a plan,
  duplicate folder, Warm-ups row on Plans. Reviewer: accept, no must-fix.
  Code-review's 3 small findings were fixed after the review (tests added).
- W-19 built: groups on plan entries (decision 0007, no database change),
  round-by-round group card, plan editor, warm-up rounds. The riskiest
  assumption was tested first: a 3-exercise round fits at 390 x 844 after
  merging each exercise's name into its set line; only the latest rating
  picker stays open so the next set stays in view. Bug found in the browser
  and fixed: a tapped rating chip in a group didn't open. Reviewer: accept,
  noting "Next round" sat below the fold; moved next to the round title.
  Code-review's 5 findings fixed after the review.
- Lesson: long heredocs in Bash broke again (quote parsing); scripts written
  to the scratchpad with the Write tool worked every time.

## 2026-11-22: release 2 finished (W-12, W-15) and released as v0.7.0

- Taylor: "Finish release 2 and push it."
- W-12 stats: fixed the 5 code-review findings, reviewed (accept after fixes:
  added the Edit cards screenshot), merged (#27).
- The reviewer hang is understood well enough to avoid: reviewers given an
  exact list of allowed commands (`npm run check` once with a timeout,
  `npx vitest run <file>`, never in the background, no dev server) finished
  in about a minute, twice. Both earlier hangs were open-ended runs.
- W-15 activities built in a separate git worktree (`.worktrees/w15`) while
  W-12 was in review, then rebased onto dev. Reviewed (accept), 5 code-review
  findings and 2 reviewer notes fixed, merged (#28). Database version 6.
- Lesson: the browser check found the activity steppers squeezed to 40 px
  next to the ✓ button; tests can't see that. Keep measuring control sizes.
- Release 2 is complete: W-07, W-08, W-09, W-11, W-12, W-15, W-16 are all
  Awaiting owner. Left in the queue: W-02 and W-13 (spikes only Taylor can
  run on the phone) and W-10 (release 3, training tips).

## 2026-11-20 (morning): v0.6.0 warm-ups; W-12 built, stopped at review

- Released v0.6.0 (W-16 warm-up routines, database version 5).
- W-12 stats is built on `feature/w12-stats` (pushed, not merged): 201 tests
  pass, browser-checked at phone size, `/code-review` gave 5 small findings
  (not yet fixed: week doesn't roll over at midnight while open; e1RM PRs show
  2 decimals; week range read per card; sets/volume repeat queries; metric
  page loading header says "Body").
- **Stopped: the acceptance-reviewer hung a second time** (same failure twice).
  - What was tried: W-11's first reviewer hung ~1 h after saying it started
    `npm run check` in the background; it was stopped and a retry told to run
    everything in the foreground, which worked (as did W-16's reviewer). W-12's
    reviewer, with the same foreground instruction, wrote a 125-byte draft
    stub at 06:25 and then nothing for 38 minutes; a status message got no
    reply; it was stopped at 07:02.
  - What seems to decide it: both hangs stall right after the first draft
    save, before any verdict, which points at one long-running command the
    reviewer waits on (a background `npm run check`, or a test runner left in
    watch mode such as a bare `npx vitest` instead of `npx vitest run`).
    Untested.
  - Next session: give the reviewer the exact commands to use
    (`npm run check` with a timeout, `npx vitest run <file>`) and forbid
    `run_in_background`; then finish W-12 (review, the 5 fixes, merge,
    release) and build W-15 activities, the last release-2 item.

## 2026-11-20: v0.2.0 and hotfix v0.2.1; specs for W-07, W-08, W-09

- Taylor started an unattended loop: keep developing and push completed
  releases. Released v0.2.0 (logging, build-a-workout-from-scratch, #12).
- Found on the live site: a new version downloaded but never took over; a
  reload kept the old one (the 2026-11-08 fix waited for a full close, which a
  home-screen app rarely gets). Hotfix v0.2.1 (#13): an "Update" bar applies a
  waiting version, and the app checks for updates whenever it returns to the
  screen. Checked with two local production builds; not yet on the iPhone.
- Preflight: no queue item is Ready, so nothing more can be built until Taylor
  approves a spec. Drafted specs W-07 (backup), W-08 (history, PRs, chart),
  W-09 (journal), each with questions for Taylor.
- Lesson: `git checkout -- <file>` to undo a test edit also threw away the
  uncommitted real change in that file. Test edits go in a copy, or commit first.
- Taylor said yes to Claude approving the release-2 specs. All seven were
  reviewed, fixed and marked Ready (#16), with default answers listed in each.
- Built, reviewed and released: W-07 backup (v0.3.0), W-08 history and W-09
  journal (v0.4.0), W-11 body metrics (v0.5.0, database version 4).
- Browser checks caught real bugs the tests missed: the photo picker was
  cleared before its files were read, and an image decode could hang.
- The first W-11 reviewer hung for an hour after starting `npm run check` in
  the background. Lesson: tell reviewers to run commands in the foreground.
- Paused at 81 % of the 5-hour usage window. Next: W-16 warm-ups, W-12 stats,
  W-15 activities (all Ready).

## 2026-11-19: W-06 logging built; v0.1.0 released

- Release v0.1.0 went live on GitHub Pages (Taylor said publish):
  https://hengod-the-many.github.io/rep-record/ . Deploys run on every push to main.
- Built W-06 on `feature/w06-logging`: database version 3 (set parts, difficulty,
  to failure, open/finished sessions), logging screen, Today buttons, lb/kg.
  Decision 0003 records the set shape.
- A test that sometimes failed found a real problem: two sets saved in the
  same millisecond could pre-fill from the wrong session. Pre-fill now picks the
  latest session by date and start time.
- /code-review: 10 findings, all fixed (pre-fill from a later session, quick
  ± taps lost, kg steps off the 2.5 grid, a kept date copy orphaning its
  logged workout, and smaller ones). Reviewer: accept after fixes; both fixed.
- Lesson: browser tests that set input values by script must also fire the
  blur event; and hot reload drops unsaved drafts, so reload for real first.
- Requirements: R-04.3 and R-05.1–R-05.10 verified except R-05.6 and R-05.7,
  which are built; their history part is W-08.

## 2026-11-18 (evening): W-05 and W-14 built

- Built splits, schedules, calendar, Today, rescheduling and Undo on
  `feature/w05-w14-schedules` ([rep-record#4](https://github.com/HenGod-the-Many/rep-record/pull/4)). 79 tests.
- Review round 1 caught decisions made without asking (deleting splits/plans,
  moving earlier, collisions) and a Move preview that could differ from the save.
  Taylor decided: delete a split with its dates after a warning (undoable); plan
  deletion as proposed; build moving earlier; confirm "update everywhere".
- Round 2 caught Undo silently discarding later split edits; Undo is now
  cancelled by any later change to schedules, dates or splits.
- /code-review fixed: overflow race on the Move screen, orphaned one-date plan
  copies (pruned at app start), Today going stale after midnight, rest alert
  counting unscheduled days, impossible dates accepted.
- Defaults chosen: new workouts start at Morning; days left behind by an
  "all future" move later become rest.
- Lesson: the PWA service worker keeps serving the old build after a rebuild;
  unregister it in the test browser before re-checking.
- Suggestion (not done): one shared name-cleaning helper for plans and splits.
- Handoff: Taylor asked for a link to try the app. There is none yet: no
  release tag, no GitHub Pages site and no deploy workflow exist. Publishing
  needs a deploy workflow, release v0.1.0 (dev to main, Taylor's OK) and Pages
  turned on; that is the first half of W-02.
- Requirements: 23 verified, 37 planned (none accepted yet).

## 2026-11-18 (later): rescheduling, multi-workout days, activities

- Taylor approved requirements revision 2, then added revision 3: several
  timed workouts per day; rescheduling (move within the week with rest days
  absorbing the push and an alert when rest days drop, overflow cut choices,
  move all future, quick day edits, edit one date then keep changes); 1–10
  difficulty and mid-set weight changes on every set; activities (KF-13) and
  warm-up routines (KF-14) in release 2.
- Rescheduling became its own item, W-14, sharing the W-05 spec. Activities and
  warm-ups are W-15 and W-16.
- Calories for activities: estimated from MET value, duration and bodyweight.
  Taylor mentioned height too; the MET method doesn't need it, so it is not
  used there.

## 2026-11-18: new repo, new name, body metrics added

- Taylor created `HenGod-the-Many/rep-record` and asked to move the project
  there; the app is now Rep Record (decision 0002). Old repo to be archived.
- Re-ran kickoff as a revision. Taylor confirmed KF-01 to KF-09 as they were.
- New: KF-10 body metrics (bodyweight and height by default; measurements,
  body fat %, photos and custom metrics optional; real entries plus a 7-day
  rolling average), KF-11 Stats overview with chosen cards, both release 2.
  KF-12 Apple Health is a later goal; a web app can't read Health directly, so
  W-13 is a spike first.
- Taylor widened Claude's permissions in user settings: shell commands and
  edits no longer prompt; force-push, repo delete and secret reads stay denied,
  and recursive deletes still ask.

## 2026-11-08: kickoff and first build

- Taylor handed over the brief and answered: iPhone; lb default with a kg
  setting; splits are a cycle of N days scheduled from a start date for a set
  length; GitHub Pro, so hosting is GitHub Pages.
- Installed the main/dev/feature git workflow (hook refusal on `dev` checked).
- Wrote requirements, verification plan, queue, specs for W-01 and W-03/W-04,
  and decision 0001. Requirements are still awaiting Taylor's approval.
- Taylor said "Yes, start" to building brief steps 1–2, so W-01, W-03 and W-04
  are being built on `feature/foundation` ahead of formal approval.
- Built W-01, W-03, W-04. `npm run check`: 26 tests pass. Proved checks can
  fail: a changed seed value and a half-broken reorder each failed their test.
- acceptance-reviewer: all 10 in-scope requirements met; asked for a stricter
  reorder test (old one passed 5 of 6 runs with a real bug) and screenshots of
  3 more screens. Both done.
- /code-review: 6 findings, all fixed. The important one: the offline worker
  was set to reload the page by itself when a new version deployed; now a new
  version waits until the app is fully closed.
- Lesson: when re-testing a built PWA in the browser, a hash-only URL change
  does not reload the page, so the old bundle kept running. Reload for real.
- Not pushed yet: waiting for Taylor's OK to push and open the pull request.
