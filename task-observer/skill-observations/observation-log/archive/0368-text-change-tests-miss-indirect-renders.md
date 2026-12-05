---
id: 368
title: A wording change's tests were run by changed file only, missing tests that render the words through other files
date: 2026-11-29
status: actioned
area: testing
session_context: "The text pass shortened ~250 player-facing strings. Tests were run for each changed file and its own test; a reviewer then found 7 more test files failing (controls, islandPanel, questWatch, shipConsole, breachView, launcher, harbourPage), each rendering the words through another module. The whole client and server suite found the same."
proposal: "For a change to shown words, run the whole page suite (node --test client/** server/**) once, not only the changed files' tests: words travel through screens that import them."
commands_verified: "NODE_USE_ENV_PROXY=1 node --test --test-reporter=dot \"client/**/*.test.ts\" \"server/**/*.test.ts\""
resolved: 2026-12-04
resolution: "Toolkit.md:155-156 and brief template:88-89 grep a reworded line everywhere (12-04 review)"
siblings_checked: "none: the target is a repo file, not a skill; no family applies (checked at the 2026-12-04 review)"
---
