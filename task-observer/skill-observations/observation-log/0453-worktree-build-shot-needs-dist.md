---
id: 453
title: "webgpu-shot.cjs refuses a worktree's preview build unless it sits in that worktree's own dist; Browser QA does not say so"
status: superseded
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Browser QA.md"]
siblings_checked: "checked: Browser QA says 'Capture a built page, npm run build then npx vite preview' and that the driver refuses a server serving another checkout; it does not say the check is that the page's script exists under <checkout>/dist, nor that a worktree needs generated/ and client/public/*.wasm copied in before it builds"
area: "browser-qa"
date: 2026-12-01
session_context: "Pictures of the roaming Animas on the Test Ground from a scratch worktree (target/qa-wt, a QA hook added, never committed): the build went to target/qa-dist and the driver refused it; a dist symlink in the worktree let it through. The worktree's build first failed for want of generated/messages."
parked_until:
resolved: 2026-12-04
resolution: "duplicate of 0404 (12-04 review)"
proposed_rule: "To picture a scratch worktree: copy generated/ and client/public/*.wasm into it, link node_modules, build with --outDir <worktree>/dist (or link dist there), serve that dist, and run the worktree's own driver."
reference: "PR #348"
commands_verified: "servesThisCheckout in tools/claude-toolkit/webgpu-shot.cjs: existsSync(join(top, 'dist', script)); with dist linked the driver no longer refused the server"
---
