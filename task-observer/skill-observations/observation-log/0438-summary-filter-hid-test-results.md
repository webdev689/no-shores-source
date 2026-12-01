---
id: 438
title: "A `sort | uniq -c | sort -rn | head` summary of cargo test results hid most of the room's results, including where a FAILED line would have sorted"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: no observation covers summarising cargo test output; the controller's own check script did it"
area: "verification"
date: 2026-12-01
session_context: "PR #321 merged-head check: the room's 23 result lines, all of count 1, were cut to 12 by `head`, the lib's 1489 among those cut, so the run had to be redone in full (about 40 minutes)."
parked_until:
resolved:
resolution:
proposed_rule: "Summarise a test run by counting its `test result: ok` lines and printing every line that is not one (FAILED, panicked, error), never by `head` over sorted results."
reference: "PR #321, scratchpad merged-check.sh"
commands_verified: "the rerun with `grep -c 'test result: ok'` and `grep -v 'test result: ok'` showed 23 binaries, 1749 passed"
---
