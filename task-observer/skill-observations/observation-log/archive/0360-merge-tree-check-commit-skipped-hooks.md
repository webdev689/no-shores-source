---
id: 360
title: "To check a working tree against main with git merge-tree, a throwaway commit was made with --no-verify"
status: actioned
type: correction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit's Commit guard row forbids --no-verify; observation 352 is the refusal that makes merge-tree checks needed"
area: "keeping a branch clear of conflicts by hand"
date: 2026-11-28
session_context: "#272: merge-tree reads commits, not the working tree, so each placement was checked with a commit; once, a throwaway commit skipped the hooks and was reset at once, never pushed."
parked_until:
reference: "PR #272"
commands_verified: "run: git commit with the trailers, then git merge-tree --write-tree HEAD origin/main"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Branches and Merging.md: merge-tree's exit status (1 on a conflict) and commit-tree for a tree; reproduced in scratch repos."
---
Proposed: Toolkit names the way to check a working tree against main without a commit (a temporary index:
GIT_INDEX_FILE=... git add -A && git write-tree, then git merge-tree --write-tree --merge-base ... ), or says to commit
with the trailers each time.

Partly done by #382 (5a456230) (2026-12-04 review): `--no-verify`, `git commit -n` and core.hooksPath are refused (kit/hooks/rtk-guard.py:76-80); left: Toolkit names no way to check a working tree against main without a commit (a temporary GIT_INDEX_FILE)
