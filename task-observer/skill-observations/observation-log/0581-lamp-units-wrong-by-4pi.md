---
id: 581

Correction to 0570: my first Bevy stage turned Blender lamp watts into lumens as 683/(4π), which is the candela
value; a read-only auditor traced Blender's glTF exporter (W/4π·683 cd) and Bevy's loader (cd·4π lm) and found 683
lm per watt. The stage was 12.6× too dim on its rim and fill, and the bible blamed the darkness on area-vs-point
lamps alone. Lesson: take a unit conversion from the two tools' own code path (exporter then importer), and pin it
with a test naming both; a "reads darker" limit is a cause to verify, not to explain away.
