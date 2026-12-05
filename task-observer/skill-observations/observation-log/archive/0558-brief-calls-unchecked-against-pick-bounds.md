---
id: 558
title: "A worker brief set design calls (the pew wears the pew, the headframe the headframe) that its own fit rule (whole inside the piece's box, never stretched) made impossible; the worker had to overrule them"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: 0491 and 0492 cover a brief's base commit and disk, not its calls; instance-specific to the lead writing calls for model-on-piece fits, so the fix is one line in Toolkit.md's worker section"
area: "no-shores-source, worker briefs"
date: 2026-12-04
session_context: "#368 vast dungeons: brief-chamber-cc0.md told the worker to wear cc0.chapel.pew on each pew and cc0.mine.headframe on the headframe; the kit sizes (pew 2.6 x 1.09 x 1.38 m into a 0.4 x 0.55 m box; headframe legs 3 m apart over a pit 5.9 to 9.1 m wide) make both unreadable whole; the worker left them procedural and said why (commit 863bfa71)."
parked_until:
proposed_rule: "Before a brief names which model dresses which piece, the lead compares each model's size in kits.json with the piece's box and writes the call only where it fits whole; elsewhere the brief asks the worker to judge."
reference: "branch ccr-4ee1b4d3-7gqppx, commit 863bfa71"
commands_verified: "python3 over content/dungeon/kits.json's cc0 sizes"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Toolkit.md: before a brief names which model dresses which piece, compare their sizes (kits.json against the piece's box); elsewhere the worker judges."
---

The sizes were one command away when the brief was written; the conflict cost the worker a judgement it then had to
defend against the brief.
