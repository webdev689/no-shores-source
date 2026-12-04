---
id: 553
title: "rewrap.py works only on piped `cargo xtask repo` output; a plain textwrap breaks wikilinks"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/rewrap/rewrap.py"]
siblings_checked: "checked: the vault check caught the broken links"
area: "notes"
date: 2026-12-03
session_context: "Underbough workers wrapped long lines: rewrap.py has no file argument, and a Python textwrap broke [[wikilinks]] across lines before the vault check caught it."
parked_until:
resolved: 2026-12-04
resolution: "Staged as a repo patch at skill-updates/2026-12-04/repo-patches/01-rewrap-command-named.patch: the check names the pipe, rewrap.py refuses file names with its usage, Toolkit says a plain textwrap breaks wiki links (12-04 review, pass 2)"
proposed_rule: "Wrap only with `cargo xtask repo 2>&1 | python3 -I tools/rewrap/rewrap.py`, never textwrap."
reference: "tools/rewrap/rewrap.py"
commands_verified: "cargo xtask repo 2>&1 | python3 -I tools/rewrap/rewrap.py"
---
