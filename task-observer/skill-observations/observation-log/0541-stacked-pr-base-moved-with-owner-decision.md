---
id: 541
title: "A pull request stacked on another session's branch learns of that branch's new owner decisions only from a merge conflict"
status: open
type: workflow-gap
skill: []
proposes_skill: []
target_file: ["CLAUDE.md", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: #354 is about publishing guards after a main merge, not a moved base; no sibling covers a stacked base"
area: "coordinating sessions"
date: 2026-12-03
session_context: "PR #369 (Explore's forest) is stacked on #365's branch ccr-8e3f3352-pbf2ws, which the Underbough session kept working on. It pushed 'Open Underbough's Pathway Gate onto a straight forest ride' with the owner's answers ('What the player sees isnt another zone...'), which bear on where the forest's first block begins. This session found it only when the PR showed mergeable_state dirty after its second push, hours of building later."
parked_until:
resolved:
---

## Issue

CLAUDE.md's "Every session" step 2 lists running sessions before resuming from the hand-off, which catches a clash at
the start. A session whose pull request is based on another live session's branch has no point after that where it
looks at the base's new commits, so an owner decision recorded on the base (here the gate opening onto a ride, which
changes where the forest begins) arrives only as a bible merge conflict, after the dependent work is built and pushed.

## Proposed improvement

Make the moved base visible without relying on memory: the kit's pre-push hook (or `pr-state.sh`) could print, for a
branch whose pull request's base is not `main`, the base's commits the branch lacks and any `bible/05-Decisions` or
`bible/07-Open` files they touch, so each push shows the other session's new decisions before more is built on the
old ones.

Partly done by #381 (4e368be0) (2026-12-04 review): kit/pr-state.sh:57-59 prints BASE NOT MAIN for a pull request into another branch; left: the base's commits the branch lacks, and the bible/05-Decisions or 07-Open files they touch, are not printed
