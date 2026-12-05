---
id: 366
title: A page test read the bake's node file, which CI's page check never builds
date: 2026-11-28
status: superseded
resolved: 2026-12-04
resolution: "duplicate of 0369 (12-04 review)"
siblings_checked: "none: the target is a repo file, not a skill; no family applies (checked at the 2026-12-04 review)"
---

**What happened.** On #265 a new page test (`client/src/network/localRoom.test.ts`) read
`generated/nodes/saltgrass-downs.json`. It passed locally, where the bake had run, and failed in CI's
`check (page)` with ENOENT: that part builds the wasm and the schema, never the node bake.

**Also.** Main moved three times while the PR waited on CI after the owner's "Merge and deploy"; each merge
surfaced tests pinned to world-dependent outcomes (a loot roll, a boss's target pick, an arena's stone),
fixed by pinning a seed or choosing the open side rather than the lucky layout.

**Proposed rule (owner's agreement needed).** A page test builds its own small node file (as
`client/src/combat/nodeFight.test.ts` does) and never reads `generated/` beyond `generated/messages`; a
repo check could refuse `generated/nodes` in `*.test.ts`.
