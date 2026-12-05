---
id: 372
title: "A bulk or scripted string replacement rewrote unrelated text through short or empty pairs"
date: 2026-11-29
status: actioned
skill: []
target_file: ["bible/03-Code/Toolkit.md"]
area: editing
session_context: "The text pass logged each edit as (old literal, new literal) and replayed the log over tests and notes. A removed doc comment logged 'The Stormcallers' -> '' and stripped the name from five test files' comments and an assertion; 'Your character' -> 'Character' and 'with the bonus' -> 'with bonus' rewrote prose in two system notes that quoted other lines. Each was caught by a diff read or a failing test and reverted. Also PR #348's page worker (2026-12-01): a Python str.replace whose needle was empty wrecked a test file."
proposal: "Replay only pairs whose old literal is a whole quoted string of at least 20 characters and whose new literal is not empty; read the diff of every file the replay touched before committing."
commands_verified: "git diff -U0 -- '*.test.ts' | grep '^-.*The Stormcallers'"
siblings_checked: "none: the target is a repo file, not a skill; no family applies (checked at the 2026-12-04 review)"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Toolkit.md: a scripted replacement takes only whole quoted strings of 20+ characters, never an empty needle; read the diff of every file it touched before committing."
---

**Another instance (PR #348, 2026-12-01):** the page worker's scripted edit called Python's `str.replace` with an empty
needle, which inserts the new text between every character, and wrecked a test file it then had to restore.
