---
id: 565
title: "Browser QA says to serve the page from a worktree of its own, but not that webgpu-shot.cjs must then run from that same worktree: run from the main checkout it refuses ('serves another checkout')"
status: open
type: doc-gap
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Browser QA.md"]
siblings_checked: "checked: no open entry names webgpu-shot's checkout check; instance-specific to the Encounter pictures steps"
area: "no-shores-source, Browser QA"
date: 2026-12-04
session_context: "#368 audit detail pass: Vite served from a scratch worktree (so a worker's edits in the main checkout would not reload it), the driver started from the main checkout, both plans failed at once with 'the server at http://localhost:5173 serves another checkout'; run again as `cd <worktree> && node tools/claude-toolkit/webgpu-shot.cjs <plan>`."
parked_until:
resolved:
resolution:
proposed_rule: "Browser QA's Encounter pictures: 'serve ... from a worktree of its own ... and run the picture driver from that worktree too (it refuses a server of another checkout)'."
reference: "branch ccr-4ee1b4d3-7gqppx"
commands_verified: "cd <worktree> && node tools/claude-toolkit/webgpu-shot.cjs <plan.json>"
---

A one-line doc fix; the driver's own refusal names the cause, so the cost was one failed start.
