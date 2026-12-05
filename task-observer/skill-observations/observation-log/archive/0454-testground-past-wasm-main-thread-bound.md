---
id: 454
title: "The Test Ground cannot load under the picture driver: the room module (8.43 MB on main) is past Chromium's 8 MiB bound on WebAssembly.Instance on a page's main thread"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/webgpu-shot.cjs", "bible/03-Code/Browser QA.md"]
siblings_checked: "checked: Browser QA and the driver's header name no such bound; the game page is unaffected (its rules start in gameWorker); the Test Ground starts startCombatRules on the page (client/src/testground/testgroundMain.ts)"
area: "browser-qa"
date: 2026-12-01
session_context: "Pictures of the roaming Animas (#348): the first run drew no frame in 10 minutes and printed no error; a probe of document.body showed Chromium's 'WebAssembly.Instance is disallowed on the main thread, if the buffer size is larger than 8MB'. main's room_wasm.wasm built at 8,431,259 bytes. A scratch copy of the driver with --enable-features=WebAssemblyUnlimitedSyncCompilation drew the Test Ground at about 6 frames a second."
parked_until:
proposed_rule: "Either instantiate the room module with WebAssembly.instantiate on the Test Ground's page (the real fix, which also serves desktop Chrome), or give the driver the flag; and have the driver print document.body's text when no frame is drawn, as the page writes its stop there."
reference: "PR #348; bible/Hand-off.md Next"
commands_verified: "stat of main's target/wasm32-unknown-unknown/release/room_wasm.wasm: 8431259; probe eval: body text as quoted, frames 0; with the flag: frames 384 after 40 s"
resolved: 2026-12-04
resolution: "#383 (01f26c43): webgpu-shot.cjs:343-351,356 a frames wait that fails prints the page's own text (document.body); the real fix, async instantiate, was already at testgroundMain.ts:105."
---
