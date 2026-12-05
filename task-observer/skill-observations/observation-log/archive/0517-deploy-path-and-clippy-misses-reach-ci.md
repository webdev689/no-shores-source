---
id: 517
title: "Fragment: the fourth instance of 0413 (deploy-path tests and clippy miss CI)"
status: superseded
type: internal
skill: []
proposes_skill: []
target_file: []
siblings_checked: "none: a fragment of 0413"
area: "log repair"
date: 2026-12-04
session_context: "A save on 11-30 (60f7cafe) wrote this paragraph alone at 0406 after the full entry moved to 0413; renamed 0434 since"
parked_until:
resolved: 2026-12-04
resolution: "folded into 0413 (12-04 review)"
reference: "origin/toolkit-data cc2cc6f9, 60f7cafe, 4eae5fdd"
commands_verified: none
---

**Fourth instance, a worker's:** the vaults worker made a candle-bearing table unbreakable, which changes the room's
dungeon door's answer, and re-ran only `cargo test -p room` after that round; room-wasm's
`the_agreed_dungeons_read_as_the_bytes_the_browser_checks` (pinned in content/fingerprints.txt) failed on the
controller's merged tree. A change under crates/room or crates/dungeon reaches the room-wasm and browser agreement
pins: the brief's "tests that pin code you change are yours" names them, but nothing runs them.
