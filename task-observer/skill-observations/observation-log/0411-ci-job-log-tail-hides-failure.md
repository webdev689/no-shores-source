---
id: 411
title: "The GitHub MCP job log keeps only its last 5000 lines, so a node --test failure early in the page check is out of reach"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "none: no family; the sibling readers of CI are the GitHub MCP tools alone in a cloud session"
area: "no-shores-source, reading a failed CI run"
date: 2026-11-30
session_context: "PR #301's check (page) failed with one of 6381 TypeScript tests; the TAP summary at the log's end names no test, and its `not ok 5571` sat at line ~33957 of 39060."
parked_until:
reference:
commands_verified: "mcp__github__get_job_logs tail_lines 150 and 40000 (run: both returned at most the last 5000 lines, from test 5586 on); gh api repos/webdev689/no-shores-source/actions/jobs/141600044195/logs (run by a sub-agent: the whole log, the failure found)"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Toolkit.md: a whole job log with gh api .../jobs/<id>/logs > file, then grep (the summary may name no test)."
---

**Issue:** Toolkit.md says to read every failed run you caused, and the cloud session's GitHub rules point at the
MCP tools. `get_job_logs` with `return_content` caps at the last 5000 lines whatever `tail_lines` asks, and its signed
blob URL is refused by the egress proxy (403). The page check prints every one of its 6000-odd tests, so a failing
test before the last ~5000 lines is invisible; the summary says only "fail 1". A read-only
`gh api repos/<owner>/<repo>/actions/jobs/<id>/logs` returned the whole log.

**Suggested improvement:** Toolkit.md's CI line: read a failed job whole with `gh api .../actions/jobs/<id>/logs >
<file>` and `grep -n '^not ok'` it; `get_job_logs` only for a short job. (Check first that the bash guard's gh rule,
which refuses polling CI with gh, lets a one-off log read through: it did here.)

**Principle:** A log tool that truncates from the front hides exactly the failures a long test run prints first;
for a run whose summary names no failure, fetch the whole log before searching it.
