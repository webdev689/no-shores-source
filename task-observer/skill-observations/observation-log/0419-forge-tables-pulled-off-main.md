---
id: 419
title: "forge_publish.py pull reads the checkout's own manifest, so tables pulled on a feature branch predate main's and a stage built on them drops main's newer entries"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["tools/forge_publish.py", "bible/02-Systems/Sprite Forge.md"]
siblings_checked: "checked: add() reads the same checkout manifest for the index, so a stage mixed main's index with a branch's older looks table"
area: "forge publish"
date: 2026-11-30
session_context: "PR 315: tables pulled while PR 299's branch was checked out; main had since published the whistle move; the first stage's index came from main but its looks table from the older pull. Caught by comparing the staged index's new pictures with the Lattice's own before any upload; re-pulled on main and redone."
parked_until:
resolved:
resolution:
proposed_rule: "add (or pull) refuses when content/forge/renders.json differs from origin/main's, naming the commit to pull on."
reference: "PR 315"
commands_verified: "staged index had 1,948 non-Lattice new pictures (run); after re-pull on main, every added picture was the Lattice's (run)"
---

**Issue:** pull and add each read content/forge/renders.json from whatever is checked out. Pulled on a feature branch, the tables are that branch's; staged later on main, the index is main's but the looks table is the branch's, and the upload would drop main's newer looks entries.

**Suggested improvement:** add checks that the tables it writes came from the manifest it reads (record the manifest's index key at pull, compare at add), or refuses when the checkout's manifest is not origin/main's.

**Principle:** a two-step publish that reads shared state at each step should pin the state the first step read and refuse when the second step sees another.
