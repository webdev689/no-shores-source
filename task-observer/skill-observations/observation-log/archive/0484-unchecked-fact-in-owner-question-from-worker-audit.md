---
id: 484
title: "Second time after 0281's fix: an owner question carried a fact taken from a worker's audit unchecked (the prologue 'plays only one set'); it was wrong"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["CLAUDE.md", "bible/03-Code/Toolkit.md"]
siblings_checked: "family: a fact stated to the owner before it was traced (0281, actioned by the CLAUDE.md 'A cause put to the owner is first reproduced ... or traced' rule). Same rule, loaded in context both times; this one came through a worker's report rather than the controller's own code read, which 0281 did not cover."
area: "facts put to the owner in a question"
date: "2026-12-03"
session_context: "Branch ccr-63266875-wd5rpn, shot visuals and sea audio. The audit worker reported 'the prologue plays only the ambience path'; the controller put that into the AskUserQuestion about doubled fight sounds. Tracing afterwards: client/src/game/prologue/fightAtSea.ts calls this.combat.draw (SeaCombat.draw, which plays the ship set through playCues) while battle.ts hands combat.heard to the ambience, so the prologue was doubled too. Corrected in the next question."
commands_verified: "traced: grep 'combat\\.draw' client/src/game/prologue/fightAtSea.ts -> line 363; SeaCombat.draw -> playCues(worldOutput(), ...)."
resolved: 2026-12-04
resolution: "Applied by a prior session: #379 (9e92e666) hooks/ask-guard.py holds every AskUserQuestion until a read-only check of each fact it states; CLAUDE.md Verify before claiming covers every fact a question or status claim puts to the owner (12-04 review, pass 2)"
---

The CLAUDE.md rule from 0281 was in context. The fact that slipped was not the controller's own reading but a
sub-claim inside a worker's audit report, carried into the question as an aside ("The prologue's fights play only
one set and aren't affected"). The main cause in the same question had been traced; the aside had not, and it was
wrong. The owner answered "Your choice"; a correction question followed.

Second violation of the same rule after an actioned fix, so no rewording: a barrier. Proposal: a PreToolUse hook on
AskUserQuestion that refuses the call unless the question text carries no factual aside, or the session's transcript
shows a `traced:`/`run:` line for it; failing that, a worker-report convention the controller can check mechanically:
each claim in an audit report tagged `traced: file:line` or `unchecked`, and only `traced` claims may be quoted to the
owner.

Routed at the 2026-12-04 review: `skill:` read ["task-observer"], which does not perform this fix; the fix goes to `target_file:`.

Partly done by #381 (4e368be0) (2026-12-04 review): findings carry "reproduced:" or "unchecked" (template:129-130, Toolkit.md:107-108) and the audit marks an untagged P0/P1 (FINDING UNSHOWN, audit_checks.py:157-164); left: an aside from a worker's report can still reach an owner question unchecked through these PRs (only P0/P1 lines are read; the AskUserQuestion hook is #379's ask-guard.py, outside #381/#382)
