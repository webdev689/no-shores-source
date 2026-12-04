---
id: 424
title: "A patch notes title written on its own line under the heading is ignored; the launcher shows the PR title cut at 80"
status: open
type: internal
skill: []
proposes_skill: []
target_file: [".github/pull_request_template.md"]
siblings_checked: "checked: bible/04-Procedures/Making a Change.md already says `## Patch notes: <title>`; only the template's comment is ambiguous"
area: "pull request patch notes"
date: 2026-11-30
session_context: "PR #306 before its merge: the site's parser (site/patchNotes.ts) run on the body showed a 'Patch notes: <title>' line under '## Patch notes' is not read as the title; #308, merged, has the same form, so its launcher title is its PR title cut at 80 characters."
parked_until:
resolved:
resolution:
reference: "PR #306 and PR #308 bodies"
commands_verified: "node site/patchNotes.ts < pulls.json (one pull, the body as written): title fell back to the PR title cut at 80; with '## Patch notes: <title>' the title read; run"
---

**Issue:** The template's comment says "a title after \"Patch notes:\"", which reads as a line of its own; the parser
takes a title only on the heading line. Two sessions in a row wrote it on its own line.

**Suggested improvement:** Make the template's heading line itself show the form, e.g. `## Patch notes: <title, or
leave off the colon to use the pull request's>`, or have `cargo xtask repo`'s PR check (if one exists) or the site's
parser warn on a 'Patch notes:' line under the heading. A new check needs the owner's agreement.

**Principle:** A format a parser enforces belongs in the template as an example of the exact line, not described in a
comment.

2026-12-04 (PR #365, fourth audit, second occurrence): the body's `## Patch notes` had no `: <title>` and three items wrapped onto a second line; `site/patchNotes.ts` keeps only list-marked lines, so the launcher would have shown three items cut mid-sentence and the 117-character PR title cut at 80. Found by a read-only reviewer, checked with `noteOf` on the body, fixed by rewriting the section (one line an item, a title). Second occurrence: the barrier is a check that parses the PR's patch notes before a merge (a wrapped item or a missing title refused), not clearer wording; a new check needs the owner's agreement.
