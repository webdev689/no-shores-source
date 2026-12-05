---
id: 442
title: "Worker briefs named only `cargo test -p room --lib`, so the room's integration tests (held_planned, map_planned, sites_held) first ran at the controller's merge"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/brief-common.md", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: ~/wt/reports/brief-common.md and the widows-walk brief name `--lib` as the room's whole run; the room's tests/ folder holds ~20 integration binaries that `--lib` skips"
area: "workers"
date: 2026-12-01
session_context: "PR #321: Widow's Walk's stair passed every --lib test, then held_planned failed at the controller's full run (84 hanging blocks), and the fix showed map_planned and sites_held also failing, because the stair moved the zone's ways and carve."
parked_until:
resolved: 2026-12-04
resolution: "#381 (4e368be0): audit_checks.py:61-88 names each changed crate's whole tests (a --lib-only run does not count) and `cargo test -p room --tests` for a layout change; the worker is resumed on it (run-worker.sh:146-148); template:116-121"
proposed_rule: "A worker brief names `cargo test -p <crate> --tests` (lib and integration) for every crate the item changes, not `--lib` alone; a layout change also runs the room's planned-layout tests."
reference: "PR #321, worker widows-walk (OBSERVATIONS line of its polish round)"
commands_verified: "cargo test -p room --test held_planned failed on 9aa73caff; worker's `cargo test -p room --tests` passed on d63ac089a after the fix"
---

The worker's own OBSERVATIONS line: "the held_planned, map_planned and sites_held tests sit outside `--lib` and the worker
brief named only `--lib`; a layout piece's footprint changes the whole zone's ways and carve, so a set piece made bigger
after planning breaks far-off places".
