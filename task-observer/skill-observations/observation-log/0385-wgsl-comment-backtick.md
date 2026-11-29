---
id: 385
title: "A backtick inside a WGSL comment ends the TypeScript template string the shader lives in"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["client/src"]
siblings_checked: "checked: naga and tsc both fail, but far from the cause"
area: "shaders"
date: 2026-11-29
session_context: "breach-sky's BreachSky shader"
parked_until:
resolved:
resolution:
proposed_rule: "WGSL in a TS template never holds a backtick, comments included; the shader check could name it."
reference: "breach-sky report 2026-11-29"
commands_verified: "worker's own report"
---
