---
id: 437
title: "Each GitHub run's artifact download sits on its own productionresultssa<N> host, so a new host is refused nearly every run"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Sound search row and Running the kit name no artifact host; the environment allowed only the R2 bucket"
area: "environment"
date: 2026-11-30
session_context: "Wildlife #318: three freesound runs' candidates came from productionresultssa5, sa4 and sa2 in turn; each needed its own update_environment approval before the sheet and content/audio/sounds.json could be updated."
parked_until:
proposed_rule: "Toolkit.md's Sound search row says a run's download needs its storage host allowed, and the owner chooses once whether to allow the hosts a run may use (the hosts GitHub names, one each) rather than one per run."
reference: "PR #318"
commands_verified: "gh api repos/webdev689/no-shores-source/actions/artifacts/<id>/zip: 403 agent proxy for productionresultssa4 and sa2 after sa5 was allowed"
resolved: 2026-12-04
resolution: "#385 (f69164ca): Toolkit.md:194-196 names the per-run artifact hosts and the release-asset route; Sprite Forge.md:299-301 for the mirror."
---
