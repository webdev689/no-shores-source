---
id: 523
title: "audit.py's DROPPED DOCS check diffs origin/main...HEAD, so a worker forked from a feature branch is charged with the branch's own hunks"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/audit.py"]
siblings_checked: "family: the controller's worker checks (audit.py, wait-worker.sh, run-worker.sh). Only audit.py reads a diff; run-worker.sh writes the worker's base to <reports>/<name>.base, which audit.py does not read."
area: "no-shores-source, auditing a worker before its merge"
date: 2026-12-01
session_context: "PR #348's fix round: two workers forked from the PR's head 22acc50b. audit.py flagged DROPPED DOCS in crates/room/src/spells.rs for both, the same three lines; the page worker never edited crates/, and all three lines stand in both worktrees. The hunk is the PR's own rewrap of the Spell doc block against main."
parked_until:
resolved: 2026-12-04
resolution: "#381 (4e368be0): kit/workers/audit.py:12,17 diffs from base_of(wt) (kit/workers/audit_checks.py:15-27: <reports>/<name>.base, else main's newest merge into the branch, else origin/main's merge-base)"
reference: "PR #348; ~/wt/reports/anima-rules.base and anima-page.base (22acc50b)"
commands_verified: "python3 tools/claude-toolkit/workers/audit.py ~/wt/anima-rules and ~/wt/anima-page: run, both flag spells.rs; grep of the three lines in both worktrees: run, present; audit.py line 11 diffs origin/main...HEAD: read"
---

**Issue:** The dropped-docs check in `audit.py` reads `git diff -U0 origin/main...HEAD` in the worker's worktree. A
worker forked from a feature branch (as each fix-round worker on a pull request is) is then charged with every hunk
the branch made against main, not its own. Here both workers were flagged for the same doc block the pull request had
rewrapped; checking it cost a grep in each worktree and a read of the diff, and a real drop by a worker would sit
among such false ones.

**Suggested improvement:** Diff from the worker's own base: `run-worker.sh` already writes it to
`<reports>/<name>.base`; read that (falling back to `origin/main...HEAD` where it is absent).

**Principle:** A check meant to judge one actor's change must diff from that actor's starting point, not from a
shared trunk; otherwise it reports everyone's history as theirs, and its real findings drown.
