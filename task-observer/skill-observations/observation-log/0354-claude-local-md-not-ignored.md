---
id: 354
title: "CLAUDE.local.md, where Toolkit puts a headroom lesson by hand, is not ignored by git"
status: open
type: tool-clash
skill: []
proposes_skill: []
target_file: [".gitignore", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit's Headroom row says a lesson goes into CLAUDE.local.md by hand; .gitignore names no CLAUDE.local.md"
area: "end of session"
date: 2026-11-28
session_context: "Boss rings (#272): writing the DFO source lesson made CLAUDE.local.md show as untracked; kept out of commits with .git/info/exclude, which a fresh clone loses."
parked_until:
resolved:
resolution:
reference: "git status after appending to CLAUDE.local.md"
commands_verified: "run: git check-ignore -v CLAUDE.local.md printed nothing"
---
Proposed: add CLAUDE.local.md to .gitignore (a repo change, the owner's to approve).
