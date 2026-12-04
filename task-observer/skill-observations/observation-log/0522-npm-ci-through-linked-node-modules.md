---
id: 522
title: "A worker's `npm ci` in a worktree emptied the main checkout's node_modules through its link, breaking every linked worktree"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/hooks/rtk-guard.py", "tools/claude-toolkit/workers/brief-common-template.md"]
siblings_checked: "checked: run-worker.sh links node_modules and never runs npm ci; the brief template does not forbid it; both resumed workers ran it themselves"
area: "workers"
date: 2026-12-02
session_context: "Sea, islands and fishing build (#352): fishing-pass2 and strikes-pictures, both resumed with --resume, each ran `npm ci` in their worktrees at about 16:58; the main checkout's node_modules was left empty, the controller's type check failed with missing @types, and the controller restored it with npm ci in the main checkout."
parked_until:
proposed_rule: "The Bash guard refuses `npm ci` and `npm install` in a directory whose node_modules is a symbolic link (the owner's agreement needed: a new check); the brief template says never to run them in a worktree."
reference: "PR #352; /root/wt/PLAN.md"
commands_verified: "ls node_modules | wc -l in the main checkout: 0 after, 146 after the controller's npm ci; the workers' transcripts hold the npm ci commands"
resolved: 2026-12-04
resolution: "#382 (5a456230): kit/hooks/rtk-guard.py:104-109 refuses `npm ci`/`npm install` where node_modules is a symbolic link (a cd before it followed); Toolkit.md:90"
---
