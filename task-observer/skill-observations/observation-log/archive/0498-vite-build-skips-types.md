---
id: 498
title: "A page build passes on type errors: run `npm run types` after every TypeScript edit, before the build is trusted"
status: actioned
type: pattern
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: package.json `build` runs vite only (no tsc); `types` runs six tsc projects; the kit's pre-push hook runs the quick checks, CI `cargo xtask check` runs types"
area: "client checks"
date: 2026-12-03
session_context: "Underbough's audit: two type errors (a union flatMap in groundPaint.ts, a test solid lacking lean and roll in cityGround.test.ts) went through `npm run build` and `node --test` and were found only by a later tsc run, after the pictures' build."
parked_until:
resolved_by:
proposed_rule: "After any edit to a .ts file, run `npm run types` and eslint on the changed files before a build or a picture run counts as checking it: vite and node --test strip types without checking them."
reference: "package.json:31"
commands_verified: "npm run -s types; npx eslint $(git diff --name-only -- '*.ts')"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Testing.md: Vite's build and node --test strip types without checking them; run npm run -s types and ESLint on the changed files first."
---

vite and node's type stripping run code with type errors; only tsc catches them.
