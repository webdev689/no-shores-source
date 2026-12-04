---
id: 569
title: "Carrier for 0424's remainder: a merge-time check that a pull request's patch notes parse as the launcher shows them"
status: open
type: internal
skill: []
proposes_skill: []
target_file: [".github/pull_request_template.md", "crates/xtask/src/checks"]
siblings_checked: "checked: the target is the PR template and the repo checks, not a skill; no family applies"
area: "pull request patch notes"
date: 2026-12-04
session_context: "PR #380's session, the review's second pass: patch 04 covers 0424's template half; the check half is a new check, which needs the owner's yes."
parked_until:
resolved:
resolution:
reference: "skill-updates/2026-12-04/repo-patches/04-pr-template-patch-notes-title.patch; observation 0424"
commands_verified: "none"
---
**Issue:** 0424 asks for two things: the template showing the exact `## Patch notes: <title>` line, and a check that
refuses a pull request whose patch notes the launcher would show wrongly (a title on its own line, one item split over
two lines). Patch 04 does the first; the second is a new check, and a new check needs the owner's agreement.

**Suggested improvement:** Once the owner agrees, a check at merge time parses each pull request's patch notes with
`site/patchNotes.ts`'s reading and refuses a body it reads wrongly.

**Principle:** Where a format is read by a program, check it with that program's reading, not by eye.
