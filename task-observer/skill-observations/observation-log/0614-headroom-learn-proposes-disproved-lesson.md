---
id: 614
title: "`headroom learn` proposes \"`cargo test` accepts only one TESTNAME filter\", which tonight's run disproves: `cargo test -p room-wasm --lib -- a b` ran both tests"
status: open
type: tool-misfire
skill: []
proposes_skill: []
target_file: ["CLAUDE.md"]
siblings_checked: "checked: the other suggestions of that run match CLAUDE.md and the kit's guards"
area: "kit"
date: 2026-12-05
session_context: "#369 controller, end-of-session step 4. (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved:
resolution:
reference: "headroom learn --project . (dry run), 2026-12-05 09:33Z; package.json fixtures (5ebca5229)"
commands_verified: "cargo test -q --locked -p room-wasm --lib -- every_elite_dungeon_answers_its_encounters_and_writes_them_for_the_browser the_act_script_and_fields_the_door_writes_them_for_the_browser: 2 passed, 131 filtered out"
---
The set was not applied, since `--apply` writes every suggestion. CLAUDE.md's check-before-keeping step caught it;
a per-suggestion apply would let the true ones through.
