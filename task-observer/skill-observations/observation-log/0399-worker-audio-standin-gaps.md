---
id: 399
title: "The worker's audio stand-in lacked createPeriodicWave: offline unit tests fake a full AudioContext, so nothing caught it until a browser run"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["client/src/thread/audioAway.ts", "client/src/game/audio/music/director.test.ts"]
siblings_checked: "checked: director.test.ts and synth.test.ts give their fake context createPeriodicWave; audioAway's StandContext had no such maker"
area: "audio"
date: 2026-11-29
session_context: "Headless run in the Saltgrass Downs logged 'e.createPeriodicWave is not a function' as the sound woke; MusicDirector.warm threw each frame, FrameGuard reported it once."
parked_until:
resolved:
resolution:
proposed_rule: "A test runs the synth's warmNote and one note through soundAway's stand-ins, so a Web Audio call the stand-in lacks fails offline."
reference: "PR #302"
commands_verified: "audioAway.test.ts 'a wave of the synthesiser's own' failed with the same TypeError before the fix"
---
