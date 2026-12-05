---
id: 612
title: "`npm run fixtures` does not write `target/fishing/` (act_script.json, act_fields.json), so after it the page suite's two fishing tests fail until `cargo test -p room-wasm` runs"
status: resolved
type: tool-misfire
skill: []
proposes_skill: []
target_file: ["package.json"]
siblings_checked: "checked: package.json's fixtures runs only room-wasm's every_elite_dungeon test; the fishing files come from fishing_door_tests.rs's the_act_script_and_fields_the_door_writes_them_for_the_browser"
area: "checks"
date: 2026-12-05
session_context: "#369 controller; reported by cloud workers fix-audit4, fix-audit3 and final-sweep-c in their OBSERVATIONS. (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved: 2026-12-05
resolution: "package.json's fixtures runs the fishing writer test by name too (5ebca5229 on #369); a run from an empty target/fishing writes both files"
reference: "client/src/game/fishing/fishAct.test.ts:14, client/src/rules/fishingRules.test.ts:17"
commands_verified: "grep of package.json and fishing_door_tests.rs"
---
Three workers lost a run to it. Fix: the fixtures script also runs that room-wasm test by name.
