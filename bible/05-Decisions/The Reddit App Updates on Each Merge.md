---
type: decision
date: 2026-11-30
status: in force
---
# The Reddit App Updates on Each Merge

Asked whether the Reddit app should update itself on each merge, as the Discord bot does, or stay a workflow run by
hand:

> "All set up, and we can do an update on each merge"

## What it settles

- A merge into `main` updates the [[Reddit App]] on the subreddit once the same commit has passed the check, when what
  the app is built from changed since its last update. The owner's yes to a merge covers it, as it covers the
  [[Discord Bot]] ([[The Discord Bot Deploys on Each Merge]]).
- The workflow still runs by hand from `main`, updating whether anything changed or not.
