---
id: 479
title: "The navmesh joined floors up to 0.74 m apart as a walk; a body steps 0.5 m"
status: actioned
type: technique
skill: []
proposes_skill: []
target_file: ["crates/navmesh/src/compact.rs"]
siblings_checked: "checked: links.rs and movement compare true heights (`top <= z + step`); only compact.rs's join compared voxels"
area: "navmesh"
date: 2026-12-03
session_context: "Moving the Breach's gate to Underbough failed the waking sweep: a foe pressed into a stair's 0.509 m side forever, holding the board's going beat so the rest held the ring. Baked block tops round up to whole cm; voxels round up to 0.25 m, so 0.509 m read as two voxels, a step. Found by tracing the board and the foe's next point in scratch tests, then a grid of ground heights in both zones."
parked_until:
resolved: 2026-12-03
resolution: "actioned: spans keep their true top height and a walk join needs it within the agent's climb; navmesh test a_walk_never_goes_up_a_side_a_hair_over_a_step_however_its_voxels_fall"
proposed_rule: "When a sweep passes at one site and fails at another, compare the two at the same module-relative case before touching placement."
reference: "crates/navmesh/tests/paths.rs"
commands_verified: "cargo test -p navmesh; NO_SHORES_FULL_SWEEP=1 cargo test -p room --lib every_foe_of_the_breachs_waking"
---
