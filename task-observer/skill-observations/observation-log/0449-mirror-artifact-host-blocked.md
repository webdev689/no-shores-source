---
id: 449
title: "The public forge mirror's run artifacts came from yet another productionresultssa<N> host (sa19), refused until allowed"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "bible/02-Systems/Sprite Forge.md"]
siblings_checked: "checked: 0437 (the same friction for freesound runs, sa5/sa4/sa2); Sprite Forge.md's mirror paragraph says a cloud session lays a mirror run in but names no artifact host; lattice.yml tars onto a release (release-assets.githubusercontent.com, allowed) while redraw.yml uploads artifacts only"
area: "environment"
date: 2026-12-01
session_context: "Hair and cloak redraw for #325: the forge-stage worker's round one stopped BLOCKED on the 24 redraw-<name> artifacts (productionresultssa19.blob.core.windows.net); one update_environment approval later they downloaded and the lay-in went on."
parked_until:
resolved:
resolution:
proposed_rule: "Either redraw.yml tars each job onto a mirror release as lattice.yml does (no artifact host needed), or Toolkit.md says a mirror run's lay-in first needs its artifact host allowed; recurrence of 0437, so one decision covers both."
reference: "PR #325, mirror run 46575201997"
commands_verified: "gh api repos/webdev689/no-shores-forge/actions/artifacts/<id>/zip: 403 agent proxy for productionresultssa19; after the host was allowed, all 24 downloaded (714 MiB)"
---

Partly done by #385 (f69164ca) (2026-12-04 review): Sprite Forge.md:299-301: a mirror run's outputs reach a session only as release assets. Left: the mirror's redraw.yml (C18), which needs webdev689/no-shores-forge attached.
