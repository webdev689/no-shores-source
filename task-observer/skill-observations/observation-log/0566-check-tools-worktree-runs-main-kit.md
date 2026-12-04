---
id: 566
title: "check-tools tests the installed or main checkout's kit, not a worktree's (KIT_DIR, installed hooks), and cannot run one check: a worker changing the kit cannot check its own change"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/check-tools.sh", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the target is a kit script, not a skill; audit.py is run with an explicit worktree path and is unaffected"
area: "no-shores-source, worker self-checks"
date: 2026-12-04
session_context: "Observations review apply phase: the kit-workers worker's OBSERVATIONS line, then the kit-gates worker's (decisions 1, 2, 10)."
parked_until:
resolved:
resolution:
---
# check-tools from a worktree reads KIT_DIR's kit

The kit-workers worker ran `check-tools.sh --worker` in its worktree. KIT_DIR, set in the session's environment by
install-all.sh's run from the main checkout, made the script check the main checkout's kit, not the worktree's
changed one. Its result was green for a kit it had not changed. Reported by the worker, not re-run here (unchecked).

Proposal: check-tools.sh takes the kit beside itself (`dirname "$0"`) unless KIT_DIR is given on its own command line,
or names the kit it checks in its first line.

The brief's "runs the pinned tests" was also read by the worker as "checks the transcript and resumes", as result-B F
designs it: no change needed.

Second instance, same day: the kit-gates worker, changing the hooks, found check_tools.py tests the installed hooks
(~/.claude/hooks, .git/hooks), so its worktree's hook edits could not be checked; it pointed its new checks at the
checkout's sources (KIT/hooks, KIT/git-hooks) while the older checks still read the installed copies. check_tools.py
also has no way to run one check, so it wrote a scratch runner. Proposal widened: `check-tools.sh --only <name>` and
every check reading the kit beside the script.


Another instance (2026-12-04, kit-notes worker, decision 13): it ran check_tools.py's new `scanners` check through a scratch runner, as there is no way to run one check; the controller did the same for "push guard gates" (a scratch run_gates.py that execs the helpers and one block).
