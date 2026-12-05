---
id: 524
title: "An owner question carried an unchecked fact (roofs 'with no snow in winter') in a game that has no seasons; the owner chose an option built on it"
status: actioned
type: correction
skill: []
proposes_skill: []
target_file: ["CLAUDE.md"]
siblings_checked: "checked: CLAUDE.md asks that a cause put to the owner be reproduced or traced first, else called unchecked; it does not say the same of the facts a question's text or options state"
area: "owner-questions"
date: 2026-12-01
session_context: "Auditing #335, a question on the towns' look said Daggerfall's houses changed with the climate and today's roofs took no snow in winter; bible/02-Systems/Sky.md says there are no seasons. The owner picked 'roofs take snow in winter'; a follow-up question had to correct it and the decision was marked replaced in part."
parked_until:
resolved: 2026-12-04
resolution: "ask-guard.py refuses a question until a read-only check passes it; CLAUDE.md covers every fact, not only causes (#379, 9e92e666)"
proposed_rule: "Every fact a question to the owner states, in its text and its options, is checked in the notes or the code first, or the question calls it unchecked."
reference: "PR #335; bible/05-Decisions/Each Town Keeps One Look, Suited to Its Climate.md"
commands_verified: "grep 'There are no seasons' bible/02-Systems/Sky.md"
---
