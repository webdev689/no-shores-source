---
id: 529
title: "The container restarts while a worker's cargo build runs beside the controller's own (twice in #335, three times in #368): every running build, test run and worker is lost"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the Toolkit caps workers at two and keeps pictures off cargo builds, but says nothing of the controller's own builds beside a worker's, nor of memory (15 GB here)"
area: "workers"
date: 2026-12-02
session_context: "#368 vast dungeons (2026-12-03/04): the platforms worker built cold while the controller ran the chambers merge check; the container restarted twice, stopping the worker (resumed by SendMessage, its uncommitted worktree intact) and the check (rerun from where it stopped). #335's towns rebuild: S4 (city, room tests) and S6 (layout) built while the controller ran tests; the container restarted, killing both workers; after resuming, the controller's cargo test -p layout beside S4's build exited 137 and the container restarted again. Worktrees and conversations survived; workers resumed with --resume."
parked_until:
proposed_rule: "Second occurrence with the rule unactioned, so a barrier, not a sentence: the kit installs a cargo shim ahead of cargo on PATH that takes a machine-wide flock before build, test, clippy or check, so two worktrees never compile at once; and the worker brief makes a worker commit a WIP checkpoint after each part that builds."
reference: "PR #335"
commands_verified: "uptime after the second restart: up 0 min; cargo test -q -p layout exit 137; ps of both workers' pids: gone"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Brief template: commit a checkpoint after each part that builds; only a push outlives the container."
---

Second occurrence (#368): the rule above was written but not actioned, and the controller again ran a full check beside a
worker's cold build. Only a lock the shell cannot skip stops the third.
Third in #368 (2026-12-04 00:52): the platforms worker itself ran two cargo test suites at once in the background; the
machine-wide lock would have held the second until the first ended.

Partly done by #381 (4e368be0) (2026-12-04 review): the shim is built: kit/cargo-lock.sh laid ahead on PATH (install-all.sh:157-158) holds /tmp/cargo-build.lock for build, test, check and clippy; left: the template's WIP checkpoint commit after each part that builds (no such line)
