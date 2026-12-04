---
id: 521
title: "A revert check undone with `git checkout <file>` restores the index, which silently drops any uncommitted edit in that file"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "client/src/combat/vitals.ts (two revert checks undone with git checkout; it held no uncommitted edit, checked with git diff --stat after)"
area: "no-shores-source, test-first fixes"
date: 2026-12-01
session_context: "Fixing PR #332's audit findings, each test was seen failing with its fix undone. Most undos copied the file to the scratchpad and back; two used git checkout on a file that happened to be clean. Had it held this session's uncommitted fix, the fix would have been lost with no error."
parked_until:
resolved:
resolution:
proposed_rule: "To undo a fix for a revert check, copy the file to the scratchpad first and copy it back after; never `git checkout` a file with uncommitted work."
reference: "branch ccr-8cdedb43-qy8156"
commands_verified: "cp <file> $SCRATCH/x.keep && sed -i ... <file> && npx tsx --test ...; cp $SCRATCH/x.keep <file>"
---

The whole entry is in its header: the title, session_context and proposed_rule (header closed by the 12-04 review).
