---
id: 375
title: "The pre-push guard let a new branch's merge of main through, where main had changed a publishing path, and the freesound workflow ran from the branch"
status: resolved
type: tool-bug
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/git-hooks/pre-push", "tools/claude-toolkit/check_tools.py"]
siblings_checked: "checked: Toolkit.md's Push guard row already promised this case; check_tools.py tested only a direct change"
area: "toolkit"
date: 2026-11-29
session_context: "Codebase audit: merging main (#279's content/audio/freesound.json) into a branch never pushed, then pushing it, started freesound.yml on the branch. `git log --name-only` lists no files for a merge commit. The run was cancelled within ten minutes, before any publish; the hook now passes --diff-merges=first-parent and check-tools pushes such a branch."
parked_until:
resolved: 2026-11-29
resolution: "fixed in #288: pre-push lists a merge against its first parent; check-tools' pre-push guard check covers it (FAIL on the old hook, PASS on the new)"
reference: "tools/claude-toolkit/git-hooks/pre-push changed(); GitHub run 46215745750 (cancelled)"
commands_verified: "run: bash tools/claude-toolkit/check-tools.sh, pre-push guard FAIL (merged rc 0) before, PASS after"
---
