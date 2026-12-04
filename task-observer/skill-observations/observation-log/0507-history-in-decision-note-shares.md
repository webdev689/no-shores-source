---
id: 507
title: "The lead wrote history into a decision note's table (shares 'from above 90', 'the brief's 0.5 m', 'at 0.5 m none did') though CLAUDE.md says history goes in the pull request, never the bible"
status: actioned
type: rule-violation
skill: []
proposes_skill: []
target_file: ["CLAUDE.md", "tools/claude-toolkit"]
siblings_checked: "checked: 0457 (hand-off keeps merged write-ups) is history kept in the hand-off, a different note and rule; no other open entry names history in the bible; instance-specific to bible edits made while restating test shares"
area: "no-shores-source, bible decision notes"
date: 2026-12-04
session_context: "#368 vast dungeons: when the chambers merge lowered the alcove, collapse, mural and relic shares, the lead recorded each old and new value in 'The Vast Dungeons as Claude Builds Them.md' ('What it costs the rest' row) and kept a worker's 'the brief's 0.5 m' in the chapel row; the final audit found them; removed on branch ccr-4ee1b4d3-7gqppx."
parked_until:
proposed_rule: "A structural check, owner's agreement needed as a new check: cargo xtask repo flags added bible lines matching history shapes ('from above N', '(from N)', 'the brief', 'no longer', 'used to', 'previously'), so the slip is refused before a push rather than found in an audit."
reference: "branch ccr-4ee1b4d3-7gqppx"
commands_verified: "git diff origin/main...HEAD -- bible/ | grep -nE 'from above|the brief|no longer|used to|previously'"
resolved: 2026-12-04
resolution: "#387 (e1403bbe): crates/xtask/src/checks/note_history.rs refuses a bible line in history's shapes (from above N, (from N), the brief's N, previously); a > quote and quoted words are let be (Checks.md 'note history')."
---

The rule was written down and loaded (CLAUDE.md, "Porting and pull requests"); nothing checked it. The slip came while
restating numbers a test had just changed, the moment the old value is freshest in mind, so a reminder at that point
would not have helped: only a check on the diff would.
