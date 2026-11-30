---
type: decision
date: 2026-11-30
status: in force
---
# One Read of CI Passes the Toolkit's Guard

The toolkit's Bash guard refused every read of CI with `gh` in a cloud session and pointed to the GitHub tools, which
were then retired, so a session could not see a pull request's checks or a run's state at all. Asked whether the guard
should let a session read them, one look at a time and never a waiting loop, the owner answered: "Allow single reads
(Recommended)"

## What it settles

- One `gh` read of a pull request's checks or a run's state passes the guard; a loop, a sleep or a watch around it is
  still refused, and waiting on CI is still done by subscribing to the pull request's activity.

Links: [[Toolkit]].
