---
id: 433
title: "Fragment: controller-fixtures-miss-room-numbers"
status: superseded
type: internal
skill: []
proposes_skill: []
target_file: []
siblings_checked: "none: a fragment of another entry"
area: "log repair"
date: 2026-12-04
session_context: "Header added by the 12-04 review; the file held only an appended instance"
parked_until:
resolved: 2026-12-04
resolution: "a second instance of 0412; its text folded into 0412 (12-04 review)"
reference:
commands_verified: none
---

**Second instance, same session:** after merging a worker whose fix changed gear's `settle_words`, the controller's
checkout ran `server/dwellingHost.test.ts` on its old `target/` WebAssembly room and the new refund test failed
(1 of 13); `npm run -s fixtures` rebuilt it and all 13 passed. Any merge that touches `crates/` needs the fixtures
rebuilt in the controller's checkout before its page or server tests mean anything.
