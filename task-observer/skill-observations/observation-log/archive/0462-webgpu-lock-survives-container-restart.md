---
id: 462
title: "After a container restart the picture lock named a pid that a new, unrelated process held, so webgpu-shot refused to run until the lock was removed by hand"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/webgpu-shot.cjs"]
siblings_checked: "checked: webgpu-shot.cjs takeLock takes over a lock only when its pid is dead; it stores the pid alone, no boot id or start time; Toolkit.md says nothing of a stale lock after a restart"
area: "pictures"
date: 2026-12-02
session_context: "PR #349 (the phone build): the container restarted twice mid-session; /tmp survived, pid numbers began again, and the lock's old pid belonged to a live process, so the next picture run said another run held the lock."
parked_until:
proposed_rule: "The picture lock stores the pid with the boot id (/proc/sys/kernel/random/boot_id); a lock written under another boot is stale and taken over."
reference: "PR #349, controller session"
commands_verified: "read takeLock in tools/claude-toolkit/webgpu-shot.cjs (lines 55-75): alive is decided by process.kill(holder, 0) alone"
resolved: 2026-12-04
resolution: "#383 (01f26c43): shot-guards.cjs:11-33 a lock or ticket from another boot (boot_id) is stale; :43-62 the pid and boot beside the lock, trusted for its own pid; test webgpu-shot.test.cjs:40 \"a lock written in another boot is stale, though its pid now runs\"."
---

The pid alone cannot tell a run that died with the container from a new process that happens to get the same number.
