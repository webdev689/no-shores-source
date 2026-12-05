---
id: 458
title: "rewrap.py reflows a whole paragraph to fix one long line, so a one-word note edit becomes a 13-line hunk that can meet an open PR's lines"
status: actioned
type: tool-clash
skill: []
proposes_skill: []
target_file: ["tools/rewrap/rewrap.py", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md says rewrap changes no word, only where lines break; it does not say how far a reflow reaches"
area: "notes"
date: 2026-12-01
session_context: "2026-12-01 audit of PR #350: a worker's mid-line edits left 150+ character lines; rewrap fixed them but reflowed whole paragraphs (Game.md 682-695 among them), with open drafts #335 and #348 editing nearby lines of the same notes."
parked_until:
resolved: 2026-12-04
resolution: "Staged as a repo patch at skill-updates/2026-12-04/repo-patches/01-rewrap-command-named.patch: Toolkit says the push flows through full lines, so wrap by hand in a note an open pull request edits; rewrap.py already stops at a line with room (12-04 review, pass 2)"
reference: "PR #350, commit b5b477861"
commands_verified: "none (reported by the worker; the reflowed hunk is in b5b477861's diff)"
---

**Issue:** Fixing one long line by reflowing its whole paragraph widens the hunk well past the words changed. In a
repo with several notes edited by open pull requests at once, a wider hunk is a wider chance of a merge conflict.

**Suggested improvement:** Have rewrap carry only the overflow forward, line by line, and stop once a line's end
matches the original again; or say in Toolkit to wrap a long line by hand when an open pull request edits the note.

**Principle:** A formatter run for one line should touch as few lines as the fix needs, when others edit the same
file in parallel.
