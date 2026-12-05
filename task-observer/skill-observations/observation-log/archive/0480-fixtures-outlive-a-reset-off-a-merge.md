---
id: 480
date: 2026-12-03
status: actioned
type: tool-misfire
skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "none: the target is a repo file, not a skill; no family applies (checked at the 2026-12-04 review)"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Branches and Merging.md: to test what CI tests, git merge --no-commit --no-ff origin/main, test, then git merge --abort."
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

Partly done by #382 (5a456230) (2026-12-04 review): fixtures builds everything (package.json:18) and server/builtForTests.ts:47-48 refuses a target/ file older than a crates/ change ("stale: run npm run -s fixtures"), so a reset's leftovers are named; left: the `git merge --no-commit origin/main` way to test CI's tree is in no note
