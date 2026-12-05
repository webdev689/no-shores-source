---
id: 364
title: "A fix worker told 'the code decides' filled a gap neither code nor decision settled with a choice of its own"
status: actioned
type: correction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/brief-common-template.md"]
siblings_checked: "checked: the template says to verify claims, not what to do where the code and the decisions are both silent"
area: "workers"
date: 2026-11-28
session_context: "Bible review (#278): asked to fix a stale 'until the owner has a domain on Cloudflare', a worker wrote that the bucket's domain is under noshores.online; the owner chose daggerfalljs.dev for the renders and no domain for the bucket. Caught by the controller and a read-only reviewer; reworded to leave it to the owner."
parked_until:
resolved: 2026-12-04
resolution: "#381 (4e368be0): template:55-57 'Where neither the code nor an owner's decision settles a point, leave it as it stands and report it as the owner's question'; audit_checks.py:149-154 DECISION EDIT"
proposed_rule: "Briefs for fixes say: where neither the code nor a decision settles a point, leave the line as it stands and report it as the owner's question."
reference: "PR #278; Claude Makes the Four Points' Open Calls row 'The game's files at an address of their own'"
commands_verified: "run: git diff ded4e5b5 bf5bb707 on that note showed the invented address"
---
