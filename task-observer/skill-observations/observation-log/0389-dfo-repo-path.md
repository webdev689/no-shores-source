---
id: 389
status: open
type: tool-clash
skill: []
proposes_skill: []
target_file: ["bible/04-Procedures/Porting from DFO.md"]
siblings_checked: "checked: Porting from DFO.md is the only note naming DFO's repository; list_repos shows webdev689/dfo-online-reference as the one DFO repo this account reaches"
area: "dfo-port"
date: 2026-11-29
session_context: "Window motion port: add_repo for Lattymoy/dfo-online-source (as Porting from DFO says) was refused, no access; list_repos found webdev689/dfo-online-reference, which attached and holds src/ui/windowMotion.js at f0a0d06d."
parked_until:
resolved:
resolution:
reference: "Pick - Window Motion"
commands_verified: "add_repo Lattymoy/dfo-online-source → not found or no access; list_repos query dfo → webdev689/dfo-online-reference; git clone --depth 1 → f0a0d06d"
---
Proposed: Porting from DFO.md names webdev689/dfo-online-reference as the repository a session attaches (the owner's to confirm, since Lattymoy/dfo-online-source may be the true source and only unshared with this account).
