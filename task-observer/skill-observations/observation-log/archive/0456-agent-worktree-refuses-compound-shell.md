---
id: 456
title: "In an Agent isolation worktree the shell refuses compound commands (cd chains with spaced paths, pipes, heredocs into python); two workers lost calls finding out"
status: actioned
type: tool-clash
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/brief-common-template.md", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Workers section says how an Agent isolation worktree starts (git switch -c) but nothing of its shell; the brief template is for run-worker.sh workers, whose shell is plain Bash"
area: "workers"
date: 2026-12-01
session_context: "2026-12-01 bible review: two Agent-tool workers with isolation worktree, editing notes. One was refused a cd-and-cat chain with a quoted spaced path and a python heredoc; the other was refused pipes, heredocs into python and && chains with cd, and wrote scripts to the scratchpad to run with python3 -I <file>. Both reported it on their OBSERVATIONS line. Again 2026-12-04 (#368 picture worker): refused rm -rf on a variable target and some multi-line heredocs."
parked_until:
resolved: 2026-12-04
resolution: "#381 (4e368be0): same hook text: no compound commands, one git command a call, no git -C, $(...) or heredoc, scripts in the scratchpad, files with Write (kit/install-all.sh:136-141; Toolkit.md:162-163)"
reference: "the workers' reports in this session (bible-working, bible-systems branches, merged into PR #350)"
commands_verified: "none (reported by the workers; not reproduced by the controller)"
---

**Issue:** The controller's own shell runs compound commands, so a brief written from it assumes the worker's does
too. In an Agent isolation worktree the worker was refused them and had to discover the workaround (a script file run
plainly) by trial, two calls or more each.

**Suggested improvement:** One line in Toolkit's Workers section for Agent isolation worktrees: run one command a
call, and put anything longer in a script in the scratchpad, run as `python3 -I <file>` or `bash <file>`.

**Principle:** When a delegate's shell differs from the delegator's, the brief must say so; the delegator cannot see
the difference from its own side.

**Another instance (2026-12-03, vast dungeons, CC0 pipeline worker).** The worktree guard refused heredocs, any
compound command containing "git" (even `git diff` after `&&`) and `git -C`; commit and status had to run as bare single
commands. The kit's hook also refused `pkill -f`.

**Another instance (2026-12-04, #368 audit worker A):** the worktree guard refused a heredoc followed by node and a
`$(git diff --name-only)` substitution; the worker split them and used scratch scripts.

**Another instance (2026-12-04, #368 audit worker B):** refused inline python holding backticks or `${}`, loops over
git output, and two git commands in one call; the worker moved each into a scratchpad script.

**Another instance (2026-12-04, #368 picture worker):** refused `rm -rf $P/$place` (a variable target) and some
multi-line heredoc commands; the worker wrote those files with the Write tool instead.
