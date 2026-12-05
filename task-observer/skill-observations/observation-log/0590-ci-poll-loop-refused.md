---
id: 590
title: "Wrote a gh check-runs poll loop to wait for CI; the kit's Bash guard refused it (subscribe and end the turn instead)"
status: open
type: rule-violation
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the guard already blocks it structurally; the slip came from a compaction summary that said to wait with a background until-loop, so the summary carried the wrong recipe forward — instance-specific, no propagation"
area: "ci-waiting"
date: 2026-12-05
session_context: "PR #391 session after compaction. The summary's pending tasks said 'wait for CI on the head with a background until-loop'; the guard refused it ('do not poll CI with gh in a cloud session ... subscribe to the pull request's activity and end the turn'). Also seen: a merge with --no-edit was refused by commit-msg (trailers needed); both guards fired as designed."
parked_until:
resolved:
resolution:
reference: "PR #391"
commands_verified: "kit Bash guard refusal text, this session"
---
The protection held (a hook refused the call), so no new barrier is needed. The gap is upstream: a compaction summary
wrote a poll loop into its next steps, and the agent followed it. Proposal: Toolkit.md's CI section names
subscribe_pr_activity as the only way to wait, so a summary drawn from it carries the right recipe.
