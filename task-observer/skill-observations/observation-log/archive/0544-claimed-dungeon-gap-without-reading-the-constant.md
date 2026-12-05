---
id: 544
title: "Told the owner one dungeon in four lacked a great space, from a stale note, before reading the constant that decides it"
status: actioned
skill: task-observer
target_file: CLAUDE.md
siblings_checked: checked — instance-specific, no propagation
session_context: No Shores session 2026-12-03 (vast dungeons, audit pass)
resolved: 2026-12-04
resolution: "CLAUDE.md: every fact a question or status claim puts to the owner is traced first; ask-guard.py (#379, 9e92e666)"
---

**Issue.** Planning the "every dungeon" check, I read `plan_spaces` (no space in two blocks) and the Dungeons note
("two to five blocks") and told the owner one dungeon in four (two blocks long) got no great space. The constant
that decides it, `BLOCKS` in `crates/dungeon/src/dungeon.rs`, was already (3, 5): this session's own earlier commit
had raised it, and only the notes were stale. I found it when a test I changed to "fix" it failed the wrong way, and
corrected it to the owner. CLAUDE.md's "Verify before claiming" was loaded and in force; the claim went out as a
status line, which felt lighter than a finding.

**Proposed.** A claim about what the code does, even in a progress line to the owner, is checked against the code's
own constant or a run before it is said; a note is not the source. No new rule text: this is the existing rule, broken
once; a second breach should get a barrier (e.g. a status-line habit of naming the file:line read).
