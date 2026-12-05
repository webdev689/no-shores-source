---
id: 363
title: "Sessions file an owner's decision under \"Claude's calls\" in the decisions index; no check reads the index's sections"
status: declined
type: slow-rule
skill: []
proposes_skill: []
target_file: ["crates/xtask/src/checks/vault.rs", "bible/04-Procedures/Recording a Decision.md"]
siblings_checked: "checked: the vault check proves links resolve, not which section of Decisions.md an entry sits in"
area: "bible"
date: 2026-11-28
session_context: "Bible review (#278): two `type: decision` notes from #265/#266 sat under Claude's calls; merging main brought a third (#267's sea fight camera). A 20-line script comparing each entry's section with its note's type and status found all three."
parked_until:
resolved: 2026-12-04
resolution: "obsolete: Decisions.base lists decisions by type (12-04 review)"
proposed_rule: "A vault check: each Decisions.md entry sits under the section its note's type and status name (a new check: the owner's agreement first)."
reference: "PR #278; bible/05-Decisions/Decisions.md"
commands_verified: "run: the section script on ded4e5b5 printed 2 mismatches, on the merge with main 1 more, after the fix 0"
---
