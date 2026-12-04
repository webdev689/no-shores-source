---
id: 426
title: "forge_publish.py pull reads the checkout's own manifest, so tables pulled on a feature branch predate main's and a stage built on them drops main's newer entries"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/forge_publish.py", "bible/02-Systems/Sprite Forge.md"]
siblings_checked: "checked: add() reads the same checkout manifest for the index, so a stage mixed main's index with a branch's older looks table"
area: "forge publish"
date: 2026-11-30
session_context: "PR 315: tables pulled while PR 299's branch was checked out; main had since published the whistle move; the first stage's index came from main but its looks table from the older pull. Caught by comparing the staged index's new pictures with the Lattice's own before any upload; re-pulled on main and redone."
parked_until:
proposed_rule: "add (or pull) refuses when content/forge/renders.json differs from origin/main's, naming the commit to pull on."
reference: "PR 315"
commands_verified: "staged index had 1,948 non-Lattice new pictures (run); after re-pull on main, every added picture was the Lattice's (run)"
resolved: 2026-12-04
resolution: "#385 (f69164ca): forge_publish.py pull records the whole manifest's hash; add publishes only over that manifest and refuses otherwise, naming main's commit to merge and pull on, and the pictures a merge kept out (Sprite Forge.md:243-248); tests test_a_manifest_naming_the_same_index_but_other_tables_is_refused and test_a_merge_that_kept_the_branchs_manifest_is_refused_naming_what_it_lacks."
---

**Issue:** pull and add each read content/forge/renders.json from whatever is checked out. Pulled on a feature branch, the tables are that branch's; staged later on main, the index is main's but the looks table is the branch's, and the upload would drop main's newer looks entries.

**Suggested improvement:** add checks that the tables it writes came from the manifest it reads (record the manifest's index key at pull, compare at add), or refuses when the checkout's manifest is not origin/main's.

**Principle:** a two-step publish that reads shared state at each step should pin the state the first step read and refuse when the second step sees another.
