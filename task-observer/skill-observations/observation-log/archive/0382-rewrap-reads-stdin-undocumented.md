---
id: 382
title: "tools/rewrap/rewrap.py reads cargo xtask repo's output on stdin and hangs when run with file arguments"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/rewrap/rewrap.py"]
siblings_checked: "checked: the vault check's message says tools/rewrap does it but not how"
area: "tools"
date: 2026-11-29
session_context: "The sky worker and the controller each ran it with paths; it hung or did nothing"
parked_until:
resolved: 2026-12-04
resolution: "Staged as a repo patch at skill-updates/2026-12-04/repo-patches/01-rewrap-command-named.patch: the long-line message names the pipe, and rewrap.py given file names prints its usage instead of waiting (12-04 review, pass 2)"
proposed_rule: "The vault check's message names the command: cargo xtask repo | python3 tools/rewrap/rewrap.py."
reference: "this session"
commands_verified: "run: cargo xtask repo | python3 tools/rewrap/rewrap.py rewrapped the lines"
---
