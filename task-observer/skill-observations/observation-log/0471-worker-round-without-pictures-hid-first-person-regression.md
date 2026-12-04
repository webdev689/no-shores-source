---
id: 471
title: "A worker round barred from GPU pictures moved the first-person aimed hand by a test with a made-up picture size; the real pictures showed the hand wholly out of view"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "tools/claude-toolkit/workers/brief-common-template.md"]
siblings_checked: "family: drawn changes measured by tests instead of pictures. The common brief says a drawn change is done with a picture or a measured pixel check; the round's brief allowed the measured check alone, and the test's picture was a stand-in (135x200) rather than the forge's real first-person picture."
area: "no-shores-source, workers changing what first person draws"
date: 2026-12-02
session_context: "PR #348's AAA pass: the feel worker, told 'no GPU pictures this round, the controller retakes them', placed the aimed hand aloft with its top 34 design px under the crosshair and 32 px past the right edge, tested against a fake 135x200 picture. The controller's retake showed only arc tips in the corner: the forge's real hand sits low in its picture, so pinning the picture's top pushed the hand off the view. Found only because the pictures were retaken before the hand-off; fixed by a partial drop (28 px) checked with real pictures."
parked_until:
resolved:
resolution:
reference: "PR #348, 075d18f7 (the regression), 79916992 (the fix)"
commands_verified: "webgpu-shot plans (pictures-after, pictures-v3): run, tempest_first_gathered showed no hand, then the hand in view; node --test animaHands.test.ts: run"
---

**Issue:** A placement on the first-person screen was proved by a test whose picture was a made-up rectangle, in a round
where workers could take no picture. The real picture's content does not fill its box, so the measured rule ("its top
34 px under the crosshair") pushed the hand out of view while the test passed.

**Suggested improvement:** A worker that moves anything drawn in first person (a hand, a weapon, a lash) either takes one
picture of it with the real assets, or measures the change against the real picture's opaque bounds; a controller who
bars pictures for a round retakes the first-person ones before merging that worker.

**Principle:** A layout rule proven on a stand-in shape proves the stand-in; check it once on the real asset before it
ships.

Partly done by #381 (4e368be0) (2026-12-04 review): audit_checks.py:91-112 DRAWN, NO PICTURE marks a drawn change with no newer picture; left: "drawn" means a file with GPU/WGSL/canvas words (DRAWS, :7), so a placement-only first-person file may pass (unchecked), and no line has the controller retake first-person pictures before merging
