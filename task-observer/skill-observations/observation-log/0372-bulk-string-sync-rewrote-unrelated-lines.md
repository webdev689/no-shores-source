---
id: 372
title: A bulk sync of old to new strings rewrote unrelated lines through short or empty pairs
date: 2026-11-29
status: open
area: editing
session_context: "The text pass logged each edit as (old literal, new literal) and replayed the log over tests and notes. A removed doc comment logged 'The Stormcallers' -> '' and stripped the name from five test files' comments and an assertion; 'Your character' -> 'Character' and 'with the bonus' -> 'with bonus' rewrote prose in two system notes that quoted other lines. Each was caught by a diff read or a failing test and reverted."
proposal: "Replay only pairs whose old literal is a whole quoted string of at least 20 characters and whose new literal is not empty; read the diff of every file the replay touched before committing."
commands_verified: "git diff -U0 -- '*.test.ts' | grep '^-.*The Stormcallers'"
---
