---
id: 573
title: "The worker brief's first three actions require Serena's overview, which a Python- or shell-only item cannot use; and `git fetch origin main` in a shallow single-branch checkout leaves no origin/main without an explicit refspec"
status: open
type: kit-friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/brief-common-template.md", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: 0531 and the #[test] note are Serena edit faults, not the first-three rule; no open entry names the shallow-checkout refspec"
area: "no-shores-source, kit workers"
date: 2026-12-04
session_context: "Observations review apply phase, kit-forge worker (decision 11): its OBSERVATIONS line."
parked_until:
resolved:
resolution:
---

## Issue

1. The template's FIRST three actions end with "Serena get_symbols_overview on every source file you expect to
   change", but Serena serves Rust and TypeScript only (the template says so a few lines on). The kit-forge item
   was Python and shell only; Serena refused the .py, and the worker logged the rule as not fitting. audit.py
   passed FIRST3 all the same.
2. In a shallow, single-branch checkout (actions/checkout's default), `git fetch origin main` updates FETCH_HEAD
   but makes no origin/main ref. The worker needed
   `git fetch origin +refs/heads/main:refs/remotes/origin/main` (as ci.yml:127 already does).

## Proposed rule

1. The template's step 3 reads "on every Rust or TypeScript file you expect to change (none: say so)".
2. A Toolkit or Testing line: in a workflow's shallow checkout, fetch main with the explicit refspec.
