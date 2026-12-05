---
id: 415
title: "A worker needing an angle in the bake found libm refused as its dependency and f64::atan2 refused by clippy; layout::pieces::yaw_toward passes both"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: no other observation names the bake's dependency rule; instance-specific to this repo's checks"
area: "worker briefs: Rust maths in crates that may not take libm"
date: 2026-11-30
session_context: "fb-points worker (PR #306): adding run headings to the bake's node files; reported in its OBSERVATIONS line, with a second note that a scripted temporary revert to see a test fail missed once after rustfmt rewrapped the line."
parked_until:
reference: "~/wt/reports/fb-points.md"
commands_verified: "none run by the controller; the worker's report says cargo xtask repo refused libm in crates/bake"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Code Map.md: clippy refuses the platform's trigonometry everywhere (clippy.toml); an angle in a crate without libm comes from layout::pieces::yaw_toward or turn_along."
---

**Issue:** The worker reached for libm in crates/bake; `cargo xtask repo` refused it as a dependency there, and clippy
refuses `f64::atan2` in the rules' crates. It found `layout::pieces::yaw_toward` passes both, after two rounds.

**Suggested improvement:** One line in Toolkit.md (or the brief template's Rust notes): for trigonometry in a crate
that may not take libm, use the helpers the crate already depends on (`layout::pieces::yaw_toward`, `turn_along`).

**Principle:** Where a repo bans the obvious library call, name the sanctioned helper beside the ban.
