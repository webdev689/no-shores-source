---
id: 549
title: "The dungeon picture plan has no great-space or Elite Dungeon view, its stand ends a run on failure, its eyes land in solids, and no rules door gives spans to compare"
status: open
skill: []
target_file: ["tools/claude-toolkit/dungeon-plan.ts", "crates/room-wasm"]
siblings_checked: checked — instance-specific, no propagation
session_context: "No Shores session 2026-12-03 (vast dungeons, page worker's report on drawing great spaces) Again 2026-12-04 (#368 picture worker): wrote its own Elite Dungeon plan writer (make-plan.ts) in the scratchpad."
---

**Issue.** The page worker drawing great spaces had to trim the dungeon picture plan by hand: its "gallery over its
hall" view takes the first open-air cell it finds, which may be a space or a gallery, and no view aims at a great
space from its landings. It also found no room-wasm door for `Dungeon::spans` or ceilings, so the page's ceilings
could be checked against the rules only through the ground and the pinned hash.

**Proposed.** Give the picture plan a view per great space (from each landing, over the drop, from the floor up),
chosen by `spaces` in the layout JSON, so later workers picture spaces without hand edits. Add a small room-wasm
export of the rules' spans so a page-versus-rules test of ceilings is possible.

**More from the #368 picture worker (2026-12-04):** `dungeon-plan.ts` pictures only a patrol's run, which lays no
arenas, so an Elite Dungeon's spaces, chambers, collapses and arenas needed a plan writer of its own (`make-plan.ts`
in the scratchpad, by place, from the layout). Its stand throws when the body never stands, ending the whole run.
Eyes placed by rule often land in a solid (a pier, an engine, a city building) and fill the frame: checking each eye
against the layout's boxes would save the retakes. Browser QA.md's 'a frame takes some 20 s' is stale: 2.5 s idle,
about 5 s beside a build.

Partly done by #383 (01f26c43) (2026-12-04 review): done: each great space from a landing and its hall (dungeon-plan.ts:195-234), a body that never stands skips its view (:70-85), frame time fixed (Browser QA.md:212-213); left: an Elite Dungeon plan, a room-wasm spans export, eyes checked against solids.
