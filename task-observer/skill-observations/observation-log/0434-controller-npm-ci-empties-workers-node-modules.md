---
id: 434
title: "The controller's npm ci in the main checkout emptied the node_modules every worker links, mid-run"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "tools/claude-toolkit/workers/run-worker.sh"]
siblings_checked: "checked: Toolkit.md's Workers section says each worktree links the main checkout's node_modules, and says nothing of npm ci in the main checkout while workers run"
area: "workers"
date: 2026-12-01
session_context: "PR #321: a merge of main brought the subreddit app's packages, so the controller ran npm ci in the main checkout to pass types; npm ci deletes node_modules first, so saltfang's linked node_modules went empty mid-session and the worker replaced its symlink with its own npm ci."
parked_until:
resolved:
resolution:
proposed_rule: "While workers run, the controller installs packages with npm install (which keeps node_modules in place) or waits until they are done, never npm ci in the main checkout; run-worker.sh could give each worktree its own npm ci when the lockfile differs."
reference: "PR #321, worker saltfang OBSERVATIONS"
commands_verified: "saltfang's report: the shared /home/user/no-shores-source/node_modules was empty mid-session; its worktree now holds its own npm ci node_modules"
---

Partly done by #382 (5a456230) (2026-12-04 review): Toolkit.md:90 says to install in the main checkout while no worker runs, and the guard refuses npm ci through a linked node_modules (kit/hooks/rtk-guard.py:104-109); left: nothing refuses `npm ci` in the main checkout while workers link its node_modules
