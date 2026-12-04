---
id: 450
title: "layin.py lays in only the Lattice's layers, so a mirror redraw of hair or cloaks is laid in with scratch scripts"
status: actioned
type: gap
skill: []
proposes_skill: []
target_file: ["tools/lattice/layin.py", "bible/02-Systems/Sprite Forge.md"]
siblings_checked: "checked: Lattice.md 'The full render' (layin.py, Lattice only); Sprite Forge.md's mirror paragraph (names the stage, not the lay-in); the figures workflow's publish job lays its own artifacts in but does not commit keys or fitted lists, while main's mirror lay-ins (13d85dba, e90fca86) did"
area: "forge"
date: 2026-12-01
session_context: "Hair and cloak redraw for #325: the forge-stage worker wrote layin_redraw.py, refile.py and prune.py outside the repo, cutting by set instead of 'lattice'; three rounds, one of them redone because main moved."
parked_until:
proposed_rule: "layin.py takes the layers to keep (a filter in place of the hard-coded 'lattice') so any mirror redraw is laid in by the repo's own tool, and Sprite Forge.md says whether a lay-in commits the keys and fitted lists."
reference: "PR #325; ~/wt/reports/forge-stage.round2.md"
commands_verified: "python3 -I tools/forge_publish.py figures <24 job folders>: 7924 figure strips laid in; keys and fitted merged by the worker's scripts, checked against main's by a reviewer"
resolved: 2026-12-04
resolution: "#385 (f69164ca): tools/lattice/layin.py lays any redraw by --jobs and --keep patterns (job folders, layer names), the Lattice's run by default; keys kept by layer name (Sprite Forge.md:301-303)."
---
