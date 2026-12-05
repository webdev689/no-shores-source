---
id: 537
title: "The performance probe takes port 5173 with no wait, so a sibling worker's preview server answers in its place"
status: superseded
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/webgpu-perf.cjs", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: webgpu-perf.cjs's port handling (grep 5173); webgpu-shot.cjs serves its own build"
area: "pictures"
date: 2026-12-02
session_context: "PR #349: worker phone-look ran webgpu-perf.cjs while phone-thumbs ran a preview server on the same machine."
parked_until:
resolved: 2026-12-04
resolution: "duplicate of 0339 and 0404 (12-04 review)"
proposed_rule: "webgpu-perf.cjs picks a free port (or refuses when 5173 is held by a server it did not start), so two workers never measure each other's build."
reference: "phone-look's OBSERVATIONS line, /root/wt/reports/phone-look.log line 301"
commands_verified: "grep -n 5173 tools/claude-toolkit/webgpu-perf.cjs"
---

What phone-look reported, besides the port: the repo's html check refuses CSS pseudo-elements, so a page's first-load
words went into the body's background SVG; a `vite build --outDir` resolves under `client/` and lint then scans the
dist (also in 0464); a module-level 3-minute timer kept `node --test` alive until it was `unref`'d.
