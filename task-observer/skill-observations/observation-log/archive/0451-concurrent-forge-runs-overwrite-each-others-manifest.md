---
id: 451
title: "Three forge publishing runs started together each built the shared manifest from main's, so the last committed would drop the others' art; a main merge mid-way forced the chain again"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/02-Systems/Sprite Forge.md", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Sprite Forge.md says publish-from starts from main's manifest, and a fresh figures or forge run from the branch's; nothing says runs started together each lay over main alone, nor in what order to chain lattice, figures and forge"
area: "forge"
date: 2026-12-01
session_context: "PR #333: the worm (lattice), Errata's figures and Errata's picture (forge) were run at once; each manifest changed the index and looks; the chain lattice -> forge -> figures was rerun, and after main merged new art, lattice publish-from -> figures redraw -> forge again (about 1.5 h of runs)."
parked_until:
proposed_rule: "Start one publishing run at a time on a branch: the lattice first (its publish-from always starts from main's manifest), commit its manifest, then a fresh figures draw, then the forge (both start from the branch's); merge main before starting the chain, not during it."
reference: "PR #333"
commands_verified: "each run's looks table and index fetched and compared: no layer of main's lost a move in the final manifest"
resolved: 2026-12-04
resolution: "#385 (f69164ca): The pull pin refuses a publish over a manifest another run moved (Sprite Forge.md:243-248); one publishing run at a time on a branch, and the chain's order (Sprite Forge.md:305-308); the forge's runs share one concurrency group (:322-324)."
---
