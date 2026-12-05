---
id: 432
title: "The pre-push types step failed on generated messages left stale by a merge of main"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit (the pre-push hook)", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: observation 0430 covers hooks stale after a merge, not generated files; 0429 covers a worker's base failing types, not the controller's own merge"
area: "pre-push guard after merging main"
date: 2026-11-30
session_context: "PR #323 (the subreddit app): after git merge origin/main brought new FlatBuffers fields, the pre-push hook's npm run -s types failed in client/src/network/gearMessages.ts until npm run -s schema regenerated generated/messages"
parked_until:
reference: "PR #323"
commands_verified: "npm run -s types: TS2339 fullArray on Gear after the merge; exit 0 after npm run -s schema"
resolved: 2026-12-04
resolution: "#382 (5a456230): kit/git-hooks/pre-push:109-112 regenerates the schema before types when generated/ is older than any crates/protocol/*.fbs (gear.fbs included, was messages.fbs only); Toolkit.md:88"
---

**Issue:** A merge of main that changes a FlatBuffers schema leaves generated/ (not in git) at the old shape. The
pre-push hook runs `npm run -s types` on it and refuses the push with a type error in code the branch never touched.
The fix is `npm run -s schema`, which the hook's message does not name.

**Suggested improvement:** Have the pre-push hook run `npm run -s schema` before `npm run -s types` (it is quick
and idempotent), or name it in the refusal when the failing file imports generated/.

**Principle:** A check that reads generated files regenerates them first, or says how, so a stale build is never
reported as a code error.
