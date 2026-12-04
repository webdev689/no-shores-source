---
id: 391
title: "The Vale's loudness test holds two bosses sharing one level to a 0.5 dB window that run-to-run noise nearly fills"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["client/src/game/audio/music/valeLoudness.test.ts", "client/src/game/audio/music/valeBosses.ts"]
siblings_checked: "checked: the families' FM figures are held by their own tests with the same window; not compared"
area: "music measurement"
date: 2026-11-29
session_context: "Audit fixes to the Breach's synthesised music: three 40-minute re-measures to land the Scrivener's and the Steward's first phases (0.34 dB apart, one BOSS_LEVEL) and the Two Shores inside -18.5..-18 and -18..-17.5; the measure moves about 0.1 dB run to run (noise starts at random offsets)."
parked_until:
proposed_rule: "Seed the noise's start offsets in the offline render so a re-measure of unchanged music gives the same figures (each boss's own level factor was done in e1ecb1ed0)."
reference: "commit 48cf993e0 on ccr-f6121826-jx3a1s"
commands_verified: "run: node tools/music/measure.mjs three times; valeLoudness.test failed by 0.07 and 0.04 dB, then passed"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): tools/music/render.mjs seeds Math.random per render and in voices(); a song measured twice moves under 1e-5 dB (was 0.005 dB); valeLoudness.json re-measured."
---
