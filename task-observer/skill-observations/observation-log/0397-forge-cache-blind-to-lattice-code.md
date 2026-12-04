---
id: 397
title: "The forge's render cache keeps a Lattice strip whose tools/lattice code changed: its key sees only the forge's inputs"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/lattice/armoury.py", "tools/lattice/arsenal.py", "bible/02-Systems/Lattice.md"]
siblings_checked: "checked: layers.py keys strips by the forge's code digest (keys/version.json) and its inputs; tools/lattice is outside it"
area: "forge"
date: 2026-11-29
session_context: "Lattice armour (#299): after the helm fix, armoury.py --anims idle --layers helm_lattice,face_lattice said '1 layers drawn, 1 kept': the old helm strip was kept, and a picture showed the bare head again."
parked_until:
resolved: 2026-12-04
resolution: "Lattice.md:124-125 and layers.py:1359 --force (12-04 review)"
proposed_rule: "A Lattice render after a change to tools/lattice passes --force, or draws into an empty folder; the Lattice note says so."
reference: "PR #299"
commands_verified: "rendering into a fresh folder drew the fixed helm"
---
