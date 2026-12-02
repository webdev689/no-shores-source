---
id: 462
title: "After a container restart the picture lock named a pid that a new, unrelated process held, so webgpu-shot refused to run until the lock was removed by hand"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/webgpu-shot.cjs"]
siblings_checked: "checked: webgpu-shot.cjs takeLock takes over a lock only when its pid is dead; it stores the pid alone, no boot id or start time; Toolkit.md says nothing of a stale lock after a restart"
area: "pictures"
date: 2026-12-02
session_context: "PR #349 (the phone build): the container restarted twice mid-session; /tmp survived, pid numbers began again, and the lock's old pid belonged to a live process, so the next picture run said another run held the lock."
parked_until:
resolved:
resolution:
proposed_rule: "The picture lock stores the pid with the boot id (/proc/sys/kernel/random/boot_id); a lock written under another boot is stale and taken over."
reference: "PR #349, controller session"
commands_verified: "read takeLock in tools/claude-toolkit/webgpu-shot.cjs (lines 55-75): alive is decided by process.kill(holder, 0) alone"
---

The pid alone cannot tell a run that died with the container from a new process that happens to get the same number.
