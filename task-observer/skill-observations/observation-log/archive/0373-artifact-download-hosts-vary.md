---
id: 373
title: "Each Actions artifact download came from a different blob host, so each needed its own allowlist approval"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: 1006 and 1011 in claude-mem record the first host blocked and allowed; no open observation covers the hosts changing per run"
area: "environment / network"
date: 2026-11-29
session_context: "PR #279, Freesound workflow candidates and the published picks' sounds.json downloaded three times via actions_get download_workflow_run_artifact. The download URLs were on productionresultssa11, then productionresultssa4, then productionresultssa19 .blob.core.windows.net; each was refused by the agent proxy (CONNECT 403) until added with update_environment, one approval each. Wildcards are refused by update_environment."
parked_until:
reference: "freesound runs 46189742550, 46194223729, 46199898943"
commands_verified: "curl of each download_url: 403 tunnel refusal before the host was added, 200 and the zip after"
resolved: 2026-12-04
resolution: "#385 (f69164ca): Toolkit.md:194-196: run artifacts sit on per-run productionresultssa<N>.blob.core.windows.net hosts the session's network refuses, so an output a session must read comes back as a release asset."
---

**Issue:** GitHub serves workflow artifacts from a pool of storage hosts, a different one for each run, and the environment allowlist takes exact hosts only. Each artifact a session must read therefore costs one more approval prompt and a fresh download URL, since the first one expires in ten minutes.

**Suggested improvement:** In the toolkit's notes on the Freesound workflow, say that the sheet's candidates and the picks' sounds.json come from a per-run blob host; on a 403, call get_environment, add that one host, then ask for a fresh download URL. Or have the workflow also commit or post the small sounds.json where the session can read it through the GitHub tools (no blob host), so only the audition sheet's large zip needs the host.
