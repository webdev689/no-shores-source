---
id: 581
title: "Blender lamp watts turned into lumens as the candela value (683/4π), 12.6 times too dim; take a unit conversion from the exporter's and importer's code"
status: open
type: own-slip
skill: []
proposes_skill: []
target_file: []
siblings_checked: "not checked: written without a closed header; header completed at save by another session"
area: "Stargrim (Bevy stage)"
date: 2026-12-04
session_context: "A Stargrim session; its header was left open (id only), so every save refused the log. Header completed, body unchanged, by the no-shores pending-observations session."
parked_until:
resolved:
resolution:
---

Correction to 0583 (numbered 0570 when written): my first Bevy stage turned Blender lamp watts into lumens as 683/(4π), which is the candela
value; a read-only auditor traced Blender's glTF exporter (W/4π·683 cd) and Bevy's loader (cd·4π lm) and found 683
lm per watt. The stage was 12.6× too dim on its rim and fill, and the bible blamed the darkness on area-vs-point
lamps alone. Lesson: take a unit conversion from the two tools' own code path (exporter then importer), and pin it
with a test naming both; a "reads darker" limit is a cause to verify, not to explain away.
