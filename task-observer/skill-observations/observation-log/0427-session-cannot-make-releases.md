---
id: 427
title: "A cloud session may not create GitHub releases, and may not download Actions artifacts here, so a mirror render's hand-off runs through releases its own workflows make"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "bible/02-Systems/Sprite Forge.md"]
siblings_checked: "checked: Sprite Forge note now says stage.yml packs a stage branch; Toolkit has no line on the release or artifact limits"
area: "forge mirror"
date: 2026-11-30
session_context: "PR 315: artifact zips redirect to a blob host the network refuses; release assets download fine; POST releases answered 'not permitted for this session type'. The mirror's lattice.yml and stage.yml make the releases with their own token."
parked_until:
resolved:
resolution:
proposed_rule: "Toolkit: run outputs come back to a cloud session as release assets made by the run's own workflow; a stage goes up as a stage-<hex> branch that the mirror's stage.yml packs."
reference: "PR 315; mirror workflows lattice.yml, stage.yml"
commands_verified: "gh api .../artifacts/<id>/zip refused by the proxy (run); gh api -X POST .../releases refused 403 (run); release asset curl download ok (run)"
---

**Issue:** the two usual ways to move a render's results between a cloud session and GitHub are closed here: Actions artifacts download from a refused host, and the session's token may not create releases.

**Suggested improvement:** say so in the Toolkit note beside the mirror line, so the next render plans for it from the start.

**Principle:** record a platform limit where the next plan is made, not only where it was hit.

Partly done by #385 (f69164ca) (2026-12-04 review): Sprite Forge.md:294-301 and Toolkit.md:196 say a session cannot make a release and the mirror's stage.yml makes it from a stage-<hex> branch. Left: the mirror's redraw.yml (C18) needs webdev689/no-shores-forge attached to a session.
