---
id: 577
title: "A GitHub Actions artifact download (the Freesound candidates) is refused until its own productionresultssaN.blob.core.windows.net host is allowed; each run can land on another N, so the environment grows one host per sound sheet"
status: open
type: kit-friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "bible/03-Code/Browser QA.md"]
siblings_checked: "checked — instance-specific to the Freesound sheet's download; no open entry names the artifact blob host"
area: "no-shores-source, sound sheet"
date: 2026-12-04
session_context: "Tenets revisit (PR #389): building the Dusk Daggers sound sheet from the freesound workflow's download."
parked_until:
resolved:
resolution:
---

## Issue

`gh api repos/<o>/<r>/actions/artifacts/<id>/zip` redirects to a signed URL on
`productionresultssa<N>.blob.core.windows.net`. The environment already allowed seven such hosts (sa0, 4, 11, 13, 15,
19, 30), each added by an earlier session for its own run; this run's was sa8, refused by the agent proxy until
another `update_environment` added it. Nothing in the notes says the host varies, so each sound sheet costs a refused
download, a diagnosis and an approval card.

## Proposed improvement

Say in the Toolkit's sound-sheet / Freesound line (or Browser QA) that the download's host is per-run, and that the
owner can allow the family once in Settings (a wildcard is a Settings decision, not the tool's). Until then, the
session adds the named host with `update_environment` on the first refusal, without a second diagnosis.
