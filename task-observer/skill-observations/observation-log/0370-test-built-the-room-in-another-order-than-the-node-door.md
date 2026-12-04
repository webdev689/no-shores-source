---
id: 370
title: "A real-node test stood a patrol's room in an order the node's file never does, so a placement rule on ways had nothing to read"
status: actioned
type: open-source
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Testing.md"]
siblings_checked: "checked: no observation in the log names a test fixture built in a different order than production; instance of a general fixture-drift shape"
area: "tests"
date: 2026-11-29
session_context: "Saltgrass design pass (dungeon entrances off roads): crates/room/tests/landings_safe.rs stood the room and called start_patrol without set_paths, set_landings or set_beacons, which room-wasm's open_node sets first; the box test passed while three entrances stood 2.6 to 4.3 m from a way's middle. The test now builds the room in open_node's order (patrol_room)."
parked_until:
reference: "crates/room/tests/landings_safe.rs patrol_room; crates/room-wasm/src/node_door.rs open_node"
commands_verified: "run: cargo test -p room --test landings_safe on the old entrances.rs failed with 'entrance 0 70.67 m off' once the test set the ways"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Testing.md: a fixture standing up what a production opener builds calls the opener, or follows its calls in its order and names it."
---

**Issue:** A test reproducing production state by hand (a room from a baked node) skipped setters the production
opener calls before the step under test, so a rule that reads that state (ways, landing zones, beacons) saw none and
the test checked less than it seemed to.

**Suggested improvement:** Testing.md: a test that rebuilds an object the way a production opener does follows the
opener's calls in its order, or calls the opener itself; name the opener in the test's helper.

**Principle:** A hand-built fixture drifts from the production constructor silently; anchor it to the constructor
(call it, or mirror its order and name it) so a new input the code starts reading reaches the test too.

Partly done by #381 (4e368be0) (2026-12-04 review): NEVER FAILS (audit_checks.py:184-247) runs a worker's new test on the base's code; left: no Testing.md line on building a fixture through the production opener or in its order
