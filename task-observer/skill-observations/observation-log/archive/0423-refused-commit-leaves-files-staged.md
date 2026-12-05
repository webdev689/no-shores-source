---
id: 423
title: "Fragment: refused-commit-leaves-files-staged"
status: superseded
type: internal
skill: []
proposes_skill: []
target_file: []
siblings_checked: "none: a fragment of another entry"
area: "log repair"
date: 2026-12-04
session_context: "Header added by the 12-04 review; the file held only an appended instance"
parked_until:
resolved: 2026-12-04
resolution: "a second instance of 0420; its text folded into 0420 (12-04 review)"
reference:
commands_verified: none
---

**Second instance (same session, PR #306's CI fix):** a single commit's 104-character first line was refused again; the
files stayed staged and the push that followed in the same command pushed nothing ("Everything up-to-date"). Caught by
reading the output, not by the chain stopping.
