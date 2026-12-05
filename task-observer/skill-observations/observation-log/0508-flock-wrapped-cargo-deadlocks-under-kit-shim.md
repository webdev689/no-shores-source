---
id: 508
title: "A brief's `flock -o /tmp/cargo-build.lock cargo ...` hangs forever in a cloud worker: the kit's cargo shim (~/.local/bin/cargo, cargo-lock.sh) takes the same lock again under the outer flock"
status: open
type: tool-misfire
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/cargo-lock.sh", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: cargo-lock.sh exempts only CARGO_LOCK_HELD (set by itself and run-worker.sh), not an outer flock; locally ~/.local/bin/cargo is absent (install-all laid it in the cloud worker only), so the controller's own flock-wrapped runs did not hang"
area: "workers"
date: 2026-12-05
session_context: "#369 controller, cloud worker daily-forest (session_01YQSt828YjW4h1gdFMJ3JKb) reported it; read in cargo-lock.sh: an outer `flock -o lock cargo` holds the lock, the shim then blocks on `flock -o lock real-cargo`. (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved:
resolution:
reference: "tools/claude-toolkit/cargo-lock.sh lines 16-21; ~/wt/briefs/common-369.md (Cargo always through flock)"
commands_verified: "read cargo-lock.sh; ls ~/.local/bin/cargo (absent locally)"
---
The controller's worker brief told workers to wrap cargo in flock; where the kit's shim is installed that waits on itself. Fix candidates: the shim runs at once when an ancestor is `flock ... <its lock>` (walk /proc ppid), or the briefs say plain `cargo` (the shim locks). The controller's briefs now say plain cargo where the shim is installed.

Recurrence, 2026-12-05 06:36Z, the controller itself: after the kit was installed again following a restart, `~/.local/bin/cargo` now stands in the controller's container too, and the controller's own `flock -o /tmp/cargo-build.lock cargo clippy` (background bo8dnzp91) waited on itself for minutes ("another build holds /tmp/cargo-build.lock; waiting"). Its siblings_checked line ("locally the shim is absent") no longer holds. Stopped it and ran plain `cargo`. The fix candidate (the shim notices an outer flock on its own lock) would end both.
