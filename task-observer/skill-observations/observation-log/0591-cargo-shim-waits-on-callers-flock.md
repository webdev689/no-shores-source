---
id: 591
title: "The kit's cargo shim waited forever under a caller's `flock -o /tmp/cargo-build.lock cargo ...`"
status: actioned
type: tool-misfire
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/cargo-lock.sh", "tools/claude-toolkit/cargo-lock-test.sh", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: run-worker.sh's set-up holds the lock with `flock 9` on a descriptor and sets CARGO_LOCK_HELD, so it was never caught; no Toolkit, Testing or brief-template text on any origin branch says to wrap cargo in flock"
area: "kit, cargo lock"
date: 2026-12-05
session_context: "A cloud worker on PR #369 wrapped cargo in flock of the shim's own lock; the shim's inner flock waited on its ancestor. The owner's brief cited observation #508, which is a different entry (the passages' fingerprint); no entry for this hang was in the restored log."
parked_until:
reference: "PR #394"
commands_verified: "cargo-lock-test.sh's new case failed on the old shim after its 10 s timeout and passes on the new; flock -o /tmp/cargo-build.lock cargo xtask repo passed with the real cargo"
resolved: 2026-12-05
resolution: "#394: cargo-lock.sh walks /proc ancestors and runs at once under a flock naming the same lock file; Toolkit.md says plain cargo is enough"
---

**Issue:** a caller that takes the build lock itself and then runs the shim deadlocks: the shim's `flock` waits on the caller's.

**Suggested improvement:** the shim recognises an ancestor `flock` of its own lock (done in #394).

**Principle:** a lock wrapper must treat a lock its caller already holds as held.
