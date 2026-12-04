---
id: 403
title: "Overlook's hub never reports drawn whole headless, and SwiftShader frames take 12-15 s"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Browser QA.md", "client/src/nature/field.ts"]
siblings_checked: "family: the three workers that pictured headless this session (decorating, hidden-vault, textures). Two hit the hub's wait (decorating's door, textures' street); the dungeons drew whole. All three timed frames at 12-20 s at 1280x720."
area: "no-shores-source, headless pictures"
date: "2026-11-30"
session_context: "Picturing an Overlook home door and the city's stalls: the frame waits on 'plants' forever (NatureField.update reports waiting every frame), so the city's ranges never draw and no stand-in names them."
commands_verified: "decorating worker's probe: every frame [shown, settled=false, ['plants']] for 3+ minutes (reported, not rerun here)"
---

Proposals: find why the plants' scatter never settles headless (the worker guessed the cursor restarts on each
ground.version change; unchecked), and name a missing city in the not-drawn-whole report. Browser QA.md could advise
small frames (e.g. 640x360) and 3 frames of wait, since a 40-frame wait at 1280x720 costs about 10 minutes. Also:
dungeonBreakables.test.ts needs target/protocol/room-numbers.json, which `cargo test -p room page_numbers` writes and
`npm run -s fixtures` does not; and `vite preview` under a default background limit was killed mid-run, leaving
pictures of the old page.

Partly done by #382 (5a456230) (2026-12-04 review): its fixtures point: package.json:18 now runs the room's written_for tests, which write room-numbers.json; left (decision 8): why the plants never settle headless, naming the missing city, small-frame advice, vite preview's background limit

Partly done by #382 (5a456230), #383 (01f26c43) (2026-12-04 review): done: small-frame advice Browser QA.md:74-75, warnings printed (webgpu-shot.cjs:270-276), fixtures write room-numbers (package.json:18, #382); left: why the plants never settle headless, a not-whole line naming what is missing, vite preview's background limit.
