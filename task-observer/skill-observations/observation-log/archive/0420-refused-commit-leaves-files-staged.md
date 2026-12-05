---
id: 420
title: "A commit the commit-msg hook refuses leaves its files staged, and the next commit in a batch sweeps them in"
status: actioned
type: workflow-gap
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: observation 0401 covers the width check before a push, not a refused commit in a batch"
area: "committing"
date: 2026-11-30
session_context: "PR #306 audit: six commits made in one Bash call with a helper doing git add then git commit; two first lines were over 100 characters, the hook refused them, and their files went into the following commits; found by git show --stat, split again before pushing."
parked_until:
reference: "PR #306, head a9f8cfac"
commands_verified: "git show --stat <sha>; git checkout <sha> -- <paths> on a detached base, cherry-pick the rest; run"
resolved: 2026-12-04
resolution: "#382 (5a456230): kit/git-hooks/commit-msg:22 and pre-commit:43 say the files stay staged (`git reset -q`), and Toolkit.md:87 says to chain a batch's commits with `|| { git reset -q; exit 1; }`"
---

**Issue:** `git add -- paths && git commit -F -` in a chain: a refused commit leaves the index staged, so the next
group's commit holds both groups under the wrong message.

**Suggested improvement:** In a batch, chain each commit with `|| { git reset -q; exit 1; }` so a refusal stops the
batch with the index clean; or check each first line's length before committing (the hook's limit is 100).

**Principle:** A batch of steps that each assume a clean start must stop, and clean up, at the first failure.

**Second instance (same session, PR #306's CI fix):** a single commit's 104-character first line was refused again; the
files stayed staged and the push that followed in the same command pushed nothing ("Everything up-to-date"). Caught by
reading the output, not by the chain stopping.
