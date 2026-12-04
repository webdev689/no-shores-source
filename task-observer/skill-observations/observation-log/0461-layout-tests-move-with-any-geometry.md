---
id: 461
title: "Each small change to where a village's paths end moved a different layout test (a ledge run, a shrine's ring, mission-1's landing, node.run's pin)"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-World/Layouts.md"]
siblings_checked: "checked: audit finding B5 (seed sensitivity) names it for runs; no observation names the cost to a worker's rounds"
area: "layout"
date: 2026-12-02
session_context: "#335 S5: three hub variants each failed a different test; the Gorse Ledge in a test-only zone lost its one fitting try to a dead-mass valley that moved with the paths"
parked_until:
resolved:
resolution:
proposed_rule: "A brief that changes a layout's paths budgets a round for the room set's knock-on failures, and asks that each be mended by a general cause, never a seed."
reference: "PR #335, ~/wt/reports/s5-layouts.md concern 1"
commands_verified: "detail_planned every_run_the_downs_and_the_cut_zones_briefs_ask_for_is_found failing at d3c0ae05; passing at 8b3a200c"
---

Partly done by #387 (e1403bbe) (2026-12-04 review): The seeds check (crates/xtask/src/checks/seeds.rs) holds tests to 10 seeds or a stated reason. Left: the brief rule, a layout change budgets a round for the room set's knock-on failures, each mended by a general cause.
