---
id: 393
title: "The protocol crate will not compile in a fresh worktree or after a merge of main until npm ci and the schema/fixtures step regenerate it"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/brief-common-template.md"]
siblings_checked: "checked: the template asks for npm ci once, not fixtures after a merge"
area: "workers"
date: 2026-11-29
session_context: "foes-answer audit round; life-skills build session 2026-12-03 (Explore nodes worker)"
parked_until:
proposed_rule: "Briefs that merge main say: run npm run -s fixtures before any cargo test."
reference: "foes-answer report, rounds 2 and 3, 2026-11-29"
commands_verified: "worker's own report"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Brief template: fixtures before any test."
---

## Instance 2026-12-03 (life-skills build, Explore nodes worker)

A fresh Agent isolation worktree had no node_modules and no generated message file: `cargo check` on anything that
depends on `protocol` failed until the worker ran `npm ci` and `npm run -s schema`. The lead's next brief (ponds) put
both steps first. Same finding: the generated protocol needs an npm step that briefs do not name.

Partly done by #382 (5a456230) (2026-12-04 review): crates/protocol/build.rs:7-10 stops the build naming `npm ci && npm run -s schema`; Testing.md:54 says fixtures "before any test"; left: kit/workers/brief-common-template.md:81 still says fixtures only "before the page's or server's tests"
