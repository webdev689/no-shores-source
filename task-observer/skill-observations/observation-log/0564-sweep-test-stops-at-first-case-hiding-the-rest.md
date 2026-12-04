---
id: 564
title: "The nightly's report named one failing patrol area (highwater-fells) while six of nine were over the cap: the sweep test's assert stops at the first case"
status: open
type: methodology
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: no open entry names a sweep test hiding later cases"
area: "no-shores-source, world-sweep tests"
date: 2026-12-04
session_context: "Fixing the nightly's patrol_breakables failure (#377): the brief and #376 named highwater-fells alone; a scratch test listing every patrol found six over 40 bytes (26 to 60), which changed the question put to the owner."
parked_until:
resolved:
resolution:
proposed_rule: "When a full-sweep test fails on one case, list every case's measure (a scratch test, not committed) before sizing the fix or asking the owner, since the first failing assert hides the rest."
reference: "PR #377"
commands_verified: "cargo test -q -p room --test zz_scratch_breakables -- --nocapture (scratch, removed)"
---
