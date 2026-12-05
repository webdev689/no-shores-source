---
id: 494
title: "A worker in worktree isolation is refused compound bash commands"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "unchecked: whether the refusal is the harness's or a hook's"
area: "workers"
date: 2026-12-03
session_context: "An Underbough worker in a worktree found a heredoc plus other commands, or `cd ... && git -C ...`, refused; separate simple commands or a script file worked."
parked_until:
resolved: 2026-12-04
resolution: "#381 (4e368be0): kit/install-all.sh:136-141 SubagentStart text tells every sub-agent: one plain command per call, a script in the scratchpad for anything longer; Toolkit.md:162-163; template:112-114"
proposed_rule: "Briefs for worktree workers say to run one simple command per call, or a script file."
reference: ""
commands_verified: ""
---
