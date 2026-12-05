---
id: 472
title: "A framing test built on a toy web passed while the real web overflowed: picture first, then shape the test on the picture's numbers"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Browser QA.md"]
siblings_checked: "checked: Browser QA.md asks for pictures of a change, not that a geometry test reuse the picture's extents; instance-specific beyond that"
area: "pictures"
date: 2026-12-02
session_context: "Passages way between zones: a unit test on a 6-zone web kilometres wide passed (places clear of the title), but uiShot's picture of continent-1's real web (zones 480 km apart) still put the leg under the title: frameSide caps its height at SIDE.highestM (600 km), so a narrower lens changed nothing there. Only a probe printed on the picture (the web's extent) let the test be rebuilt to fail without the fix."
parked_until:
proposed_rule: "Browser QA.md: where a unit test checks screen geometry (framing, clearances), take the real picture first and build the test's input from the extent the picture used, then see the test fail without the fix."
reference: "client/src/game/passages/passageWay.test.ts 'a web as wide as a continent’s…'; commit 1e4f6715"
commands_verified: "with BACK_MOST = 1 the continent test fails ('clear of the bars and the name: 607.4'); with 16 it passes"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Browser QA.md: a test of what lands where on the screen takes its input from the real picture's extents and is seen to fail without the fix."
---

The same toy test passed with the draw-back disabled; only the real extent (x 2.31M to 2.81M, y 1.25M to 1.83M) made it
fail. The probe was a temporary text node in wayShot printing the extent on the picture, since uiShot shows no page
console.

Partly done by #381 (4e368be0) (2026-12-04 review): NEVER FAILS (audit_checks.py:184-247) and DRAWN, NO PICTURE cover a worker's stand-in test; left: the Browser QA.md line (build a geometry test's input from the real picture's extent, see it fail without the fix) is not written
