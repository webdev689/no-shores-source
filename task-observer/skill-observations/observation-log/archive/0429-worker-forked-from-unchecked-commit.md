---
id: 429
title: "A worker forked from a controller commit that failed `npm run -s types` and a palette test"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Workers section names the worktree's base and fixtures, not checks on the base commit; the push guard runs types only on push"
area: "workers"
date: 2026-11-30
session_context: "PR #317: the rules commit 8b1a7df8 renamed BreachPlan.dye to dyes but left playlistShots.ts's sample plan and gamePalette.test.ts unchanged; the controller forked dye-looks from it before any push, so the worker fixed both as out-of-item follow-ons, and the controller hit the same type error at its own push."
parked_until:
resolved: 2026-12-04
resolution: "#381 (4e368be0): kit/workers/run-worker.sh:36-38 refuses a fresh start on a HEAD no origin branch holds (a pushed head passed the push checks), :33-35 one not at the brief's `Base:`"
proposed_rule: "Before forking a worker from a commit, run `npm run -s types` and the tests of what that commit changed (the push guard's quick checks), or push it first."
reference: "PR #317; dye-looks report OBSERVATIONS"
commands_verified: "npm run -s types: TS2345 at client/src/game/playlistShots.ts(110,7) on 7bdbb005; 0 errors after 720eeb4f"
---
