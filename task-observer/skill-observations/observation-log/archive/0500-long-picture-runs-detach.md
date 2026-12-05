---
id: 500
title: "A picture schedule longer than 2 h must run detached and be watched with a Monitor"
status: actioned
type: pattern
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the Bash tool's run_in_background caps at 7,200,000 ms; Monitor caps at 30 min and is re-armed"
area: "pictures"
date: 2026-12-03
session_context: "Underbough's retakes run in day and night windows (:17-:42 and :47-:13) over 3.5 h; a background Bash task would have been stopped at 2 h mid-window. Ran it with setsid nohup and watched schedule.log with a Monitor."
parked_until:
resolved_by:
proposed_rule: "Start a picture schedule that may outlast 2 h with `setsid nohup bash <script> > <log> 2>&1 < /dev/null & disown`, and watch its log with a Monitor whose filter matches every window, finish, stop and failure line."
reference: "tools/claude-toolkit/webgpu-shot.cjs"
commands_verified: "setsid nohup bash switch3.sh; Monitor tail -F schedule.log"
resolved: 2026-12-04
resolution: "#383 (01f26c43): Browser QA.md:60-62 a run that may outlast 2 h starts with setsid nohup ... & disown and is watched by a Monitor on its log; Toolkit.md:92 Browser QA row says so; &hour= ends the day and night windows (Browser QA.md:161-163)."
---

The background task's time limit is shorter than a full day-and-night retake.
