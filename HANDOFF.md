# Handoff note
Written: 2026-11-28 by the handoff skill

## Waiting for review
- v0.10.0 released (#64, tag v0.10.0): W-25 workout timer, exercise timing, save as you change; run the acceptance script in docs/specs/W-25-workout-timer.md on the iPhone
- Hotfix v0.9.1 (tag v0.9.1): the tab bar no longer sticks mid-screen; check it on the phone after the keyboard closes
- v0.9.0 released (#54, tag v0.9.0): the Plate redesign (W-20) is live; run the acceptance script in docs/specs/W-20-ui-redesign.md on the iPhone (text size, VoiceOver, airplane mode, bodyweight in 2 taps)
- Hotfix v0.8.1 (tag v0.8.1): drop sets can be entered exactly; try it on the phone
- Release 3 (v0.8.0): W-17 as-run logging, W-18 plan folders, W-19 supersets and circuits; acceptance scripts in each spec, entries in docs/queue.md
- Release 2 and earlier items still Awaiting owner: acceptance steps in docs/queue.md and docs/verification-plan.md

## Open questions
- Should ticking a set resume a paused timer? (sets ticked while paused do not count)
- Renames have no Cancel on the phone (Escape cancels on a keyboard); OK?
- Taylor would like to override a workout's or exercise's derived time: a new item, not yet specced

## Prompts for another session
- In C:\Taylors_Repos\Work Out Journal, continue W-22 with the work-item skill (spec docs/specs/W-22-duration-predictions.md, approved by Taylor 2026-11-28; slice 1 merged as #68). Slice 2 is coded on branch feature/w22-workout-predictions but not yet browser-checked or reviewed: check it, get the acceptance-reviewer, merge, then slices 3 to 5, one pull request each; release only on Taylor's OK. Read the top of docs/journal.md first

## Completion
88 requirements: 69 verified, 10 built, 9 planned, 0 accepted
