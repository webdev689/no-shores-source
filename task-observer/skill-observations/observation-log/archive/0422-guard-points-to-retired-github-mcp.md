---
id: 422
title: "The Bash guard refuses every gh read of CI and points to the GitHub MCP tools, which this organization has retired"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/hooks/rtk-guard.py", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Bash guard row says to read check runs once with the GitHub MCP tools; the session's system notice now says gh api is the only route and mcp__github__ is gone"
area: "ci"
date: 2026-11-30
session_context: "PR #305: a scheduled check-in on three figures runs needed one read of each run; `gh api repos/.../actions/runs/<id>` was refused as polling, and the refusal's alternative (MCP) no longer exists. /jobs paths slip past the pattern, but using them would evade the refusal, so the session waited on PR activity instead."
parked_until:
resolved: 2026-12-04
resolution: "same fix as 0417 (rtk-guard.py:52-58); its /jobs gap is carried by 0470 (12-04 review)"
proposed_rule: "The guard tells a single read from a loop: it refuses gh run watch, pr checks and a gh api CI read inside a loop or after sleep, and lets one gh api read of a run or check runs through; its message names gh api, not the retired MCP tools."
reference: "PR #305"
commands_verified: "gh api repos/webdev689/no-shores-source/actions/runs/46427892481 refused by the kit Bash guard"
---
