---
id: 574
title: "A controller's unquoted heredoc (<<EOF, to expand one variable) ran every backtick span in the text as a command while writing a worker's inbox"
status: open
type: own-slip
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/hooks/rtk-guard.py", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the commit-msg advice already says <<'EOF' for commit bodies; no open entry names an unquoted heredoc"
area: "no-shores-source, kit"
date: 2026-12-04
session_context: "Observations review apply phase, writing kit-forge's round-2 inbox section (pending-observations session)."
parked_until:
resolved:
resolution:
---

## Issue

To put the scratch path in through `$S`, I wrote the inbox section with `cat >> inbox <<EOF` (unquoted). The text
quoted code in backticks: `mains == manifest`, `timeout-minutes`, `path in files`, `git rev-parse --local-env-vars`,
`python3 -I tools/test_forge_publish.py DarkStrip`. bash ran each one as a command substitution. This time it did no
harm: three "command not found", a test file missing in the main checkout, and the var list written into the text. But
it garbled the inbox a resumed worker was about to read, and a quoted `git ...` or `rm ...` would have run for real. I
rewrote the section with `<<'EOF'` and a literal path.

## Proposed rule

A barrier, since the slip costs nothing to make and the text it runs is never meant as a command: the Bash guard
refuses an unquoted heredoc (`<<EOF`, `<<-EOF`) whose body holds a backtick or `$(`, and says to quote the delimiter
(`<<'EOF'`) and write any variable's value in literally.
