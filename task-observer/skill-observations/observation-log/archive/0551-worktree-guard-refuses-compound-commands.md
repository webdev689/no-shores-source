---
id: 551
title: "Worktree workers' isolation guard refuses compound shell commands (chains, loops, heredocs, git -C, $(...)), costing retries in three workers"
status: actioned
type: external
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: every worktree-isolated Agent brief; not tool-specific to one worker."
area: "worktree agents"
date: "2026-12-03"
session_context: "PR #369: three worktree workers (skills panel, overhaul acts, room gather) reported in OBSERVATIONS lines that the worktree-isolation guard refused cd-plus-heredoc, chained python heredocs, loops, git -C on another repo, $(git rev-parse ...) and ../../../ paths; writing scripts to the scratchpad and running them alone worked. One also saw 'git archive' in the read-only DFO clone auto-pack it (gc.auto). Again 2026-12-04: the life-skills audit worker reported the guard refused compound commands naming git and a heredoc chain ('too complex to verify'); single git commands and the Write tool worked."
commands_verified: "none: relayed from the workers' reports."
resolved: 2026-12-04
resolution: "#381 (4e368be0): the SubagentStart hook states the shell's refusals to every sub-agent (kit/install-all.sh:136-141) and the template says it (template:112-114)"
---

Briefs to worktree workers say nothing of the guard, so each worker rediscovers it by refusals.

Proposal: the Toolkit note (or a standard brief block) says: in a worktree, run one plain command per call; put
multi-step shell in a script file in the scratchpad and run it; read other repositories with `git -c gc.auto=0 -C`
only where allowed, else via a script.

- 2026-12-03, two more workers (Explore waves/door, Explore ruins/dead): the same guard refused heredocs, heredoc-plus-sed edits and piped git commands; both fell back to Python scripts in the scratchpad for every multi-line edit.

## 2026-12-04, again

The audit worker of PR #369 met the same refusals (compound git commands, a heredoc chain) and worked round them with single commands and the Write tool. A fourth worker rediscovering it is the case for the brief template to say it.

Routed at the 2026-12-04 review: `skill:` read ["task-observer"], which does not perform this fix; the fix goes to `target_file:`.
