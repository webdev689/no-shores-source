---
id: 530
title: "Three container restarts in two days killed every running worker and the controller's monitors; --resume recovered them, but a worker's unsaved progress (a plan, its pictures) was redone each time"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/run-worker.sh", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: run-worker.sh --resume continues the worker's conversation (claude -c) and works after a restart; the kit must be reinstalled first (install-all.sh)"
area: "workers"
date: 2026-12-03
session_context: "#352: restarts on 2026-12-02 and twice on 2026-12-03; each time the controller reinstalled the kit and resumed both workers with a short note; fishing lost its audit progress once because it had not committed."
parked_until:
resolved:
resolution:
proposed_rule: "Toolkit says how to recover from a restart (reinstall, clear stale locks, resume each worker whose pid is gone); briefs ask workers to commit each finished fix before moving on."
reference: "/root/wt/PLAN.md log"
commands_verified: "pgrep showed no worker after each restart; run-worker.sh --resume restarted them; git log showed their commits intact"
---

Partly done by #383 (01f26c43) (2026-12-04 review): done: a picture lock left from before a restart is cleared by boot id (shot-guards.cjs:20-33); left: Toolkit.md's restart recovery (reinstall, resume each worker whose pid is gone) and a brief line to commit each finished fix (grep restart: empty).
