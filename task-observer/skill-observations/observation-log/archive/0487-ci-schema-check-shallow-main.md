---
id: 487
title: "CI's schema check fetches main at depth 1, so it cannot find a branch's merge base and fails every branch left behind when main adds a field"
status: actioned
type: tooling-defect
skill: []
proposes_skill: []
target_file: [".github/workflows/ci.yml", "crates/xtask/src/checks/mod.rs"]
siblings_checked: "checked: unique to the schema check; the other checks never compare against main"
area: "ci"
date: 2026-12-03
session_context: "PR #369 (ccr-3f3435ba-yqd2se), check (rest) on 7aebdc9ff, job 144431042032; based on #365's branch, merge base 639403fa1"
parked_until:
reference: "crates/xtask/src/checks/schema.rs module doc; ci.yml 'Fetch main for the schema check'; PR #369 comment 7385870776"
commands_verified: "git merge-base HEAD origin/main (639403fa1, no `shot: ubyte`); git diff that..HEAD -- messages.fbs is empty; local cargo xtask repo passes"
resolved: 2026-12-04
resolution: "#387 (e1403bbe): crates/xtask/src/checks/schema.rs finds the real merge base with origin/main or refuses naming the fix, never main's tip, and asks for it only where a schema differs from main's tip; CI's rest part checks out whole histories (Checks.md row)."
---
schema.rs means to compare against main at the merge base ("so a branch behind main is not taken for one that moved
main's fields"), and falls back to origin/main's tip when `git merge-base` finds nothing. CI checks out the PR's
merge commit at depth 1 and fetches main at depth 1, so the merge base is never found in CI and the fallback always
runs: a branch that never touched messages.fbs fails once main adds a field. It passes locally, where history is
whole. Proposed fix, for the owner (a change to a check): fetch enough of both histories for the merge base
(e.g. `git fetch --shallow-since` or `--deepen`), or fail loudly instead of falling back when no base is found.
