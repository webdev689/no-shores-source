---
id: 358
title: "The picture driver says only 'Target page, context or browser has been closed' when the session's network refuses R2"
status: actioned
type: tool-clash
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/webgpu-shot.cjs", "bible/03-Code/Browser QA.md"]
siblings_checked: "checked: check-tools' R2 FAIL line names the cause at install; Browser QA says nothing of R2 for pictures"
area: "headless pictures"
date: 2026-11-28
session_context: "Boss rings (#272): on the Default environment every plan, Overlook's too, ended 3 s in with the game's worker closed after R2 answered 403; a noGpu rehearsal failed the same. After switch_environment to no-shores-source (R2 allowed) the same plans ran."
parked_until:
reference: "PR #272; webgpu-shot.cjs shown() at worker.evaluate"
commands_verified: "run: curl R2 mesh -> 403 on Default, 200 on no-shores-source; webgpu-shot.cjs target/shots/overlook-rehearse.json fails in 3 s on Default"
resolved: 2026-12-04
resolution: "#383 (01f26c43): shot-guards.cjs:91-119 watchR2 stops the run once with \"this session's network refuses R2\" on a 403 or refused tunnel; webgpu-shot.cjs:277 uses it; Browser QA.md:51-54 says so and the fix; test webgpu-shot.test.cjs:82-93."
---
The driver could name the cause: when the game's worker closes after R2 answered 403, say that the session's network
refuses R2 and to start the session in (or switch to) the no-shores-source environment.
