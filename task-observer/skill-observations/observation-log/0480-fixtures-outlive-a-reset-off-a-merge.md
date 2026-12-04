---
id: 480
date: 2026-12-03
status: open
type: tool-misfire
skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "none: the target is a repo file, not a skill; no family applies (checked at the 2026-12-04 review)"
---
# The page's fixtures outlived a reset off a merge with main, and a local test failed on the protocol number

A branch was merged with main, tested, then reset off the merge (its push would have published). `target/protocol/`
fixtures and the schema's generated code stayed as the merged tree wrote them. A later local run of
`messages.test.ts` failed: "protocol 4049928474, expected 4167524989". The code was fine. On the merged tree, after
`npm run -s schema`, `npm run -s wasm` and the fixture writers, all passed.

**Lesson:** after any reset, checkout or merge that changes `crates/protocol/messages.fbs`, run `npm run -s schema`,
the page's fixture writers and `npm run -s wasm` before reading a client test's failure as real. To test what CI tests,
use `git merge --no-commit origin/main`, regenerate, test, then `git merge --abort`.

Routed at the 2026-12-04 review: `skill:` read client fixtures (no-shores-source), which does not perform this fix; the fix goes to `target_file:`.
