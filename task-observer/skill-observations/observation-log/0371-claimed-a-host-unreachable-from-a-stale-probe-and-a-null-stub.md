---
id: 371
title: "Told the owner R2 was unreachable from the session-start check, while the picture's own scratch module passed no parchment at all"
status: open
type: open-source
skill: []
proposes_skill: []
target_file: ["CLAUDE.md", "bible/03-Code/Browser QA.md"]
siblings_checked: "checked: CLAUDE.md 'Verify before claiming' covers it in words; no observation names a scratch stub hiding a fetch"
area: "verification"
date: 2026-11-29
session_context: "Saltgrass design pass: the landing map's headless picture showed the paper's tone; I said the environment could not reach R2, from install-all's FAIL line at session start. The scratch shot module passed parchment: null, so no fetch was tried. The owner corrected it ('R2 is reachable'). A fresh fetch then got the proxy's 403 because the session ran on the Default environment; switching to no-shores-source (allowing R2) fixed it, and the picture showed the parchment."
parked_until:
resolved:
resolution:
reference: "target/shots/zoneShot.ts (scratch); env no-shores-source"
commands_verified: "run: curl to the R2 mesh got 'CONNECT tunnel failed, response 403' on Default, then 200 after switch_environment"
---

**Issue:** A cause was put to the owner from an earlier, different probe (the kit's check at session start), while the
thing pictured never made the request (a stub held its input null). The claim was wrong twice: the stub, and the
environment the session ran on, which the hand-off already named.

**Suggested improvement:** Before saying a resource cannot be had, run the exact fetch the feature makes, now, and
read the proxy's answer; a scratch harness passes real inputs or says in its own output what it stubbed. At session
start, when check-tools fails a host the hand-off says an environment allows, switch environments then.

**Principle:** A failure reported to a person is reproduced on the path in question at the moment of reporting; an
earlier probe of a neighbouring path, or a harness that stubbed the input, is not evidence.
