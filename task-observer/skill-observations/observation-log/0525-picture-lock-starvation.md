---
id: 525
title: "One worker's back-to-back picture runs held /tmp/webgpu-shot.lock for over an hour, starving the other worker's queued runs"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/webgpu-shot.cjs"]
siblings_checked: "checked: takeLock is a plain file lock with no queue or fairness; Browser QA says one run at a time"
area: "browser-qa"
date: 2026-12-02
session_context: "#352: strikes-events took pictures for over an hour while fishing's three shoot.sh waiters slept; earlier the islands worker did the same to strikes-events, which ended with no pictures at all."
parked_until:
resolved:
resolution:
proposed_rule: "The driver's lock queues its waiters in order (a ticket file), or a worker yields the lock after each plan; briefs ask for one plan with many shots rather than many plans."
reference: "PR #352"
commands_verified: "cat /tmp/webgpu-shot.lock and /proc/<pid>/cwd showed the holder's worktree; pstree of the waiting worker showed three shoot.sh sleeping"
---

Partly done by #383 (01f26c43) (2026-12-04 review): done: waiters take tickets served in the order they came, the wait names the holder's pid (shot-guards.cjs:43-89, test webgpu-shot.test.cjs:60); left: briefs asking for one plan of many shots rather than many plans (not in brief-common-template.md).
