---
id: 539
title: "Headless Chromium grants every pointer lock, so a lock refusal is only tested by stubbing Chrome's rule"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Browser QA.md", "tools/claude-toolkit/webgpu-shot.cjs"]
siblings_checked: "checked: Browser QA.md names no pointer-lock step; webgpu-shot.cjs runs eval in the worker only, with no page-side eval step"
area: "pictures"
date: 2026-12-02
session_context: "Mouse pointer after a screen: a probe showed headless Chromium granting requestPointerLock with no gesture, after the page let go, and never letting go on Escape; the refused path was tested by a plan init that rejects a request without navigator.userActivation.isActive unless the page let the lock go, and by page-side console.error lines (the driver prints console errors) since eval runs in the game's worker."
parked_until:
resolved:
resolution:
proposed_rule: "Browser QA.md says headless Chromium grants every lock and ignores Escape; the driver gains a lock stub flag (Chrome's rule: a press within 5 s, or the page let it go) and a page-side eval step, so no plan re-makes them."
reference: "this session's plan4.json in its scratchpad; commit a8402d13f"
commands_verified: "probe2.cjs: 'fresh, no gesture: granted', 'page let go, 6.5 s, no gesture: granted'; plan4 with the stub: 'LOCK asked: refused' after a menu shut with Escape 6 s after a press"
---

Partly done by #383 (01f26c43) (2026-12-04 review): done: "pointerLock" stub of Chrome's gesture rule (webgpu-shot.cjs:109-130,323), pageEval step (:459), Browser QA.md:86-88; left: the stub refuses a re-lock the page itself let go (Chrome grants it), and nothing says headless ignores Escape.
