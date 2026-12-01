---
id: 418
title: "The kit's Bash guard refuses gh for CI while the GitHub MCP tools it names are retired, so a cloud session cannot read a pull request's checks at all"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/hooks/rtk-guard.py", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Bash guard row and pr-state.sh both send CI reads to the GitHub MCP tools; subscribe_pr_activity also failed for PR 299 twice"
area: "bash guard"
date: 2026-11-30
session_context: "PR 299: after pushing eabd1a52, gh api repos/.../commits/<sha>/check-runs was refused by the kit guard ('read its check runs once with the GitHub MCP tools'); the session's GitHub MCP server had been retired mid-session (the remote server now says to use gh api REST), and subscribe_pr_activity returned 'Could not subscribe'."
parked_until:
resolved: 2026-11-30
resolution: "On the owner's answer (Allow single reads), rtk-guard.py passes one gh read of a pull request's checks or a run's state and refuses a loop, sleep, watch or --watch around it, judged over the whole command; its message names the one-read form; check_tools.py pins both; Toolkit.md's Bash guard row and the decision One Read of CI Passes the Toolkit's Guard say so (PR 299, merged)."
proposed_rule: "The guard refuses polling (a loop, watch, or repeated runs), not a single gh api read of check-runs; or it allows gh api check-runs when no mcp__github__ tool is loaded."
reference: "PR 299, push of eabd1a52"
commands_verified: "gh api .../commits/ecb6f431/check-runs refused by the PreToolUse guard (run); subscribe_pr_activity on #299 failed (run)"
---

**Issue:** The kit's guard blocks every gh CI read in a cloud session and names the GitHub MCP tools as the way. When the platform retires those tools (it did mid-session here, saying to use gh api REST instead), and PR subscriptions fail, nothing can read CI: the session can only push and hope.

**Suggested improvement:** Let one gh api check-runs read through (refuse only loops or repeated polling), or detect the retired MCP server and allow it; update Toolkit.md's Bash guard row to match.

**Principle:** A guard that redirects to an alternative must check the alternative still exists; when the platform retires it, the guard turns a preference into a lockout.
