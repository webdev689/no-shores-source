---
id: 474
title: "webgpu-shot pictures only at device scale 1, and dungeon-plan's map pictures pressed a key the map no longer uses"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/webgpu-shot.cjs", "tools/claude-toolkit/dungeon-plan.ts"]
siblings_checked: "checked: tools/uiShot.mjs takes its own viewport and was not used here; encounter-plan.ts presses no map key"
area: "pictures"
date: 2026-12-03
session_context: "Dungeon map fix (#360): the mark's misplacement shows only where CSS and interface pixels differ (a 125 % screen). The driver hard-codes deviceScaleFactor: 1, so the check needed a scratch copy reading `plan.scale`. dungeon-plan.ts opened the map with N; the map moved to M (binds.ts landMap), so its 'map on each storey' pictures showed no map until fixed to M in #360."
parked_until:
resolved: 2026-12-04
resolution: "#383 (01f26c43): webgpu-shot.cjs:269 deviceScaleFactor: plan.scale ?? 1 (header :26); dungeon-plan.ts:241-253 each map key waits for the map's own words, so a moved binding fails the plan instead of picturing nothing."
---

## Issue

1. `webgpu-shot.cjs` opens every page at `deviceScaleFactor: 1`. A bug that lives in the gap between device, CSS
   and interface pixels (a fractional screen scale) cannot be pictured without editing the driver.
2. `dungeon-plan.ts` hard-coded the map's key. When the binding moved, its pictures silently showed no map, and
   nothing failed.

## Proposed improvement

1. Read an optional `"scale"` from the plan (`deviceScaleFactor: plan.scale ?? 1`) and document it in the header.
2. A plan that opens a screen by key should take the key from `client/src/player/binds.ts` (or wait for the screen's
   own words with `waitFor`) so a moved binding fails the plan instead of picturing nothing.
