---
id: 376
title: "A worker-event test passed on the buggy code: Node's EventTarget keeps a stop across two dispatches of one event, where Chromium forgets it"
status: actioned
type: open-source
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Testing.md"]
siblings_checked: "checked: pageAway.test.ts already models the cancelBubble case the same way; no observation names stopImmediatePropagation"
area: "tests"
date: 2026-11-29
session_context: "Codebase audit: the fix for a window-aimed event stopped at once (pageAway.ts) got a test that passed with the old rule too. Node does not clear an Event's stop-immediate flag after dispatchEvent, so the second (bubble) dispatch ran no listeners either way. The test now stubs stopImmediatePropagation during the dispatch, as the file's cancelBubble case does."
parked_until:
resolved: 2026-12-04
resolution: "pageAway.test.ts:132 stubs the stop as Chromium forgets it (12-04 review)"
reference: "client/src/thread/pageAway.test.ts"
commands_verified: "run: node --test client/src/thread/pageAway.test.ts failed on the old rule only once the stub was in"
---
