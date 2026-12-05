---
id: 430
title: Kit hooks stay at the session start's version after a merge of main brings newer ones
date: 2026-11-30
kind: tool-misfire
skill: []
target_file: ["tools/claude-toolkit/install-all.sh", "tools/claude-toolkit/hooks/rtk-guard.py"]
status: actioned
resolved: 2026-12-04
siblings_checked: "none: the target is a repo file, not a skill; no family applies (checked at the 2026-12-04 review)"
---

## What happened

The session installed the kit at its start. A later merge of main brought 95a6ba227, which changed
`tools/claude-toolkit/hooks/rtk-guard.py` so one read of a run's state passes (the owner's yes). The copy at
`~/.claude/hooks/rtk-guard.py` stayed the old one, which refuses every read of check runs or action runs, so
reading the deploy run of a merge once was refused twice.

## Fix in the session

Copied each kit hook that differed from the repo (`cmp` then `cp`, only rtk-guard.py differed); the read then passed.

## Proposed change (needs the owner's agreement)

After a merge or pull of main that touches `tools/claude-toolkit/`, rerun the hook copies of `install-all.sh`, or have
the installed hooks exec the repo's copy (`$REPO_DIR/tools/claude-toolkit/hooks/...`) so they never go stale.

Routed at the 2026-12-04 review: `skill:` read claude-toolkit (install-all.sh, hooks/rtk-guard.py), which does not perform this fix; the fix goes to `target_file:`.
