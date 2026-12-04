---
id: 575
title: "A git hook that runs tests hands them a worktree's absolute GIT_DIR: a test's scratch repository writes into the real one (index emptied, core.bare set); the kit's hook harness pushed only from a main checkout"
status: actioned
type: kit-defect
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/git-hooks/pre-push", "tools/claude-toolkit/check_tools.py"]
siblings_checked: "checked: pre-commit runs only `cargo xtask repo` (no scratch repositories), post-merge and post-checkout run no tests; no open entry names GIT_DIR"
area: "no-shores-source, kit hooks"
date: 2026-12-04
session_context: "Observations review apply phase, #383's catch-up push after #382 merged (pending-observations session)."
parked_until:
resolved: 2026-12-04
resolution: "#384 (5775ea59): tools/claude-toolkit/git-hooks/pre-push main() drops `git rev-parse --local-env-vars` after moving to the top folder; check_tools.py push guard gates pushes from a worktree (red on the old hook, green fixed; tested live on #383's push)"
---

## Issue

#382 made the push guard run the deploy-path tests. `server/deployReadyForTests.ts` builds a scratch repository with
`git init`/`add`/`commit` in a temp folder. Pushed from a worktree, git hands the hook an absolute
`GIT_DIR=<clone>/.git/worktrees/<name>`; from a main checkout it hands none. The tests inherited it, so:
- `git add` staged the temp tree into kit-pictures' real index (every file showed as deleted);
- `git init` set `core.bare = true` in the clone's shared config, which broke the main checkout and both running
  workers' worktrees ("this operation must be run in a work tree").

Only the commit-msg hook's trailer refusal stopped a commit. The review of #382, its check_tools harness ("push guard
gates") and CI all ran from main checkouts, where the variable is unset.

## Evidence

Reproduced in a scratch clone: the hook in the main checkout saw `GIT_DIR=unset`, and the one in the worktree saw
the absolute path. check_tools "push guard gates" with a worktree push added went red on main's hook and green with
the fix (#384). Tested live on #383's push afterwards.

## Proposed rule

A hook that runs anything which may call git on another repository drops `git rev-parse --local-env-vars` first
(done in #384 for pre-push). A kit harness that tests a hook covers a push or commit from a worktree as well as from a
main checkout, because the workers and catch-ups run there.
