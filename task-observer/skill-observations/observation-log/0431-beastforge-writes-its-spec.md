---
id: 431
title: "beastforge.py writes a fitted place back into its spec under tools/forge/, which a push then counts as a publishing change"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Dungeon pieces and Heavy renders rows name no beast forge; Sprite Forge.md names no beasts/ run"
area: "forge"
date: 2026-11-30
session_context: "Wildlife fodder: a test render of the rat (beastforge.py --spec specs/255.json) moved record 18's place 1 px in 255.json; `git commit -a --amend` took it in, and the pre-push guard refused the push as starting modules.yml (tools/forge/tools/sprite-forge/** is in its paths)."
parked_until:
resolved:
resolution:
proposed_rule: "Toolkit.md says a beast forge run rewrites its spec's places: run it from a copy of the spec, and never commit with -a after a forge run."
reference: "branch ccr-66213cb2-0rv19j"
commands_verified: "git diff origin/main HEAD -- tools/forge/tools/sprite-forge/beasts/specs/255.json showed place [87,49] -> [87,50]"
---

The branch half is done by #378 (542c30dc): a branch push starts no publishing. Left: beastforge.py still rewrites its spec under a publishing path, so a run merged to main publishes.
