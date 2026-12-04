---
id: 439
date: 2026-12-01
status: open
kind: tool-misfire
skill: []
target_file: [".github/workflows/modules.yml", "tools/claude-toolkit/git-hooks/pre-push"]
siblings_checked: "none: the target is a repo file, not a skill; no family applies (checked at the 2026-12-04 review)"
---
# The modules bake starts on the forge's records alone

A lay-in that only changes tools/forge/tools/sprite-forge/fitted/*.json and keys/*.json (the forge's records of
what is drawn) starts modules.yml, a 25-60 minute Blender bake on GitHub's runners that publishes to R2, since its
paths take tools/forge/tools/sprite-forge/** whole. The module tools read none of those files (grep of tools/modules).
Cancelled on run 46572959768 (#328). Proposed: modules.yml's paths leave out sprite-forge/fitted/** and keys/**, and
the pre-push guard names the workflows a push would start, so the owner's yes covers them.

The branch half is done by #378 (542c30dc): no branch push starts the bake. Left: on a merge to main, modules.yml still takes tools/forge/tools/sprite-forge/** whole, so forge records start the bake.

Routed at the 2026-12-04 review: `skill:` read modules.yml / pre-push publish guard, which does not perform this fix; the fix goes to `target_file:`.
