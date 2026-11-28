---
type: decision
date: 2026-11-14
status: in force
---
# Review by the Owner and Claude

> "Me (the owner), Claude's review is enough"

## What it settles

- Claude reviews every change against the [[Rules]] and runs `cargo xtask check` before it is proposed.
  Replaced in part by [[CI Is the Check Before a Merge]]: `cargo xtask check` passes in CI on the pull request's
  head; before a push Claude runs `cargo xtask repo` and the tests of what changed.
- The owner reviews pull requests as they choose, and approves every merge into `main` ([[Ask Before Deploying]]).
