---
id: 457
title: "The hand-off grew to 777 lines: sessions kept each merged pull request's write-up in Next, though the note's own opening says a merged one leaves it"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["bible/Hand-off.md", "crates/xtask/src/checks/vault.rs", "CLAUDE.md"]
siblings_checked: "checked: CLAUDE.md's every-session step 4 says to rewrite the hand-off and keep each open PR to one line, its detail in the PR; the hand-off's opening says a merged PR leaves it; no repo check measures the hand-off"
area: "hand-off"
date: 2026-12-01
session_context: "2026-12-01 bible review: Next was 576 of 777 lines, and 41 of its 82 entries were merged pull requests' write-ups (merged on the owner's yes, deploys, audited by N reviewers, run numbers); the open PR list was stale (#346 merged, three drafts missing). Rewritten by hand to 639 lines, each merged PR's leftovers kept and its unseen items moved to one list."
parked_until:
resolved:
resolution:
reference: "bible/Hand-off.md at main 5965a43b against this session's branch ccr-3aa81ef6-fepedz"
commands_verified: "awk over Hand-off.md's sections: Next 576 lines; grep of Next's entries naming merged or a PR number: 41 of 82; gh api pulls?state=open listed #348, #345, #335 missing from the list"
---

**Issue:** The rule lives only in prose (CLAUDE.md step 4 and the note's own opening), and each session appends its
own pull request's account to Next on merge instead of cutting it down. Nothing measures the note, so the growth went
unseen until a review: half of Next was history the pull requests already hold.

**Suggested improvement:** A structural barrier rather than a rewording, for the owner's agreement: a vault check that
refuses a hand-off over a set size, or a Next entry that says "merged"; or have `pr-state.sh` print each Next entry
naming a merged pull request at the session's end, before the hand-off is rewritten.

**Principle:** A note every session appends to and none is made to prune grows without bound; give its pruning rule a
check that runs at the moment the note is written.

Partly done by #381 (4e368be0) (2026-12-04 review): kit/pr-state.sh:60-72 prints the hand-off's line count, HAND-OFF STALE for a merged entry under "Open pull requests" and HAND-OFF MISSING; left: Next entries naming a merged pull request are not listed, and nothing refuses a hand-off past a size
