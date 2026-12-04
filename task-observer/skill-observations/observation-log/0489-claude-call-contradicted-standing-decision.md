---
id: 489
title: "A Claude's call in a build plan contradicted a decision in force (a full bag refuses with nothing asking); a worker built it and removed the rule's machinery"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["CLAUDE.md", "bible/04-Procedures/Recording a Decision.md"]
siblings_checked: "checked: any plan whose CALLs touch a system with standing decisions (gear, quests, nodes); the same shape as 0488 (owner's words not read first) but here the missed words are an earlier decision note, not the current message."
area: "Claude's calls under full autonomy"
date: "2026-12-03"
session_context: "PR #369 life skills: the lead's plan wrote 'CALL gather allowed, full materials lost-not-paid' for a full stock; bible/05-Decisions/A Full Bag Still Gathers While Something Asks for It, and What It Cannot Hold Is Lost.md says 'with nothing asking, a full bag still refuses'. The room worker built the call and deleted the wants chain the decision relies on; caught only because the worker's report flagged the override."
commands_verified: "grep of bible/05-Decisions for 'full bag' found the note after the worker's report; the worker was sent back to restore it."
---

Under the owner's "full autonomy", the lead wrote Claude's calls for a whole system without first listing the
decisions in force that touch it. One call overrode an owner decision; a worker then removed the code the decision
needs as "unused".

Proposal: before writing a plan's calls, grep bible/05-Decisions for each system the plan touches (gear stock, nodes,
quests) and list each decision in force beside the calls; a call that changes one is a question for the owner, never
a call. Briefs to workers name those decisions as constraints.

Routed at the 2026-12-04 review: `skill:` read ["task-observer"], which does not perform this fix; the fix goes to `target_file:`.

Partly done by #381 (4e368be0) (2026-12-04 review): template:55-57 forbids overriding a decision; DECISION EDIT names edits under bible/05-Decisions (audit_checks.py:149-154); left: no step lists the decisions in force for a plan or brief, and nothing flags code that contradicts a decision without editing its note (`cargo xtask decisions` is still run by nothing)
