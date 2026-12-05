---
id: 505
title: "Built four Test Ground modules on imports the layers check forbids; found only at cargo xtask repo, then the owner had to be asked"
status: actioned
type: missing-step
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: no family; applies to any change wiring code across client/src folders"
area: "client layers"
date: 2026-12-04
session_context: "PR #369, Test Ground course: courseSkills/courseLooks/courseShown/skillsPanel imported client/src/game, which crates/xtask/src/checks/layers.rs forbids the testground layer; tsc and eslint passed, cargo xtask repo reported 16 problems. A layer permission is an owner decision (The Cinema May Import the Sky Layer), so the owner was asked after the code was written."
parked_until:
reference: "PR #369; bible/05-Decisions/The Test Ground May Use the Game's Code.md"
commands_verified: "cargo xtask repo: 16 [layers] problems, then none after the owner's yes"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Code Map.md: read LAYERS before planning an import, and ask the owner."
---
**Issue:** Whether one client folder may import another is a check the type checker and the linter do not see, and
loosening it needs the owner. Planning a cross-folder wiring without reading `LAYERS` first risks building on an
answer not yet given.

**Proposed fix:** before planning code that imports across `client/src/<folder>`s, read the folder's row in
`crates/xtask/src/checks/layers.rs` (or run `cargo xtask repo` on a one-line stub) and, if it forbids the import, ask
the owner before writing the code.
