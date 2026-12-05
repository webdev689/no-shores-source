---
id: 448
title: "Merging main into a branch now carries sprite-forge files that start modules.yml, so the pre-push guard refuses every such push without ALLOW_PUBLISH"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: [".github/workflows/modules.yml", "tools/claude-toolkit/git-hooks/pre-push"]
siblings_checked: ".github/workflows/modules.yml (on.push.paths with no branch filter, tools/forge/tools/sprite-forge/** among them); git-hooks/pre-push line 126 (refuses unless refs/heads/main or ALLOW_PUBLISH=1)"
area: "no-shores-source, keeping a pull request current with main"
date: 2026-12-01
session_context: "PR #332 conflicted with main, so its CI would not start. The merge of origin/main brought main's sprite-forge fitted/ and keys/ JSON (hair and beards) into the branch's push range; the guard refused the push as it would bake and publish to R2 from a branch. The merge stays local until the owner says."
parked_until:
resolved: 2026-12-04
resolution: "#378 (542c30dc): the seven asset workflows publish on a push to main only, so a branch push or a merge of main starts none and the push guard no longer refuses it"
proposed_rule: "For the owner to choose: give modules.yml's push trigger `branches: [main]` (a branch's push then bakes nothing; a branch can still run it by workflow_dispatch), or keep the guard and say ALLOW_PUBLISH=1 per merge. Either way every open branch that merges main meets this until then."
reference: "branch ccr-8cdedb43-qy8156, merge 409db6ed (local)"
commands_verified: "git diff --name-only 60324335 HEAD | grep sprite-forge; git push (refused by pre-push)"
---

The whole entry is in its header: the title, session_context and proposed_rule (header closed by the 12-04 review).
