---
id: 475
title: "'The tests of what changed' ran a folder's tests and missed a test elsewhere that imports the changed module"
status: open
type: rule-violation
skill: []
proposes_skill: []
target_file: ["CLAUDE.md", "tools/claude-toolkit/git-hooks/pre-push"]
siblings_checked: "checked — instance-specific to this repo's pre-push gate and CLAUDE.md's 'tests of what changed'; no skill performs this step"
area: "checks before a push"
date: 2026-12-03
session_context: "PR #360, dungeon map walked-only reveal: mapReveal.ts changed; I ran client/src/game/dungeonMap/*.test.ts only. client/src/game/dungeonBreakables.test.ts imports Reveal and still asserted the old sight reveal, so CI's page check failed on the merge head 970152d1 (fixed in f0e099b4)."
parked_until:
resolved:
---

## Issue

CLAUDE.md asks for "the tests of what changed" before a push. Read as "the tests beside the changed files", it misses
tests in other folders that import a changed module. The push guard runs no tests, so only CI caught it, a CI round
later.

## Proposed improvement

Structural: the pre-push guard (or a `cargo xtask` target) lists the `*.test.ts` files that import, directly, any
changed `.ts` module and runs them with `node --test`: cheap, and it closes the gap without running the whole suite.
