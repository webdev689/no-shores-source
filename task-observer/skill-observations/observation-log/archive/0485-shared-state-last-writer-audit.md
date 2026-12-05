---
id: 485
title: "A fix that moved one writer of shared per-frame state (the page's audio listener) missed that another writer sets it later in the same frame and wins"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked — no skill covers auditing per-frame shared state; target is the repo's own working notes. Generalises to any singleton set by several systems each frame (camera, listener, cursor, global uniforms)."
area: "fixes to state that several systems write each frame"
date: "2026-12-03"
session_context: "Branch ccr-63266875-wd5rpn, PR #370. The first pass placed a boarded deck's blows and ear through the ship (worldSounds.ts, WorldFrame.laid) and tested worldSounds alone. The audit found the ambience's frame runs after it every frame and stood the listener again at 3 m over the walker's feet, facing the sea camera, with the walker as the frame's origin, so the worldSounds fix was overwritten in the game. Fixed in commit 5c2da663 (Boarding.heard; ambience atSea voyage.head) with a test on the ambience side."
commands_verified: "traced: client/src/combat/worldSounds.ts:251 listen(...) then client/src/game/audio/ambience/ambience.ts frame() listen(ear, heard.ear, heard.yaw, heard.origin), called after the foot frame from seaFrames.ts; ambience.test.ts new test fails with the ambience change stashed (17/18)."
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Testing.md: a fix to state several systems set each frame is made at the last writer, or every writer agrees (grep every writer, order them by the frame loop)."
---

When a change sets shared state that more than one system writes in a frame (here `listen` on the one page
listener: the world's sounds, then the ambience), the fix has to be made at the LAST writer, or every writer has to
agree. A unit test of one writer passes while the game hears the other. Check before claiming such a fix: grep every
call that sets the state and order them by the frame loop; test the last writer, or test that all writers agree.
