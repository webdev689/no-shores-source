---
id: 555
title: "The page's layers rule (rules may not import islands) is caught only by cargo xtask repo, not by eslint, so a worker's lint passed and the repo check failed later"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: instance-specific to the repo's own check; no skill performs it"
area: "workers"
date: 2026-12-03
session_context: "life-skills build session 2026-12-03 (Explore nodes worker)"
parked_until:
resolved: 2026-12-04
resolution: "Code Map.md:232 states the layers; cargo xtask repo runs before each commit and push (12-04 review)"
proposed_rule: "Briefs that touch client/src/rules say: run cargo xtask repo, not only eslint, before reporting; or the layers rule moves into an eslint import rule (owner's agreement needed for a new check)."
reference: "Explore nodes worker report, OBSERVATIONS, 2026-12-03"
commands_verified: "worker's own report"
---

## Issue

A `client/src/rules` test that imported from `islands/` passed eslint and prettier, then failed `cargo xtask repo`'s
layers rule. The worker found it only at the end. The brief named `cargo xtask repo`, so it was caught before the
report, but late.

## Improvement

Either the brief template says plainly that the layers rule lives only in `cargo xtask repo`, or the rule is mirrored
as an eslint import restriction so the editor and lint catch it. A new check needs the owner's agreement.
