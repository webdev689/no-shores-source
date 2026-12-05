---
id: 503
title: "Read-only reviewers on a pinned worktree could not run a test: the pin had no generated files or wasm, and the brief forbade cargo"
status: actioned
type: workflow
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: #462 (worker split cap) and the worktree-target entries concern writing workers; this is the read-only reviewer brief alone"
area: "reviewing"
date: 2026-12-04
session_context: "#365 second audit: reviewers were briefed read-only on an audit-pin worktree at 4e8c707a7 with cargo forbidden (to keep their builds out of the shared target). The pin lacked the schema, wasm and bake outputs, so the reviewers reported they could not run the tests that would show their findings. The controller then reproduced every finding with a failing test in the main checkout."
parked_until:
resolved: 2026-12-04
resolution: "#381 (4e368be0): kit/workers/page-worker-setup.sh hands a read-only reviewer the generated files, WebAssembly and fixtures of a built checkout (Toolkit.md:148-152; template:2-5)"
reference: "PR #365, commits 6618dc050 to c0286e02d"
commands_verified: "none run by the reviewers; findings reproduced by the controller's failing tests"
---
A reviewer brief that forbids building should hand the pin its generated files (copy the schema, wasm and bake outputs
from the controller's checkout, or point at them), or say plainly that findings come back traced only and the
controller reproduces them. Either keeps a reviewer from spending its turn finding out it cannot run a test. A Toolkit
change: the owner's to agree.
