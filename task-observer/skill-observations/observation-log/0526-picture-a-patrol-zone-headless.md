---
id: 526
title: "The picture driver cannot reach a patrol zone: any ?at= arrives in Overlook's social space, __qaView refuses a point outside the arrival node, and &run= lands in a breach's own instance"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Browser QA.md", "client/src/game/qaViews.ts"]
siblings_checked: "checked: Browser QA's 'Many views in one load' names saltmere.json's zone saltgrass-downs but says no way into that node; gameBoot.ts goes to FIRST_NODE for any ?at=; qaViews.ts __qaView uses host.node() only"
area: "browser-qa"
date: 2026-12-01
session_context: "Pictures of #335's town blocks in the Saltgrass Downs: all 14 views refused; a plan without a waitFor also refused every view at 0 s, before the hooks stood. A scratch worktree whose __qaView arrives in whichever node of the landmass holds the point reached the Downs."
parked_until:
resolved:
resolution:
proposed_rule: "__qaView arrives in the node of the landmass that holds the view's point (a development hook), and Browser QA says a views step follows a waitFor on the HUD."
reference: "PR #335"
commands_verified: "noGpu rehearsal: eval __qaView([2806880.4,1207811.3,286,'first']) -> true, then foot.node.id saltgrass-downs, with the scratch hook"
---

Partly done by #383 (01f26c43) (2026-12-04 review): done: Browser QA.md:176-177 arrive with ?at=<zone> and waitFor the HUD before the views step; left: __qaView arriving in the node that holds the point (still refused outside the loaded node, qaViews.ts:102); ?at=<zone> reaching the Downs is traced, not run.
