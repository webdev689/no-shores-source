---
type: procedure
---
# Branches and Merging

- **`main` always passes** `cargo xtask check`. Nothing merges red.
- **One branch, one change.** Name it for the change (`sea/wave-height`, `vault/port-notes`). A Claude session works
  on the branch its session names.
- **Days, not weeks.** A branch that cannot merge within a few days is too big: split it, or merge what is done
  behind a switch that is off.
- **Merge `main` into the branch** to catch up. Never rewrite a branch once pushed: its pull request and other
  sessions read it.
- **Merge in one step, trailers included:** `git merge --no-ff -m "<message>" -m "<trailers>" <branch>`, each `-m`
  a paragraph, the trailers one to a line. Never amend after a merge: one that fast-forwarded made no commit, so the
  amend rewrites the branch's own last commit. The commit-msg hook refuses a Claude session's merge without its trailer,
  so a session catches up with `git fetch` and that merge of `origin/main`, not `git pull`; a merge it stopped is still
  open, finished with `git commit -F - <<'EOF'` and the trailers.
- **On a merge, diff every number registry both sides touched**: the asks (`crates/protocol/src/*_wire.rs`), the
  refusals (`crates/gear/src/refusal.rs`), the foe types (`crates/foes/src/roster.rs`), any enum with explicit
  numbers and their TypeScript copies. Two sides that took the same number merge with no conflict; the later side
  renumbers. `cargo xtask repo` refuses a FlatBuffers table whose fields moved against `origin/main`.
- **Resolve a conflict hunk by hunk.** `git checkout --ours`/`--theirs <file>` takes the whole file, dropping the
  other side's clean edits elsewhere in it; take one side's conflicting hunks with `git merge-file -p --ours <ours>
  <base> <theirs>`, then check the other side's edits are still there with `git diff`. After a content JSON conflict,
  diff the file by id against both parents and confirm each side's deletions held; after merging `main` into a branch
  that deletes ids, grep `main`'s new code for them before the tests.
- **Check a merge before making it.** `git merge-tree --write-tree --name-only HEAD origin/main` prints a tree even
  for a conflicted merge: read its exit status (1 for a conflict). A working tree is checked without a commit through
  a temporary index (`GIT_INDEX_FILE=<scratch> git add -A && GIT_INDEX_FILE=<scratch> git write-tree`), that tree
  made a loose commit (`git commit-tree <tree> -p HEAD -m check`, which moves no branch and runs no hook), and
  merge-tree on that commit. Keep each edit at least one unchanged line away from `main`'s changes since the base
  (`git diff -U0 <base> origin/main -- <file>`): adjacent edits conflict. To test what CI tests, the branch merged
  with `main`, `git merge --no-commit --no-ff origin/main`, test, then `git merge --abort`.
- **Before taking a new wire number**, run `bash tools/claude-toolkit/numbers-in-flight.sh`: the asks, refusals, foe
  types, dice purposes, fleet events, event kinds and marks `main` holds and each pull request's head adds over it, a
  closed one never merged among them ([[Toolkit]]). Take one none of them holds.
- **Merge a pull request with a merge commit**, on the owner's yes ([[Making a Change]], step 7), so `main` reads as
  one merge per change, and delete the branch
  ([[Only the Garrison's Own Kills Share Its Clear, and a Failed Trip Goes Back to the Beach]]).
- **Bring it up to date first.** Just before the merge, merge `main` into the pull request's branch, and merge once
  CI is green on that head with `main` unmoved: `main` then deploys the code its pull request's check passed without
  checking it again. If `main` moved meanwhile, catch up again
  ([[Pull Requests Merge Up to Date, and a Newer Merge Cancels an Older Check]]).
- **No integration branches.** Two changes that depend on each other go in order, the first merged before the second.
- **No branches of generated output.** Renders and bakes live outside git ([[Generated Files Stay Out of Git]]).
