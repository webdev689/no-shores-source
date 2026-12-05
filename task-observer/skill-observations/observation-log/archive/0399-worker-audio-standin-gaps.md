---
id: 399
title: "The worker's audio stand-in lacked createPeriodicWave: offline unit tests fake a full AudioContext, so nothing caught it until a browser run"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["client/src/thread/audioAway.ts", "client/src/game/audio/music/director.test.ts"]
siblings_checked: "checked: director.test.ts and synth.test.ts give their fake context createPeriodicWave; audioAway's StandContext had no such maker"
area: "audio"
date: 2026-11-29
session_context: "Headless run in the Saltgrass Downs logged 'e.createPeriodicWave is not a function' as the sound woke; MusicDirector.warm threw each frame, FrameGuard reported it once."
parked_until:
proposed_rule: "A test runs the synth's warmNote and one note through soundAway's stand-ins, so a Web Audio call the stand-in lacks fails offline."
reference: "PR #302"
commands_verified: "audioAway.test.ts 'a wave of the synthesiser's own' failed with the same TypeError before the fix"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): client/src/musicAway.test.ts plays the Scrivener's score through the worker's audio stand-ins; a revert of the stand-in's createPeriodicWave fails it."
---
