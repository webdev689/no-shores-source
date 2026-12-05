---
id: 407
title: "An edit chained after a grep with && never ran when the grep found nothing, and the next checks passed on the unchanged file"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: []
siblings_checked: "checked: no rule in Toolkit.md on chaining edits"
area: "editing"
date: 2026-11-30
session_context: "creation.ts's Beard and Brows rows: `grep capital creation.ts && python3 - <<EOF (edit) EOF` skipped the edit (capital is imported, not defined), while types and tests on the next line passed; found only when a later grep showed the import unchanged."
parked_until:
proposed_rule: "Run an edit as its own command, never after && on a probe; confirm it landed (git diff --stat on the file) before the checks."
reference: "PR #305"
commands_verified: "git diff --stat client/src/game/prologue/creation.ts showed nothing after the chained command"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Toolkit.md 'Running the kit': an edit chained after a grep that finds nothing never runs; check before any check."
---
