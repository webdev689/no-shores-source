---
id: 357
title: "An ask for a choice that has one case today (one quest under way) is a build for the cases to come, not a question about today"
status: actioned
type: correction
skill: []
proposes_skill: []
target_file: ["CLAUDE.md"]
siblings_checked: "checked: no open observation on asking the owner what a future-facing feature does today"
area: "asking the owner"
date: 2026-11-28
session_context: "The owner asked that clicking a quest in the Journal make it the active quest. The rules walk one road at a time, so Claude asked what the click should do today, giving three options. The owner answered: 'Am I not making sense? Im asking this to future proof future questlines. You're pissing me off'. Built as an active-quest choice the tracker follows, which resolves to the one road today."
parked_until:
resolved: 2026-12-04
resolution: "CLAUDE.md: an ask with one case today is built for the cases to come (#379, 9e92e666)"
reference: "branch claude/trusting-mendel-yi0unn, client/src/game/quests/activeQuest.ts"
commands_verified: "node --test client/src/game/quests/activeQuest.test.ts client/src/game/journalPage.test.ts: pass"
---
