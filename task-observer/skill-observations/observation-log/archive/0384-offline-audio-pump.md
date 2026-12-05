---
id: 384
title: "An OfflineAudioContext render that schedules every note up front costs about 10x the game's own cost"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/music/render.mjs"]
siblings_checked: "checked: render.mjs now pumps by suspend/resume"
area: "tools"
date: 2026-11-29
session_context: "breach-music's measure"
parked_until:
resolved: 2026-12-04
resolution: "tools/music/render.mjs:138-141 pumps audio as the game timer does (12-04 review)"
proposed_rule: "Offline renders of the song player pump it every 0.1 s by suspend/resume, as the game's timer does."
reference: "breach-music report"
commands_verified: "worker's own report"
---
