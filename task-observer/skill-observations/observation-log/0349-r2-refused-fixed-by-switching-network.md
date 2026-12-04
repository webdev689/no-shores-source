---
id: 349
title: "The kit and the hand-off send R2-needing sessions to a no-shores-source environment: switching mid-session works, and on 2026-12-01 the account listed no such environment while Default was unrestricted"
status: actioned
type: tool-clash
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/check-tools.sh", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's NODE_USE_ENV_PROXY bullet and check-tools' R2 FAIL line both say to start the session in no-shores-source; neither names switch_environment"
area: "environment"
date: 2026-11-27
session_context: "2026-12-01 bible review: get_environment showed this session on Default, now unrestricted network with no setup script, and no other cloud environment listed (no no-shores-source), so check-tools R2 passed on Default and npm ci was run by hand; the Toolkit note, check-tools advice and the hand-off Next item The cloud environment all name an environment this account no longer lists. Earlier, PR #256 pick-up: check-tools' R2 ship mesh fetch answered 000 on Default; switch_environment (network_only) to no-shores-source made it answer 200 within seconds, and NODE_USE_ENV_PROXY=1 cargo xtask check then passed whole on 5663a09, shipTags.test.ts included"
parked_until:
reference: "PR #256, head 5663a09"
commands_verified: "node fetch of the R2 ship mesh with NODE_USE_ENV_PROXY=1: 000/cancelled before the switch, 200 after"
resolved: 2026-12-04
resolution: "#383 (01f26c43): check_tools.py:907-909 names the need (R2's bucket must answer) and get_environment then switch_environment network_only; Toolkit.md:33-35 the same. Stale beside it: Hand-off.md:568-570 still says the kit names no-shores-source."
---
The R2 FAIL's advice could add: or move this session's network there (get_environment, then switch_environment network_only), which keeps the container. Proposed for the owner's review; not changed.

2026-12-01: get_environment returned Default (network unrestricted, has_setup_script false, other_cloud_environments empty). The advice to start in or move to no-shores-source points at an environment this account does not list; whether Default's unrestricted network is the owner's lasting choice is unchecked. The advice should name the need (R2's public bucket reachable, npm ci run), not one environment's name.

2026-12-04 (PR #365 fourth audit): Default is now `limited` with no allowed hosts (R2 answered 000, check-tools FAIL), and other_cloud_environments lists `no-shores-source` again (R2 and four blob hosts allowed, a setup script). switch_environment network_only moved this session; R2 answered 200 about 20 s later. The hand-off's "The cloud environment" line (Default unrestricted, no-shores-source not listed) was stale at session start.
