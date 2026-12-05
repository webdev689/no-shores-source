---
id: 535
title: "A worker found no rewrap tool and wrote a scratch rewrapper that broke wikilinks: the long-line check names 'tools/rewrap', a folder, not tools/rewrap/rewrap.py"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["crates/xtask/src/checks/comments.rs"]
siblings_checked: "checked: the Toolkit (line 28) names tools/rewrap/rewrap.py rightly; the check's message (comments.rs:299) names only the folder"
area: "repo-checks"
date: 2026-12-02
session_context: "#335 S9 (notes): the vault's 120-column rule hit many rewritten notes; the worker reported the tool absent and rewrapped with a scratch script, which at first broke [[links]] across lines"
parked_until:
resolved: 2026-12-04
resolution: "Staged as a repo patch at skill-updates/2026-12-04/repo-patches/01-rewrap-command-named.patch: comments.rs too_wide names `cargo xtask repo | python3 -I tools/rewrap/rewrap.py` (12-04 review, pass 2)"
proposed_rule: "The long-line message names `python3 tools/rewrap/rewrap.py <file>` in full."
reference: "PR #335, ~/wt/reports/s9-notes.md OBSERVATIONS"
commands_verified: "ls tools/rewrap: rewrap.py test_rewrap.py; grep comments.rs:299: '(tools/rewrap does it without changing a word)'"
---
