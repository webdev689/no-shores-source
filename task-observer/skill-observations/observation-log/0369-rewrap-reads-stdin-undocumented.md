---
id: 369
title: "tools/rewrap/rewrap.py reads cargo xtask repo's output on stdin and hangs when run with file arguments"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["tools/rewrap/rewrap.py"]
siblings_checked: "checked: the vault check's message says tools/rewrap does it but not how"
area: "tools"
date: 2026-11-29
session_context: "The sky worker and the controller each ran it with paths; it hung or did nothing"
parked_until:
resolved:
resolution:
proposed_rule: "The vault check's message names the command: cargo xtask repo | python3 tools/rewrap/rewrap.py."
reference: "this session"
commands_verified: "run: cargo xtask repo | python3 tools/rewrap/rewrap.py rewrapped the lines"
---
