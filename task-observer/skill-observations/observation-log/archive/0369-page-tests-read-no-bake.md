---
id: 369
title: "A page test read the bake's node file, which CI's page check never builds"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: [bible/00-Rules/Rules.md, crates/xtask/src/checks]
siblings_checked: "none — the target is a repo rule and check, not a skill family"
area: "page tests and CI's page part"
date: 2026-11-28
session_context: "PR #265 (Saltgrass Downs), merging main and getting CI green"
parked_until:
reference:
commands_verified: none
resolved: 2026-12-04
resolution: "#387 (e1403bbe): crates/xtask/src/checks/client_tests.rs refuses a test npm test runs (client, server, site, desktop, tools) reading generated/ beyond generated/messages, as one string or joined (Checks.md 'client tests')."
---

**Issue:** A new page test (`client/src/network/localRoom.test.ts`) read `generated/nodes/saltgrass-downs.json`. It
passed locally, where the bake had run, and failed in CI's `check (page)` with ENOENT: that part builds the wasm and
the schema, never the node bake. Also, main moved three times while the PR waited on CI after the owner's "Merge and
deploy"; each merge surfaced tests pinned to world-dependent outcomes (a loot roll, a boss's pick of target, an
arena's standing stone across a test's walk), fixed by pinning a seed or choosing the open side.

**Suggested improvement:** A rule (owner's agreement needed): a page test builds its own small node file (as
`client/src/combat/nodeFight.test.ts` does) and never reads `generated/` beyond `generated/messages`; a repo check
could refuse `generated/nodes` in `*.test.ts`.

**Principle:** A test that passes locally only because a slow build step ran there is a CI failure waiting; tests
should depend only on what every CI part builds.
