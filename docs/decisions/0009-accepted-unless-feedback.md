# 0009: Everything released is accepted unless Taylor gives feedback

Date: 2026-12-17

## Context

Each spec ended with an acceptance script for Taylor to run on the iPhone, and
an item stayed "Awaiting owner" until Taylor ran it. By 17 December, 24 items
from W-01 to W-28 were waiting, all released and most of them used in real
workouts. Taylor does not want to go through scripts: "In general I think most
everything should be accepted unless I provide feedback on it. If I have
something I don't like, I'll say it."

## Decision

- A released item is **Accepted** unless Taylor has raised a problem with it.
  The worker sets Accepted when the release that holds the item is merged into
  `main`.
- Feedback on a released item becomes a fix (`fix/` or `hotfix/`, or a new
  queue item if it is a change of mind rather than a bug).
- Specs keep an acceptance script, because it states plainly what the item
  should do, but nobody has to run it.
- The checks before a release do not change: tests, screenshots and the
  acceptance-reviewer's verdict.
- On 2026-12-17 every item that was Awaiting owner became Accepted, and
  every `verified` or `built` requirement became `accepted`.

## Rejected

- **Tracking which features Taylor has used** (from backups, or a log of
  screens opened inside the app): it would tell us what was tried, not whether
  it was liked, and Taylor's feedback answers that directly.

## Consequences

- "Not seen on the iPhone" stays true for most items. A problem that shows up
  only on the phone is found when Taylor meets it, not before a release.
- R-08.1 and R-08.2 (install, offline use, data kept for 8 days) still belong
  to the W-02 spike and stay `planned`, so KF-08 is not marked accepted.
