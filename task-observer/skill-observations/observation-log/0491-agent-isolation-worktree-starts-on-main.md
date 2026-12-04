---
id: 491
title: "A worker's Agent isolation worktree can start on main, not the session's feature branch; the worker builds on the wrong base unless its brief names the commit to reset to"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: 0429 (forked from an unchecked commit) and 0456 (audit diffs the branch) are about a fork's base too, but neither covers the worktree starting on main; the same brief-common.md serves every worker, so the fix is one line there and in Toolkit.md's worker section"
area: "no-shores-source, parallel workers"
date: 2026-12-03
session_context: "#368 vast dungeons: the CC0 wiring worker reported its isolation worktree started on main, not the PR branch ccr-4ee1b4d3-7gqppx; it noticed and reset to af5f66ab before building. The next two fix briefs (brief-fix-room.md, brief-fix-rules.md) open with git reset --hard <head> and a log check."
parked_until:
resolved:
resolution:
proposed_rule: "A worker brief names the exact commit the work builds on and makes the worker's first step git reset --hard <that commit> and a git log -1 check; Toolkit.md's worker section says isolation worktrees may start on main."
reference: "branch ccr-4ee1b4d3-7gqppx, worker report for commit 75946cdc"
commands_verified: "git -C .claude/worktrees/agent-a4b786142760488c9 log --oneline -3"
---

A worker that does not notice builds and tests its part against main, and its merge then carries a stale base or
conflicts throughout. The wiring worker caught it only because it checked its log. Barrier: the brief's first step is
the reset to a named commit, which a template can carry.

Partly done by #381 (4e368be0) (2026-12-04 review): the SubagentStart hook tells every sub-agent its first command is `git switch -c <name> <base>` (kit/install-all.sh:136-141) and run-worker.sh:33-35 refuses a HEAD other than the brief's `Base:`; left: nothing checks an Agent-tool worktree's HEAD, so a brief naming no base still starts on main
