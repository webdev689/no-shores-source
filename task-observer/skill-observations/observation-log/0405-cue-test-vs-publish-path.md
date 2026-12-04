---
id: 405
title: "Removing a sound's last player leaves a cue the cue test demands and only a publishing push can drop"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "family: removals that orphan content files under publishing paths (content/audio/freesound.json is freesound.yml's push path). Only this one met this session."
area: "no-shores-source, removing a feature that played a sound"
date: "2026-11-30"
session_context: "The Ammo crate's removal left ammo.refill unplayed; worldCues.test.ts fails while freesound.json lists a cue nothing plays, and editing freesound.json makes the push start freesound.yml (owner's yes). Resolved by asking the owner, who chose to have the Ammo box play it."
commands_verified: "node --test client/src/combat/worldCues.test.ts (failed with ammo.refill unplayed, passed once the box played it); grep of .github/workflows/freesound.yml push paths"
---
When a removed feature was a cue's only player, ask the owner early whether another moment should play it, or whether
the cue goes with a sound-list publish (needs their yes); either way, before the client half is finished.

The branch half is done by #378 (542c30dc): editing freesound.json on a branch starts nothing. Left: no note says to ask early when a removal orphans a cue (a lesson, decision 13).
