---
id: 527
title: "A second run-worker.sh of a worker's name is not refused while the first runs; its exit removed the live worker's pid file, and wait-worker.sh then said NEVER STARTED"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/run-worker.sh", "tools/claude-toolkit/workers/wait-worker.sh"]
siblings_checked: "family: the controller's worker scripts (run-worker.sh, wait-worker.sh, stop-worker.sh, audit.py). run-worker.sh guards the count of live workers and free disk, not a name already running; wait-worker.sh decides by the pid file alone."
area: "no-shores-source, starting and waiting on workers"
date: 2026-12-01
session_context: "PR #348's fix round: two workers started detached; both launchers returned at once (normal), and to see why the controller ran one launcher again in the foreground under `timeout 20`. That second run queued on the setup lock and was killed; the first worker ran to its end with commits and a report, but no anima-rules.pid existed while it ran, and both waiters on it ended 'NEVER STARTED'. The log's last line said 'WORKER anima-rules DONE'."
parked_until:
resolved:
resolution:
reference: "PR #348; ~/wt/reports/anima-rules.log"
commands_verified: "ls ~/wt/reports during the run: run, anima-page.pid present, anima-rules.pid absent while the rules worker committed; wait-worker.sh anima-rules (twice): run, 'NEVER STARTED'; tail of anima-rules.log: run, 'WORKER anima-rules DONE'"
---

**Issue:** `run-worker.sh` lets a second start of a worker name proceed while that worker is live, and the second's
exit (here a kill by `timeout`) took the first's pid file with it. `wait-worker.sh` decides "NEVER STARTED" from a
missing pid file alone, so a worker that was running, committed and reported was announced as never started, twice.

**Suggested improvement:** `run-worker.sh` refuses a start whose name has a live pid file or a live launcher (exit 3,
as for the cap), and never removes a pid file it did not write. `wait-worker.sh` reads the log's last line before
saying "NEVER STARTED": a `WORKER <name> DONE` there is DONE.

**Principle:** A liveness file is a claim one process makes for itself: let no other process delete it, refuse a
second claimant of the same name, and before reporting "never started" look for the evidence the work leaves behind.

Partly done by #381 (4e368be0) (2026-12-04 review): run-worker.sh:44-45 refuses (exit 3) a start under a live worker's name and :52 removes only its own pid file; left: wait-worker.sh:27 still says NEVER STARTED from the pid file alone, without reading the log for a `WORKER <name> DONE` written before the wait began
