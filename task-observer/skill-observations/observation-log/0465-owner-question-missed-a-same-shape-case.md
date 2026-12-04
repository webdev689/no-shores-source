---
id: 465
title: "An exception's scope put to the owner offered three doors of its shape; a fourth (a sea island's dungeon) was found only after the answer"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["bible/04-Procedures/Recording a Decision.md", "CLAUDE.md"]
siblings_checked: "none: the target is a procedure note and CLAUDE.md's question rule, no skill family"
area: "asking the owner"
date: 2026-12-02
session_context: "PR #356: the owner asked that each place arrived in fill the ammo, but not going in and out of a patrol's dungeon. The question offered story mission caves, the Elite Dungeon door and the guild Delve Gate as the same shape; after the answer, worker.ts's list of room kinds showed a sea island's dungeon (isle- to sea-dungeon-, out to the sea) too, left as a Claude's call to put to the owner with the pull request."
parked_until:
resolved: 2026-12-04
resolution: "ask-guard.py: the read-only check lists every case of the same kind (#379, 9e92e666)"
reference: "PR #356, the decision note's Claude's calls table"
commands_verified: "none"
---

**Issue:** The question naming which doors count like a patrol's dungeons was built from the doors `cameOutOf` and `arrives` handle (node rooms). The host's own list of room kinds (`server/worker.ts`: node-, sea-dungeon-, region-dungeon-, isle-, passage-, home-, cabin-) was read only after the owner answered, and showed a sea island's dungeon as one more door of the same shape. It went into the decision as a Claude's call and back to the owner in the hand-over, a second round the first question could have held.

**Suggested improvement:** Before a question about an exception's scope, list every case of the same shape from the code's own enumeration of kinds (the host's room kinds, a dispatch's arms), not from the nearest function, and offer each, or name the ones left out and why.

**Principle:** When asking the decider where a rule's exception ends, enumerate the cases from the system's complete list of kinds first; a list taken from the nearest code path misses kinds that path never sees.
