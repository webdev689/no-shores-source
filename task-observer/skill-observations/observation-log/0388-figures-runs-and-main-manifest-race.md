---
id: 388
status: actioned
type: tool-clash
skill: []
proposes_skill: []
target_file: ["bible/02-Systems/Sprite Forge.md", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: lattice.yml has publish-from; figures.yml lacked it and a sets filter"
area: "forge-publish"
date: 2026-11-29
session_context: "A 120-move cloak redraw planned 762 jobs (over GitHub's 256 cap); runs took 20 job slots and starved other PRs' CI for 2 h; main's forge run published a new index meanwhile, so the branch's manifest conflicted and neither index held both. Fixed in #280: figures.yml takes a sets line and a publish-from mode laying earlier runs over main's tables."
parked_until:
reference: "PR #280"
commands_verified: "forge_publish.py jobs <moves> wardrobe → 240 jobs; figures run 46215911990 (publish-from) kept main's 435 pictures and every new strip"
resolved: 2026-12-04
resolution: "#385 (f69164ca): Sprite Forge.md:305-308: one publishing run at a time, main merged before the chain, the Lattice's publish-from starts from main's manifest; add refuses a manifest not the one pulled, naming main's commit (:243-248)."
---
A redraw longer than one forge run should end with a publish-from over main's manifest, not by committing each run's
own manifest. Proposed: Toolkit.md's Heavy renders row says so, and that a big figures run holds every Actions slot.
