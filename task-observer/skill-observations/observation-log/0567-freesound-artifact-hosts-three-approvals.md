---
id: 567
title: "One Freesound sheet round cost three storage-host approvals; nothing says how to read a run's candidates"
status: open
type: tool-clash
skill: []
proposes_skill: []
target_file: ["bible/02-Systems/Ambience.md", ".github/workflows/freesound.yml"]
siblings_checked: "recurrence of 0373, 0437 and 0449 (artifact hosts vary per run); same family"
area: "environment / network"
date: 2026-12-04
session_context: "PR #380 (life skills' sounds): three freesound runs' downloads sat on productionresultssa15, sa13 and sa0 .blob.core.windows.net, each refused by the agent proxy until added with update_environment, one approval each; the candidates job's log names the cues and counts but not the candidates' numbers, so the download is the only way to build the sheet."
parked_until:
resolved:
resolution:
proposed_rule: "Either the freesound workflow prints each kept candidate (number, name, author, licence) and the staged sounds.json to its log, which gh api reads with no storage host, or Ambience.md's 'Searching again' says a run's download first needs its host allowed. One decision covers 0373, 0437, 0449 and this."
reference: "PR #380; freesound runs 47348522108, 47349763933, 47351314337"
commands_verified: "gh api .../actions/artifacts/<id>/zip: 403 agent proxy for sa15, sa13, sa0; 200 and the zip after each host was allowed"
---

**Issue:** each Freesound run's download (candidates' previews, report.json, sounds.json) lands on a storage host that varies per run, so every round of a sound sheet costs the owner another network approval.
