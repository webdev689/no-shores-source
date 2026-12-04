---
id: 504
title: "A note and a code comment stated what the movement does (a body 'nudged clear') before any play or test showed it"
status: open
type: open-source
skill: []
proposes_skill: []
target_file: ["CLAUDE.md"]
siblings_checked: "checked: 0371 (a cause put to the owner from a stale probe) and the 'roofs with no snow' question are the same rule, 'Verify before claiming', broken in other places; this one is a mechanism written into the bible and code, caught by my own re-read, not the owner"
area: "verification"
date: 2026-12-04
session_context: "Third audit of #365 (Underbough), fix S1: kept_from_low_tops in crates/movement/src/step.rs. The Movement note and the function's doc comment first said a body refused a low top is 'nudged clear'; the code keeps it where it was. Removed both before commit."
parked_until:
resolved:
resolution:
reference: "crates/movement/src/step.rs kept_from_low_tops; bible/02-Systems/Movement.md head-room rules"
commands_verified: "run: cargo test -p movement --test overhead (11 pass) after the wording was corrected"
---

**Issue:** Describing a fix in a note or a doc comment, I wrote what I expected the code to do rather than what it does.
The words read like a mechanism (a nudge) the code never has. No check catches prose that claims a behaviour.

**Suggested improvement:** Write a note's or a comment's sentence about behaviour only from the test or play that
shows it, naming that test beside it where the note allows; re-read each behaviour sentence against the diff before
commit. Second violation of 'Verify before claiming' in prose: a barrier would be a reviewer pass over the diff's
behaviour sentences, each paired with the test that shows it.
