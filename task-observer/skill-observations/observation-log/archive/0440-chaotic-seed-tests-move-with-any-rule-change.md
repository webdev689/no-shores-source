---
id: 440
title: "A foe group's long-run line test passed only on its two seeds; on main seed 11 fails too, and any rule change moves which seeds fail"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "crates/foes/tests/groups.rs the_waiting_hold_a_line_before_their_group_s_side, seeds 1..12 on main and on the branch"
area: "no-shores-source, foe AI tests"
date: 2026-12-01
session_context: "Grace changed the player's stagger rhythm; the line's middle (flank.rs front) follows the group's own mean bearing and random-walks over a minute."
parked_until:
proposed_rule: "A test of an emergent group property samples a dozen seeds before it is pinned, and says over how long the property holds."
reference: "branch ccr-8cdedb43-qy8156"
commands_verified: "cargo test -p foes --test groups (scratch probe over seeds 1..12, main and branch)"
resolved: 2026-12-04
resolution: "#387 (e1403bbe): crates/xtask/src/checks/seeds.rs refuses a Rust or script test's seed loop over fewer than 10 seeds unless a '// seeds: <why>' comment says why; short loops widened. crowds.rs:202 and townLife's walkers stay on their passing seeds with a shortcut: (the owner's to mend, in the hand-off)."
---

The whole entry is in its header: the title, session_context and proposed_rule (header closed by the 12-04 review).
