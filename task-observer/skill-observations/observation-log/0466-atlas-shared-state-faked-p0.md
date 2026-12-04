---
id: 466
title: "A picture critique's P0 came from atlas shots sharing state, and was put to the owner before it was reproduced"
status: open
type: correction
skill: []
proposes_skill: []
target_file: ["client/src/game/phoneShots.ts", "client/src/game/atlasShots.ts", "tools/claude-toolkit/workers/brief-common-template.md"]
siblings_checked: "checked: phone-thumbs traced H1 to phoneShots.ts keeping one HUD per size and moment for the whole page (past STAY_S); socialShots shares state the same way (the shut sideways chat)"
area: "pictures"
date: 2026-12-02
session_context: "PR #349 design pass: the phone-atlas critique's H1 (P0, the tracker gone at a pixel ratio of 2) was reported to the owner as a real-iPhone defect; phone-thumbs found it a staging artifact."
parked_until:
resolved:
resolution:
proposed_rule: "A finding from pictures is relayed to the owner only once reproduced on the code path (a failing test) or marked unchecked; an atlas builds each shot from a fresh interface, never one kept across shots."
reference: "/root/wt/reports/phone-thumbs.md (H1), OBSERVATIONS line of phone-thumbs"
commands_verified: "phone-thumbs: laid boxes identical at scale 1 and 2; fixed staging per interface"
---

Also from the closing round: phone-menus found `*ForTests.ts` files get no Node types (a rig using node:assert must
stay in a `.test.ts`), a test face's `glyph()` takes code points, and `draw:`-sourced pictures may not show in headless
shots. The controller's own `;`-chained check let a merge commit through after a type error (the lesson in 0464,
again): gate commits with `&&` or `set -o pipefail`.

Partly done by #381 (4e368be0), #382 (5a456230) (2026-12-04 review): the `;`-chained commit is refused (kit/hooks/rtk-guard.py:195-203) and worker findings must say "reproduced:" or "unchecked" (template:129-130, FINDING UNSHOWN); left: the lead relaying an unreproduced picture finding to the owner is not barred by these PRs

Partly done by #349 (834ae4fc), #381 (4e368be0), #382 (5a456230) (2026-12-04 review): done: each shot a fresh interface (phoneShots.ts:190-191, socialShots.ts:109), findings say reproduced/unchecked (audit_checks.py:157-164), CLAUDE.md:26, ;-chain refused (rtk-guard.py:206); left: no barrier on the lead's chat relay; one-offs (ForTests types, glyph).
