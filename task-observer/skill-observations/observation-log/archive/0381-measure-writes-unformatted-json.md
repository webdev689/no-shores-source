---
id: 381
title: "tools/music/measure.mjs writes figures Prettier rewrites, so the commit hook refuses them"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/music/measure.mjs"]
siblings_checked: "checked: render.mjs writes MP3s only"
area: "tools"
date: 2026-11-29
session_context: "Re-measuring the Vale's loudness after merging main"
parked_until:
resolved: 2026-12-04
resolution: "Staged as a repo patch at skill-updates/2026-12-04/repo-patches/03-measure-writes-prettier-json.patch: measure.mjs writes its figures through Prettier with the repo config (12-04 review, pass 2)"
proposed_rule: "measure.mjs formats its JSON as Prettier does (or runs Prettier on it) before it exits."
reference: "commit cdebf9d5c"
commands_verified: "run: npx prettier --check on valeLoudness.json failed after the measure"
---
