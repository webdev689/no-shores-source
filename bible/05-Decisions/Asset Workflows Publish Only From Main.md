---
type: decision
date: 2026-12-04
status: in force
---
# Asset Workflows Publish Only From Main

> Asked "Seven art workflows publish to R2 from any branch, so every branch that catches up with main is refused at
> push. Should they publish only from main, with a branch still able to start one by hand?": "Main only (Recommended)"

## What it settles

- The `dungeon-modules`, `flora`, `freesound`, `island-modules`, `modules`, `ships` and `wreck` workflows publish on a
  push to `main` only. A branch that merges `main` starts none of them.
- A branch whose own models or sounds must be on R2 before it merges starts that workflow by hand on its branch.
- Art still publishes on each merge into `main`.
- It replaces [[Model Packs Upload From Any Branch]].
- The push guard still refuses a push that would start a workflow publishing from any branch, should one be added
  ([[Toolkit]], "Push guard").
