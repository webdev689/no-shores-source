---
id: 387
status: actioned
type: correction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Browser QA.md"]
siblings_checked: "checked: Browser QA.md says the driver fetches R2 for the page but not that a session on the Default environment cannot reach R2 at all"
area: "browser-qa"
date: 2026-11-29
session_context: "Third-person cloak bug: told the owner the game could not be run here; the owner corrected 'You can run the game here'. The real limit was only the Default environment's network refusing R2; after switching to no-shores-source the Test Ground ran headless with the published strips."
parked_until:
reference: "PR #280"
commands_verified: "curl R2 → 403 on Default; 200 after switch_environment; node tools/claude-toolkit/webgpu-shot.cjs on the Test Ground drew the cloaked figure sprinting"
resolved: 2026-12-04
resolution: "#379 (9e92e666), #383 (01f26c43): Browser QA.md:51-54: the game runs once R2's bucket answers; move the network to an env that allows it (names the need, not no-shores-source, per 0349); shot-guards.cjs:91-94 says so at run time; CLAUDE.md:26 a cause is reproduced first."
---
Before telling the owner the game cannot be run, check Browser QA.md and the environment: the game runs headless here
once the session's network reaches R2. Proposed: Browser QA.md names the no-shores-source environment as the one that
reaches R2, and that the Default refuses it.
