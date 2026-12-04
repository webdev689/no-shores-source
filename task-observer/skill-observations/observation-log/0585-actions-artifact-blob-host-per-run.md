---
id: 585
title: "Each GitHub Actions artifact download is refused until its own productionresultssaN host is allowed: sa8, then sa14 in one session for one sound change; restates 0373, 0437 (both actioned, still recurring), 0449, 0567"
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

## Second instance, same session, and the restatements

The publish run for the owner's Dusk Daggers picks (run 47407485232) redirected to `productionresultssa14`. It was
refused in turn and needed a second `update_environment`, so one sound change cost two refusals and two approval
cards. The same finding is logged as 0373 and 0437 (both marked actioned, yet it recurs), 0449 and 0567. Its
protection is too weak, so the next step is a barrier rather than a note. Either the owner allows the
`productionresultssa*` family once in Settings (a wildcard is a Settings decision), or the `freesound` workflow pushes
the sounds.json it writes to the branch itself, so no download is needed. Separately,
`pub-…r2.dev` answered 429 (Cloudflare 1015) for every sound, old and new, so whether a published pick is served
could not be checked from the session.
