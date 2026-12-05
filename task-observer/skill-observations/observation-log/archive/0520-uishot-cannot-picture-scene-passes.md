---
id: 520
title: "uiShot draws the display over a stand-in world, so an effect in the scene's own pass (the drain's edge grey, the death's drain) gets no picture"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "bible/03-Code/Browser QA.md"]
siblings_checked: "tools/uiShot.mjs; webgpu-shot.cjs needs the player's health low, and no QA hook sets it"
area: "no-shores-source, interface pictures"
date: 2026-12-01
session_context: "Low health's world colour thinning and the death screen's drain are in client/src/game/drain.ts; the grace-death worker could picture only the display's layer."
parked_until:
proposed_rule: "A QA hook sets the own fighter's health in a page played alone (__qaHealth), so webgpu-shot can picture low health and death in a real frame."
reference: "branch ccr-8cdedb43-qy8156"
commands_verified: "node tools/uiShot.mjs (grace-death pictures v2_*)"
resolved: 2026-12-04
resolution: "#383 (01f26c43): __qaHealth sets the own fighter's health when playing alone: qaViews.ts:163-169, localRoom.ts:325-333 via roomServe.ts's 'health' ask; Browser QA.md:142-145 (low health's grey edges, death's drain in a real frame); test localRoom.test.ts:96."
---

The whole entry is in its header: the title, session_context and proposed_rule (header closed by the 12-04 review).
