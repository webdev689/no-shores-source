---
id: 559
title: "A cargo-free page worker's brief twice listed too few built outputs to copy (the target wasm, then the movement, land and world wasm and the native layouts), and such a worker has no comment-width check"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: 0445 (scratch-merge ENOENT on the same wasm path) is the same file missed in a merge worktree; extend there if it recurs; instance-specific to page-only workers otherwise"
area: "no-shores-source, worker briefs"
date: 2026-12-04
session_context: "#368: brief-chamber-cc0.md told the worker to run no cargo and copy room.wasm, generated/ and target/protocol from the merge worktree; dungeonChambers.test.ts reads the wasm from target/, so the worker copied it too. Again 2026-12-04 (audit worker A): the brief listed room.wasm, the target wasm, target/protocol and generated/, but the movement rules tests need the movement, land and world wasm, dungeonRules.test.ts needs the native layouts only `cargo test -p room-wasm` writes, and with `cargo xtask repo` off-limits the worker wrote its own comment-width check. Again 2026-12-04 (#368 picture worker): the brief named only room.wasm; without land.wasm the page's sky failed to start and the run ended."
parked_until:
proposed_rule: "Second instance, so a barrier, not a longer list: a kit script (tools/claude-toolkit/page-worker-setup.sh <built worktree>) that copies every built output the page's tests read (every client/public/*.wasm, the target wasm, target/protocol/, generated/ and the native layouts) and fails if a page test still names a missing file; xtask's comment rule offered as a node script for workers that may not run cargo. Until then, Toolkit.md's worker section lists the built outputs a cargo-free page worker copies: client/public/room.wasm, target/wasm32-unknown-unknown/release/room_wasm.wasm, target/protocol/ and generated/."
reference: "branch ccr-4ee1b4d3-7gqppx, commit 863bfa71"
commands_verified: "grep -rn room_wasm.wasm client/src/game/*.test.ts"
resolved: 2026-12-04
resolution: "#381 (4e368be0), #382 (5a456230): kit/workers/page-worker-setup.sh:15-28 links node_modules, generated/ and client/public (every *.wasm), copies target/protocol, target/room-wasm and the release *.wasm, and fails naming a missing target/ file; the width check reaches such a worker at commit through kit/git-hooks/pre-commit:37-42 (`cargo xtask repo`)"
---

Same file as 0445's ENOENT, met from the other side: a worker that may not build needs the full list of what a build
leaves behind.

**Second instance (2026-12-04, audit worker A):** with the target wasm now in the list, the worker still had to copy
the movement, land and world wasm itself for the movement rules tests; one test (`dungeonRules.test.ts`, every Elite
Dungeon's encounters) could not pass without `cargo test -p room-wasm`'s native layouts; and it wrote its own check
of comment width and length, since `cargo xtask repo` was barred.

**Third instance (2026-12-04, #368 picture worker):** a headless picture brief named only `room.wasm` to copy; the
page also needs `land.wasm`, `movement.wasm` and `world.wasm`, and without `land.wasm` the sky could not start and the
whole run ended. A third instance: the barrier is a kit list of what a page-only worker copies, kept by one script.
