---
id: 519
date: 2026-12-01
status: actioned
kind: rule-miss
skill: []
target_file: ["CLAUDE.md", "bible/02-Systems/Sprite Forge.md"]
siblings_checked: "none: the target is a repo file, not a skill; no family applies (checked at the 2026-12-04 review)"
resolved: 2026-12-04
resolution: "#385 (f69164ca): pre-push refuses a push to a branch other than main that changes a render request, naming the runner, the jobs and their most minutes; ALLOW_RENDER=1 with the owner's yes (pre-push:7, :214); test push-render-test.sh."
---
# A render question named the drawing, not where it runs

What happened: the owner said yes to "draw the Lattice armour in the 28 missing moves and publish". The session then
pushed tools/forge/figures-request.txt, which started a figures run on GitHub's runners (56 jobs). The decision
"Heavy Renders Run on the Owner's PC, Not on Actions" says a session asks before starting a render on GitHub's
runners; the question asked never named where it would run. Noticed when reading Sprite Forge.md's figures section;
the run was cancelled about 20 s into each job (58 short jobs). The hand-off also called the repository public; it is
private, so Actions minutes count.

Proposed rule change: before any push that changes a render request file (figures-request.txt, lattice
render-request.txt, modules/ships requests) or a hand dispatch, the session's question names where it runs (the
owner's PC, the public forge mirror, or GitHub's runners with an estimate of minutes). A pre-push guard could refuse a
change to a render request file unless ALLOW_RENDER=1 is set, as ALLOW_PUBLISH guards publishing.

Routed at the 2026-12-04 review: `skill:` read sprite-forge / CLAUDE.md "Musts", which does not perform this fix; the fix goes to `target_file:`.
