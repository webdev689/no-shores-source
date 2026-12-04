---
id: 414
title: "The controller committed three times with comment and note lines past 120, which only the pre-push run of cargo xtask repo refuses, so each needed a rewrap commit"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/git-hooks/pre-commit", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: 0053 (width held by review, parked) predates the repo check's width rule; 0336 (piped gate) is the push side; this is the commit side, instance-specific to the kit's hooks"
area: "committing"
date: 2026-11-30
session_context: "Third time 2026-11-30: `cargo xtask repo; git add ...; git commit` chained with `;`, so the printed problem did not stop the commit. Acting on a player's feedback (PR #306): edits to notes and comments committed without running cargo xtask repo after the last edit; the pre-push hook refused once, and a later commit needed a follow-up rewrap commit."
parked_until:
reference: "PR #306 commits cde25d95, 31a458a8, 5be4e3e2"
commands_verified: "cargo xtask repo | python3 -I tools/rewrap/rewrap.py fixed each; run"
resolved: 2026-12-04
resolution: "#382 (5a456230): kit/git-hooks/pre-commit:37-42 runs `cargo xtask repo` at commit and names the rewrap command; a commit after a `;`-joined check is refused (kit/hooks/rtk-guard.py:195-203)"
---

**Issue:** The commit hook checks Prettier, archives and line endings, not the 120-character width of comments and
notes, which `cargo xtask repo` checks at push. Twice in one session the controller committed note and comment edits
past 120 and needed a second "rewrap" commit, adding noise to the pull request's history.

**Suggested improvement:** Run the repo check's width rule (or `cargo xtask repo` on the staged files alone) in the
pre-commit hook, refusing a commit whose staged comments or notes run past 120 and naming the rewrap command.

**Principle:** A check that will refuse the push belongs at commit time when it is cheap, or every slip costs an extra
commit.

**Third instance:** the check ran in the same command as the commit, joined by `;`, so its failure printed and the
commit went ahead. Running the check by hand does not hold: the barrier has to be the hook.
