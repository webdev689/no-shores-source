---
id: 417
title: "The Bash guard sends CI reads to the GitHub MCP tools, which the organization has retired; gh api is now the only way to read a check run once"
status: actioned
type: tool-clash
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/hooks/rtk-guard.py", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Bash guard row says the same ('read its check runs once with the GitHub MCP tools')"
area: "bash-guard"
date: 2026-11-30
session_context: "A scheduled check-in on PR #304 ran `gh api repos/.../commits/<sha>/check-runs` once; the guard refused it as CI polling and named the GitHub MCP tools, which the session had just been told are retired (only subscribe/unsubscribe remain). The head was unchanged, so its earlier green result stood."
parked_until:
resolved: 2026-12-04
resolution: "rtk-guard.py:50-58 lets one gh read through and names no retired tool; Toolkit.md:82 (12-04 review)"
proposed_rule: "The guard tells a single `gh api .../check-runs` read (no loop, no sleep, no watch) from polling, and lets it through; its message and Toolkit.md's row name `gh api` for the one read."
reference: "PR #304"
commands_verified: "gh api repos/webdev689/no-shores-source/pulls/304 (allowed); the same call with check-runs refused by kit Bash guard"
---
