---
id: 560
title: "An isolation worktree again started from main, after 0187 was actioned; the worker reset it itself and the classifier refused the first reset"
status: open
type: rule-violation
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: no family; same failure shape as 0187 (actioned), so this is its second occurrence"
area: "subagents"
date: 2026-12-04
session_context: "PR #369: the Explore deep-link worker (isolation worktree) reported its worktree was cut from origin/main (d801ed20a), which lacks the forest code; it reset its own branch to the session branch's 95b3931c3, after the auto-mode classifier first denied a git reset --hard on a clean tree and later denied plain ls/grep/node -e reads as 'Irreversible Local Destruction'."
parked_until:
resolved:
resolution:
reference: "PR #369; observation 0187"
commands_verified: "git log of worktree-agent-a08f736c5d19d665c: bb1f4affe on 95b3931c3"
---
**Issue:** 0187's fix (a brief naming a base commit says how to get onto it) is a sentence in briefs, and the brief
that forgot it produced the same failure. Second occurrence of an actioned finding: the fix must be a barrier, not a
rewording.

**Proposed barrier:** a WorktreeCreate or SessionStart hook in the kit that, inside `.claude/worktrees/agent-*`,
checks out the controller's branch head (the kit knows it from the session's branch file) before the worker's first
tool call, so no brief has to say it. Until then the controller's brief template carries `git checkout --detach
<head>` as its first line (done in this session's audit briefs).

Partly done by #381 (4e368be0) (2026-12-04 review): as 0491: hook text (kit/install-all.sh:138-141) and run-worker.sh's `Base:` refusal; left: the proposed WorktreeCreate/SessionStart hook that checks out the controller's head is not built
