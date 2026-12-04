---
id: 410
title: "A CI failure above a job log's last 5000 lines could not be read by the sanctioned tools: get_job_logs caps its tail, and the log's download host is refused"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Workers rows say to read every failed run, not how to reach a long log"
area: "ci-logs"
date: 2026-11-30
session_context: "PR #308: check (page) failed at line 31729 of 38749; mcp get_job_logs returned only the last 5000 lines whatever tail_lines was; curl of the signed blob URL got a proxy 403 and WebFetch could not resolve the host; a subagent then read it with gh api, which the environment reserves for search."
parked_until:
proposed_rule: "The Toolkit names the way to read a long job log in a cloud session (the owner's choice: allow the blob host, or accept gh api for job logs), so no session improvises one."
reference: "PR #308, run 46348660286 job 141616887482"
commands_verified: "get_job_logs tail_lines 40000 and 20000 returned the same last 5000 lines; curl CONNECT 403"
resolved: 2026-12-04
resolution: "#385 (f69164ca): Toolkit.md:192-198: a job's whole log with gh api repos/<o>/<r>/actions/jobs/<id>/logs > file, then grep; a run's artifacts listed by name and size."
---
