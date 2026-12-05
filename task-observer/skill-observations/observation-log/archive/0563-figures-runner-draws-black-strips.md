---
id: 563
title: "The figures workflow publishes a strip a runner drew solid black, and nothing checks for one"
status: actioned
type: tool-clash
skill: []
proposes_skill: []
target_file: [".github/workflows/figures.yml", "tools/forge_publish.py"]
siblings_checked: "checked: no family; the forge and Lattice workflows publish the same tables and may share it (unchecked)"
area: "forge"
date: 2026-12-04
session_context: "PR #369: figures run 47242805074 drew the life skills' four moves; a live Test Ground check showed the felling figure's shirt black."
parked_until:
reference: "PR #369, commit f36fd3069"
commands_verified: "all 4098 new colour strips of run 47242805074 measured from the published packs (5 black, light 0-8); shirt_long_v fell redrawn here with the scratch Blender module: light 8-232, the same 17121 texels"
resolved: 2026-12-04
resolution: "#385 (f69164ca): forge_publish.py figures refuses a colour strip drawn dark while its layer's idle strip is not, naming layer and move (tools/forge_dark.py; Sprite Forge.md:280-282); figures.yml runs the DarkStrip tests before any lay-in. Threshold 16 is Claude's call."
---
**Issue:** Run 47242805074 published five strips (male: shirt_long_v, peasant_blouse, casual_dress_plated and
evening_gown_plated in fell; khajiit_suit in quarry) whose every drawn texel is black (light 0 to 8), while each
layer's idle, chop and slash strips span 8 to 232. Drawn again here the strip is right with the same alpha, so the
colour pass failed on the runner, not the forge's geometry: a flake, about 1 strip in 800. The job's log names no
layer and shows no warning, and the publish job lays the strip in. It was found only by a live third-person check
(the figure's torso and arms black while felling), as a dyed layer's ramp is laid by its idle light.

**Proposed fix (a new check: needs the owner's agreement):** in layers.py's `strip` (or forge_publish.py `figures`),
refuse a colour strip whose drawn texels' light is all below the band's foot when the layer's idle strip is not, naming
the layer and move, so the job fails and is drawn again instead of published.
