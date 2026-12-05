---
id: 586
title: "A before/after perf comparison needs main built beside the branch; a worktree of main will not build until the ignored generated/ and client/public are brought in"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/webgpu-perf.cjs", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: #393 and #453 are the protocol crate and webgpu-shot's dist in a worktree; this is the client build of a baseline for the perf probe, which neither covers"
area: "performance"
date: 2026-12-05
session_context: "Hitching fix (PR #391): the probe's hub window looked 3x worse than an earlier run, so main was built to compare. git worktree add of HEAD, node_modules linked: vite build failed on generated/messages/ts/*.ts; copying generated/ and linking client/public made it build; main showed the same numbers, so the 'regression' was run-to-run load timing."
parked_until:
resolved:
resolution:
reference: "PR #391"
commands_verified: "git worktree add --detach <dir> HEAD; ln -s node_modules; cp -r generated; ln -s client/public; NODE_ENV=development npx vite build --minify false --outDir <dist> (exit 0)"
---
The probe's header says compare builds by several runs or by allocation profile, but not how to get the other build.
Proposal: a kit script (perf-baseline.sh <ref> <dist>) that makes the worktree, brings in generated/ and
client/public, builds, and removes the worktree; Toolkit.md's probe row points to it.
