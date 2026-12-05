---
id: 446
date: 2026-12-01
session: World 2.0 towns, PR #335
kind: methodology
status: actioned
skill: []
target_file: ["bible/02-Systems/Layouts.md"]
siblings_checked: "none: the target is a repo file, not a skill; no family applies (checked at the 2026-12-04 review)"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Testing.md: when a content or generator change fails scenario tests across a region, sweep the seeds first to tell every-seed failures from chaotic ones."
---
# The room tests' layouts answer any change of town blocks across a whole continent

Replacing the RMB blocks with the town library shifted continent 1's layouts chaotically: a hamlet's track moved half a
metre, a basin climb took another heading, and a brief's ledge and a mass lookout's ruin vanished in a cut zone far from
any change. The room suite's scenario checks (runs found, keeps' turrets, ledge stairs, doors and upper floors walked)
had been met by the old content's layout, not guaranteed by the generator.

What worked: compare main and the branch with a scratch test printing each zone's areas, basins, climbs and runs; a
seed sweep over the content (`TOWN_SEED` env override, regenerate, rerun three test files, then the whole room suite)
separated systematic weaknesses (failing at every seed: hub tiles hugging walls, way points by rooms, stairs against end
walls) from chaos (failing at some seeds). Fix the systematic ones in the generator, then choose a seed.

Cost: a whole room suite is ~9.5 min a seed; sweep three files first (~2.5 min), and never edit Rust or content while a
sweep runs (cargo recompiles, and the sweep rewrites content/world/town).

Proposed rule: a change of town blocks or layout seating runs a seed sweep before chasing single failures.
