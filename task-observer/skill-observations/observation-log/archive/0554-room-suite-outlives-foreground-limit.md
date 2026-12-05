---
id: 554
title: "A crate's full test suite (the room's, ~8 min in release) outlives the 10-minute foreground Bash limit with its sibling crates; every worker found it by timing out first"
status: actioned
skill: []
target_file: bible/03-Code/Toolkit.md
siblings_checked: "checked: subagent-driven-development also writes worker briefs and would take the same line; instance-specific timing otherwise"
session_context: "No Shores, branch ccr-3f3435ba-yqd2se, 2026-12-03: life skills and Explore build, four worktree workers"
date: 2026-12-03
resolved: 2026-12-04
resolution: "#382 (5a456230): kit/hooks/rtk-guard.py:215-236 refuses a foreground `cargo test -p room` (alone or with siblings) or the whole workspace with no filter, naming 8 to 15 minutes and run_in_background; Toolkit.md:90 lists it"
---

## Issue

`cargo test --release -p room --lib` takes 7.5 to 8 minutes. Run in one foreground call with the other touched crates
(gear, protocol, room-wasm, wilds), it passes the 10-minute Bash limit. Three workers (room gather, Explore waves,
Explore ruins) each started it in the foreground, hit the limit, then re-ran it in the background. The lead hit it
once too, earlier in the session.

## Proposed improvement

A worker brief that names a slow suite says to run it in the background from the start and wait with an until-loop
on its log. Better: the project's Toolkit note lists the suites known to outlive the limit, so both briefs and the
lead read it from one place.

Routed at the 2026-12-04 review: `skill:` read dispatching-parallel-agents, which does not perform this fix; the fix goes to `target_file:`.
