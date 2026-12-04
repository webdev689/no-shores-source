---
id: 578
title: "No Shores' first-person arms (fparm/fparmour) overlap by design: drawn in layer order, so a depth render of them z-fights unless the covered sleeve and glove cuff are dropped"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["tools/forge/tools/sprite-forge/fparm.py", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: fparm.LAYERS says the hand's garment is drawn over the arm's; fparmour's vambrace is 1.06x the sleeve's girth while the sleeve's creases swell past it"
area: "forge, reusing first-person meshes outside the first-person forge (the Stargrim prototype)"
date: 2026-12-04
session_context: "Stargrim scratch prototype: the owner asked why the prototype did not use the project's own hands; the fp arms were laid on a carbine and rendered with Cycles."
parked_until:
resolved:
resolution:
---
# First-person arms z-fight in a depth render

Two lessons, both reproduced in renders this session (tested offline):

1. When the owner asks for a look that the project already has (hands holding a gun), use the project's own module
   (fparm.py, fpguns.py's CRADLE and fptorch.arm) before building a new one. I hand-built gloves first, and the owner
   had to ask "Why arent you using the same hands from our project".
2. fparm.arm's sleeve, its glove's cuff and fparmour's plate coincide in places: the first-person forge draws them in
   layer order (fparm.LAYERS), so this never shows there. Rendered by depth, the sleeve's creases and the glove's cuff
   show through the vambrace and cuff plate as torn camouflage-like patches. Dropping the sleeve's triangles above
   fpbow.GUARD and the glove's non-hand triangles fixed it.

Also: fphand.fused needs scikit-image (skimage.measure.marching_cubes); a fresh bpy venv lacks it.

Proposal: a line in fparm.py's docstring (or Toolkit.md's forge section) saying the arm's layers overlap and rely on
draw order, so any reuse in a depth render drops what each layer covers; and list scikit-image among the forge's
Python needs if it is not already listed (unchecked).
