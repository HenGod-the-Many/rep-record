# W-30 evidence: sick and rest days

Taken 2026-12-17 from the production build (`vite preview`) in Chromium at 375 × 812, light and dark, by clicking through the app (`/tmp` script, not kept). The dev data had no program on the calendar, so these days have no planned workouts. Skipping planned workouts is covered by `src/db/sickrest.test.ts`.

- `02-home-choose-*`: Home → **Not training today**: Sick or Resting.
- `03-home-resting-*`: today marked Resting. The hero card says so, with a **Clear** card and the **Recovery** card (a quiet day: the two first basics).
- `04-day-sick-*`: a past date marked Sick from its day view's "…" menu (**Not training (sick or resting)…**). No Recovery card.
- `05-calendar-*`: Calendar with 15 Dec Sick (hatched) and 17 Dec Resting (filled), and both in the key. Screen-reader labels read "2026-12-15: sick" and "2026-12-17 (today): resting". A mark alone doesn't add the note bar.

Clearing the mark from Home brought back **Not training today** in both modes.
