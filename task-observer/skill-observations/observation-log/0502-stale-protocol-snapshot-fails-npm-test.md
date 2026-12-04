---
id: 502
title: "`npm test` reads target/protocol/snapshot.bin: rebuild it with `cargo test -p protocol` before a full run, or the cue and messages tests fail (twice)"
status: actioned
type: pattern
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: client/src/combat/cues.test.ts:134 reads ../../../target/protocol/snapshot.bin and failed with 'a snapshot' in a full run on a branch with main merged; after `cargo test -q -p protocol` the same test passed 8/8, and a second full `npm test` passed 7,432 of 7,432"
area: "Client tests"
date: 2026-12-03
session_context: "Underbough's houses: the full npm test failed 3 tests; one was the stale snapshot (not a code fault), two were real (a join test's room name, the rooms importing drawing code through a type)."
parked_until:
resolved_by:
proposed_rule: "Before a full `npm test` on a branch that merged main, run `cargo test -q -p protocol` so the wire snapshot the cue test reads is current."
reference: "CLAUDE.md Musts: Verify before claiming"
commands_verified: "cargo test -q -p protocol; node --test client/src/combat/cues.test.ts"
resolved: 2026-12-04
resolution: "#382 (5a456230): client/src/combat/cues.test.ts and client/src/network/messages.test.ts read snapshot.bin through builtFile, which refuses a stale one with \"stale: run npm run -s fixtures\" (server/builtForTests.ts:47-48)"
---

A failure from a stale build product reads like a code fault; rebuild the snapshot before judging the cue test.

**Second instance (2026-12-04, #365's third audit):** a full `npm test` on 15f6653c1 failed
`client/src/network/messages.test.ts` ("a welcome and a snapshot the server wrote read back to the bit": protocol
841790788 read, 3521351823 expected); `target/protocol/snapshot.bin` dated 01:04, before main's last merge. After
`cargo test -q -p protocol` it passed 23/23. The rule failed twice while written here: the barrier is the test itself
naming the stale snapshot (compare the file's protocol to the current one and say "rebuild with cargo test -p
protocol"), or `npm test` building it first, not a clearer sentence.
