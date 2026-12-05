---
id: 608
title: "After a container restart, install-all.sh reports 4 FAIL: skillsmp has no key, context7 is not registered at user scope, and rtk rewrites a command that must stay exact (echo of 'then git pull' gains a graphify-out checkout)"
status: open
type: kit-bug
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/install-all.sh", "tools/claude-toolkit/check-tools.sh"]
siblings_checked: "checked: install-all.sh run at 04:18Z after the container came back up; its log in the session's scratchpad"
area: "kit"
date: 2026-12-05
session_context: "#369 controller after a container restart (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved:
resolution:
reference: "none"
commands_verified: "KIT_DIR=$PWD/tools/claude-toolkit REPO_DIR=$PWD bash tools/claude-toolkit/install-all.sh (rc=1, 40 PASS, 1 WARN, 4 FAIL)"
---
The skillsmp key is the owner's to add (cloud environment variables). The context7 registration and the rtk rewrite of
an exact echo are the kit's: the rtk rule that prefixes a graphify-out checkout to git pull should not match inside a
quoted echo.
