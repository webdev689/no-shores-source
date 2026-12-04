---
id: 464
title: "Phone-build workers each re-made the same touch picture driver and hit the same picture and build gaps"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/webgpu-shot.cjs", "bible/03-Code/Browser QA.md", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: webgpu-shot.cjs has no touch steps; Browser QA.md names no phone or touch picture; each worker copied the last one's target/webgpu-shot-touch.cjs"
area: "pictures"
date: 2026-12-02
session_context: "PR #349: workers phone-windows, phone-polish, phone-play, phone-screen and phone-edges pictured the game as a phone through private copies of a touch driver passed brief to brief."
parked_until:
resolved:
resolution:
proposed_rule: "The kit's picture driver takes touch steps (hasTouch, a lazily opened CDP session, tap, tapOn a node, drag, hold) and `&insets=`, documented in Browser QA.md, so no worker re-makes it."
reference: "PR #349, OBSERVATIONS lines of phone-polish, phone-play and phone-screen"
commands_verified: "the workers' reports name their copies: /root/wt/phone-polish/target/webgpu-shot-touch.cjs, phone-play's and phone-screen's"
---

What the workers reported:
- The driver's `press` clicks with a mouse, which a phone page ignores (phone-polish added `tapOn`).
- Its same-checkout check knows only `dist/`; a build elsewhere is refused (phone-play, phone-screen).
- `vite build` with the client as root writes into client/target, which lint then scans (phone-play).
- A sed that missed overwrote a picture: rename pictures with a checked script (phone-play; phone-edges lost v2 too).
- `&foes=` without a GPU kills the player within seconds (phone-polish).
- A `;` chain let a commit through after a failed check (phone-polish).
- WebFetch was denied for vendor docs, so WebKit's page could not be read (phone-screen, phone-edges).
- The layer rule (`cinema` may not import `player`) showed only at `cargo xtask repo` (phone-play).

Partly done by #382 (5a456230) (2026-12-04 review): its `;`-chain item: a commit after a `;`-joined check is refused (kit/hooks/rtk-guard.py:195-203); left (decisions 8, 13): touch steps and &insets= in webgpu-shot.cjs and Browser QA, the dist-only check, client/target lint, picture renames, &foes= without a GPU

Partly done by #382 (5a456230), #383 (01f26c43) (2026-12-04 review): done: touch, tap, scale (webgpu-shot.cjs:26-29,269,407-422,460-462), &insets= (Browser QA.md:82-85), dist refusal names its fix (webgpu-shot.cjs:80-87), eslint.config.js:37, ;-chain refused (#382); left: picture renames by a checked script, &foes= without a GPU.
