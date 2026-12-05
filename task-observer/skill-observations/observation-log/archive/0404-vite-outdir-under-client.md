---
id: 404
title: "A development build for the picture driver lands under client/ with a relative --outDir, and the driver refuses any build not in the repo's dist/"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Browser QA.md"]
siblings_checked: "checked: Browser QA's Serving line says `npm run build` then preview; the Performance and Freeze probes say `--outDir <dist>` without saying Vite's root is client/"
area: "browser-qa"
date: 2026-11-30
session_context: "NODE_ENV=development npx vite build --outDir target/qa-dist wrote client/target/qa-dist (Vite's root is client/); webgpu-shot.cjs then refused the preview as 'another checkout' since servesThisCheckout looks for <top>/dist/assets/<script>; a fresh container also lacked client/public/*.wasm, so the page failed on the wasm magic word until `npm run -s wasm` (2 min)."
parked_until:
proposed_rule: "Browser QA's Serving line: build with `--outDir $PWD/dist` (absolute: Vite's root is client/), and in a fresh container run `npm run -s wasm` first; the driver checks the build is in the repo's own dist/."
reference: "PR #304"
commands_verified: "rebuild into $PWD/dist after npm run -s wasm; webgpu-shot.cjs noGpu plan ran the held leave to the island's tiles"
resolved: 2026-12-04
resolution: "#383 (01f26c43): webgpu-shot.cjs:80-87 refusal names the dist path looked for and the absolute --outDir fix; Browser QA.md:43-47 run fixtures (wasm included, package.json:18) then build into \"$PWD/dist\"; eslint.config.js:37 ignores **/target/**."
---
