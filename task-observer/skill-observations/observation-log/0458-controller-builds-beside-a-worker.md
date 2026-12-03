---
id: 458
title: "The container restarted twice while a worker's cargo build ran beside the controller's own (the second time the controller's cargo test died with 137): both runs' processes were lost"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the Toolkit caps workers at two and keeps pictures off cargo builds, but says nothing of the controller's own builds beside a worker's, nor of memory (15 GB here)"
area: "workers"
date: 2026-12-02
session_context: "#335's towns rebuild: S4 (city, room tests) and S6 (layout) built while the controller ran tests; the container restarted, killing both workers; after resuming, the controller's cargo test -p layout beside S4's build exited 137 and the container restarted again. Worktrees and conversations survived; workers resumed with --resume."
parked_until:
resolved:
resolution:
proposed_rule: "While a worker builds, the controller runs no cargo build or test of its own; a worker of the room crate builds with CARGO_BUILD_JOBS=3; and a worker commits what holds together often, so a restart costs only its processes."
reference: "PR #335"
commands_verified: "uptime after the second restart: up 0 min; cargo test -q -p layout exit 137; ps of both workers' pids: gone"
---
