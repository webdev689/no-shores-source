---
id: 496
title: "Browser QA's `&minute=` is read only under a dev build, yet the note captures a `vite preview` build"
status: actioned
type: correction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Browser QA.md"]
siblings_checked: "checked: footNode.ts reads askedMinute, askedPublic and botPlayOf only when import.meta.env.DEV; Browser QA line 38 says capture `npm run build` then `vite preview`, never the dev server; line 112 says `&minute=` stands the clock"
area: "pictures"
date: 2026-12-03
session_context: "Two Underbough picture runs with the same `&minute=29891545` came out one by day and one by night: the preview build ignored the minute, so each view took the wall's hour, a world day lasting a wall hour."
parked_until:
proposed_rule: "Browser QA says that `&minute=`, `&public=` and the bot play (`&speed=`, `&bots=`) need a dev-mode build (`vite build --mode development`), or that a preview run's hour follows the wall: hour = (wall minute / 60) x 24, day from :15 to :45."
reference: "client/src/game/footNode.ts:36-38"
commands_verified: "grep -n DEV client/src/game/footNode.ts"
resolved: 2026-12-04
resolution: "#383 (01f26c43): Browser QA.md:157-160 &minute= and &public= marked (development), :103-107 the dev build named; devAddress.ts:11-17 logs \"&minute= needs a development build\" (gameBoot.ts:53); &hour= holds the hour (footNode.ts:40-52, Browser QA.md:161-163)."
---

Day pictures from a preview build: start the run so its views fall between :15 and :45 past the wall hour.
