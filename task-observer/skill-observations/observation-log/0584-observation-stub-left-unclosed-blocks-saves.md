---
id: 584
title: "Notes appended to new-observation.sh's open stub (--- and id: only) went to toolkit-data with no closed header, and every session's save then refused the whole log"
status: open
type: tool-defect
skill: ["task-observer"]
proposes_skill: []
target_file: ["/root/.claude/skills/task-observer/scripts/new-observation.sh", "tools/claude-toolkit/toolkit-data.sh"]
siblings_checked: "checked: 0570 (skill-load never called) is about checkpoints.log, not headers; no open entry names an unclosed stub"
area: "kit, observation log"
date: 2026-12-04
session_context: "Pending-observations session, saving the decision 11/13 marks after #385 and #386 merged."
parked_until:
resolved:
resolution:
---

## Issue

new-observation.sh writes only `---` and `id: N` and leaves the header open for the writer to finish. A Stargrim
session appended its notes' bodies straight after the id (0570-bevy, 0579 to 0582), with no title, status or closing
`---`, and its save pushed them (its copy of toolkit-data.sh did not check headers, or it saved before the check was
merged). From then on every save from this repository's kit refused the merged log ("no front matter", and a number
held twice), so no session could save its marks. Repaired by hand on the branch (3af897b96): headers closed, bodies
unchanged, the second 0570 moved to 0583 and 0581's reference to it updated.

## Proposed fix

A barrier on the write path: new-observation.sh writes the whole header with every field empty and a closing `---`,
so a body appended after it can never leave the header open (the writer fills the fields with an edit). The save's
refusal stays as the second line of defence; it could also name the session (commit author/date) that pushed the bare
notes, so the session that hits it knows whose they are.
