---
id: 531
title: "A worker's Serena replace_content missed its text: after cargo fmt rewrapped the lines it was copied from, and in regex mode with `(`, `)` and `{` unescaped"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the Toolkit names Serena's symbol tools for edits but says nothing of fmt rewrapping a remembered passage"
area: "workers"
date: 2026-12-02
session_context: "#335 S5 (layout): long rewrites in compose/seat; after cargo fmt, replace_content's needle no longer matched; the worker fell back to Python scripts keeping line endings"
parked_until:
proposed_rule: "After cargo fmt, re-read a passage before replace_content, or edit by symbol (replace_symbol_body)."
reference: "PR #335, ~/wt/reports/s5-layouts.md Tools"
commands_verified: "the worker's report: replace_content misses after fmt rewraps lines"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Toolkit.md Serena row: a replace misses after cargo fmt."
---

Second instance (2026-12-04, kit-pictures worker, decisions 8 and 9): Serena's replace_content in regex mode needs
`(`, `)` and `{` escaped; unescaped, three edits failed before the worker saw why. Same shape: the needle does not match
the text the worker copied. A brief line (literal mode for copied code, or escape) would cover both causes.
