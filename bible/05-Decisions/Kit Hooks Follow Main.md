---
type: decision
date: 2026-11-30
status: in force
---
# Kit Hooks Follow Main

A session installs the kit's hooks once, at its start. After a merge of `main` brought a newer Bash guard, the session
kept running the older copy, which refused what `main`'s allowed (observation 0430). Offered the fix (the hooks laid
again from `main` after a merge), and told it would wait on the owner's yes to it specifically, the owner answered:

> "Yes"

## What it settles

- **The kit's hooks follow `main`.** After each merge and checkout, the clone lays the kit's hooks again from
  `origin/main` wherever they differ: the Bash, syntax and Serena guards, and the git hooks ([[Toolkit]], "Hook
  refresh").
- **Never from an older branch**: the hooks are read from `origin/main`, not the working tree, so checking out an old
  branch brings back no older guard.

Links: [[Toolkit]].
