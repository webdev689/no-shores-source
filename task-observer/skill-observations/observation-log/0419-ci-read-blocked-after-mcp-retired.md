---
id: 419
title: "With the GitHub MCP tools retired, the kit's Bash guard leaves no way to read a pull request's CI"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/hooks/rtk-guard.py", "bible/03-Code/Toolkit.md"]
siblings_checked: "family: the guard's three refusals (pkill -f, gh CI polling, git stash mid-merge); only the gh rule depends on another tool existing, the MCP GitHub tools its message names"
area: "no-shores-source, reading CI in a cloud session"
date: 2026-11-30
session_context: "Mid-session the harness retired the built-in GitHub MCP server and said CI is read with `gh api repos/{owner}/{repo}/commits/{sha}/check-runs`. The kit's Bash guard refused that one read ('Do not poll CI with gh ... read its check runs once with the GitHub MCP tools'), naming tools that no longer exist; subscribe_pr_activity had failed earlier for #301."
parked_until:
resolved: 2026-11-30
resolution: "On the owner's answer (Allow single reads), rtk-guard.py passes one gh read of a pull request's checks or a run's state and refuses a loop, sleep, watch or --watch around it, judged over the whole command; its message names the one-read form; check_tools.py pins both; Toolkit.md's Bash guard row and the decision One Read of CI Passes the Toolkit's Guard say so (PR 299, merged)."
reference:
commands_verified: "gh api repos/webdev689/no-shores-source/commits/4c1896634a/check-runs (run: refused by the kit's PreToolUse guard)"
---

**Issue:** The guard's gh rule exists to stop polling loops, and its message sends the session to the GitHub MCP tools.
Once those are retired, a single read of a pull request's check runs has no allowed path: the session either reports
CI unread or works around the guard, which it must not.

**Suggested improvement:** The guard refuses `gh` only in a loop (`while`, `until`, `watch`, `sleep` in the same
command) or `gh run watch` / `gh pr checks --watch`, and lets one `gh api .../check-runs` or `.../actions/jobs/<id>/logs`
read through; its message names that one-read form. Toolkit.md's Bash guard row says the same.

**Principle:** A refusal that names a replacement must be rechecked when the replacement can disappear: when it does,
the refusal blocks the very thing it meant to redirect.
