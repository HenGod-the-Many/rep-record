# Rep Record

Phone-first PWA for planning workouts, logging sets, journaling and tracking body metrics. Single user,
no backend: all data lives in the browser (IndexedDB via Dexie) with JSON
export/import for backup. Primary device is an iPhone (Safari / home-screen app).

## Where things are

- Status of work items: `docs/queue.md` (start here). Requirements: `docs/requirements.md`. Test plan: `docs/verification-plan.md`. User tests: `docs/user-tests.md`. Decisions: `docs/decisions/`. Journal: `docs/journal.md`. Parked ideas: `docs/ideas.md`.
- To start a session: "Use the work-item skill on the next item in `docs/queue.md`".
- App source: `src/` (data layer in `src/db/`)

## Commands

- `npm run dev`: local dev server
- `npm test`: unit tests (Vitest + fake-indexeddb)
- `npm run build`: type-check and production build
- `npm run check`: everything (type-check, tests, build); must pass before a PR
- `npm run e2e`: user tests in a real browser (`e2e/`, about a minute); run before a PR that touches a screen

## Rules for this project

- History follows the exercise: every history/PR query keys on
  `SetLog.exerciseId`, never on a plan or split ID.
- Exercises are archived, never deleted.
- Weights are stored in pounds; the display unit is a setting.
- The look follows `docs/design/design-system.md`. Colours are written only in
  `src/palettes.css`, and `src/ui/palette.test.ts` measures them.

## Git workflow

This repo uses main / dev / feature branches. See
[docs/git-workflow.md](docs/git-workflow.md); the rules Claude follows are in
`.claude/rules/git-workflow.md`.
