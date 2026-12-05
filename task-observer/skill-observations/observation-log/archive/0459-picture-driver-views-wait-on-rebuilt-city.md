---
id: 459
title: "A picture plan's views wait 10 minutes each on `whole`: a re-arrival rebuilds the layouts' city at 2 ms a ~8 s headless frame, and the veil's 'city not ready' warning never reaches the driver's log"
status: actioned
type: tool-clash
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/webgpu-shot.cjs", "bible/03-Code/Browser QA.md"]
siblings_checked: "checked: Browser QA's 'Many views in one load' says a views step waits for whole; it does not say a re-arrival (`__qaView`) rebuilds the layouts' city, nor that the driver prints console errors only, not warnings"
area: "browser-qa"
date: 2026-12-02
session_context: "2026-12-02 patrol zone drawing faults: a 12-view plan of the Saltgrass Downs sat 10 minutes on view 0 and its pictures lacked the hamlet; the cause (the layouts' city waiting for all 773 module meshes, the veil lifting at 20 s with 'city not ready') showed only once an init hook captured console.warn in the worker. Pictures of a built city came from one page load per place, or from __qaEye in one load with the worker's performance.now slowed 20x so the city builds behind the veil."
parked_until:
reference: "PR #353; target/qa/plans/look_after.json (slowed clock init), debug3.json (warn capture)"
commands_verified: "node tools/claude-toolkit/webgpu-shot.cjs target/qa/plans/debug3.json: eval of the captured warnings printed 'The veil lifted after 20 s, city not ready.'; plan1.log: 'view 0: still not drawn whole after 10 minutes'"
resolved: 2026-12-04
resolution: "#383 (01f26c43): webgpu-shot.cjs:270-276 prints console warnings of the page and the game's worker (the veil's \"not ready\"); Browser QA.md:69-72 says so; :114-119 views and a whole step after __qaEye wait with the page's clock 60x slower."
---

**Issue:** The driver prints a page's console errors but not its warnings, so the game's own word on why a place is
not whole ("The veil lifted after 20 s, city not ready.") is never seen; and a views step re-arrives in the node for
each view, which rebuilds the layouts' city a few milliseconds a frame, so headless each view waits out the 10-minute
cap and pictures a place without its buildings.

**Suggested improvement:** For the owner's agreement: the driver prints `console.warn` lines too (from the worker as
well as the page), and Browser QA says to picture a layout's place with `__qaEye` in one load, or names the slowed
clock as a staging step.

**Principle:** When a run waits on a state, print the game's own account of why the state has not come.
