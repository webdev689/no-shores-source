---
id: 416
title: "The kit's Bash guard refuses reading a head's check runs with gh, pointing to the GitHub MCP tools, which the org has retired"
status: actioned
type: tool-clash
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/hooks/rtk-guard.py", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Bash guard row names the same rule; instance-specific to the kit's guard"
area: "reading CI"
date: 2026-11-30
session_context: "PR #306: an update_pull_request call answered that the built-in GitHub MCP server is retired and to use gh api for reads and writes, check runs included; a single read of the head's check runs with gh api was then refused by the guard as CI polling."
parked_until:
resolved: 2026-11-30
resolution: "On the owner's answer (Allow single reads), rtk-guard.py passes one gh read of a pull request's checks or a run's state and refuses a loop, sleep, watch or --watch around it, judged over the whole command; its message names the one-read form; check_tools.py pins both; Toolkit.md's Bash guard row and the decision One Read of CI Passes the Toolkit's Guard say so (PR 299, merged)."
reference: "PR #306, head 84b436b5"
commands_verified: "gh api repos/webdev689/no-shores-source/commits/<sha>/check-runs: refused by the guard; run"
---

**Issue:** The guard treats any `gh` read of CI as polling and says to use the GitHub MCP tools for a one-off read.
With the MCP server retired, a single read of a head's check runs has no allowed route; only the PR subscription's
events remain.

**Suggested improvement:** Let the guard pass one `gh api .../check-runs` (or `.../pulls/<n>`) read outside a loop,
refusing only repeats, `watch`, `until` or `sleep` around it; update Toolkit.md's Bash guard row to name `gh api` as
the one-off read.

**Principle:** A guard that names an alternative must be updated when that alternative goes away.
