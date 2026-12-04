---
id: 483
title: "A switch-off check (old code, schema regenerated) left target/protocol/*.bin from the old side; the full JS suite then failed on a stale protocol number"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["content/fingerprints.txt", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the other pinned-value checks (fingerprints.txt's land.*, fight.*, sea.*) move the same way and are verified by the same switch-off; the stale-file effect applies to any test that reads files a Rust test writes under target/ (protocol/*.bin, room-numbers.json, the native layouts)."
area: "verifying a pinned value"
date: "2026-12-03"
session_context: "PR #370: to move sea.clash, the Rust change was switched off (git checkout HEAD of the crates, npm run schema), the room-wasm test run, the change put back and npm run schema again. target/protocol/joined.bin had been written at 14:11 by a protocol test run; the later npm test failed messages.test.ts 'a welcome and a snapshot the server wrote read back to the bit' (protocol 955790415 vs 3469454464) until cargo test -p protocol rewrote it."
commands_verified: "run: cargo test -p protocol (92 passed) rewrote target/protocol/joined.bin at 15:03; node --test client/src/network/messages.test.ts then 15 passed."
---

fingerprints.txt asks that "a value moves only once switching the change off restores the old one". Doing that
honestly means regenerating the schema on each side, and the Rust tests that write files for the page's tests
(`target/protocol/*.bin`) are then out of step with the page's generated code. The full JS suite reported one failure
that was the check's own residue, and it cost a diagnosis round.

Proposal: a toolkit script for the switch-off (stash the change, regenerate, run the named test, restore, regenerate,
then rerun every Rust test that writes under `target/` for the page: `cargo test -p protocol`, `-p room`,
`-p room-wasm`), so the restore leaves no stale artefact.

Routed at the 2026-12-04 review: `skill:` read ["task-observer"], which does not perform this fix; the fix goes to `target_file:`.

Partly done by #381 (4e368be0), #382 (5a456230) (2026-12-04 review): after a switch-off restore (kit/mutate.sh:13,40 touches the file) builtFile refuses the old side's target/protocol files as stale (server/builtForTests.ts:47-48); left: no switch-off script regenerates the schema and reruns the writers on both sides (mutate.sh runs one test)
