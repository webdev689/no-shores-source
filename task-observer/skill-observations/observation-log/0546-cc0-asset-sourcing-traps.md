---
id: 546
title: "Sourcing CC0 game assets: licence traps and which sources answer automated research"
status: declined
skill: task-observer
proposes_skill: cc0-asset-sourcing
siblings_checked: checked — instance-specific, no propagation
session_context: No Shores session 2026-12-03 (CC0 candidates for the dungeons' picture sheet)
resolved: 2026-12-04
resolution: "one-off research session; outside assets are held by Own Work (12-04 review)"
---

**Issue.** A research worker found 90 CC0 candidates and reported reusable method: ShareTextures calls itself CC0 but
its licence page adds use and redistribution bans (not CC0); Poly Pizza and 3d.si.edu refuse automated fetches (403);
Sketchfab's search API filters `license=cc0&downloadable=true` without login and `/v3/models/{uid}` gives licence,
faces and thumbnails, but its CC0 pool is mostly heavy photogrammetry and now includes AI-made uploads tagged
`ai-generated`/`createdwithai`; OpenGameArt's advanced search filters CC0 3D and its `license-name` field can contradict
the page text; Poly Haven's and ambientCG's APIs give counts and thumbnails directly.

**Proposed.** If asset sourcing recurs, a small skill: the trusted CC0 sources and their APIs, the traps above, and
the rule to verify the licence on the asset's own fetched page and flag AI-made uploads for the owner.
