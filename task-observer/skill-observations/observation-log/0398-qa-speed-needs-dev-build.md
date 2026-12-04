---
id: 398
title: "&speed and &bots only work on a development build; a production preview ignores them, and __play.read stays null without bots unless `until` is set"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Browser QA.md"]
siblings_checked: "checked: footNode.ts gates botPlayOf on import.meta.env.DEV; BotPlay.heard reads snapshots only with bots or an until"
area: "browser-qa"
date: 2026-11-29
session_context: "Live check of #302: two offline runs on `npm run build` had no __play; a dev build with &speed=4 alone gave read null until `__play.until = () => false` was set from the plan's init."
parked_until:
proposed_rule: "Browser QA's &speed/&bots line says: development build (NODE_ENV=development npx vite build) only; to read the event with no bots, set __play.until to a test that never passes."
reference: "PR #302"
commands_verified: "run5 with until set read the raid's phases each 20 s"
resolved: 2026-12-04
resolution: "#383 (01f26c43): Browser QA.md:164-165 \"&speed= and &bots= ... (development); __play.read stays null with no bots unless until is set\"; :103-107 the development build named, and a production page errors per parameter (devAddress.ts:7-17, gameBoot.ts:53)."
---
