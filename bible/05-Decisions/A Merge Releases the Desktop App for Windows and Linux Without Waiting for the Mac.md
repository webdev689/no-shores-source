---
type: decision
date: 2026-12-03
status: in force
---
# A Merge Releases the Desktop App for Windows and Linux Without Waiting for the Mac

> "Our commits keep going red"

Told that each merge's release waited on a Mac build GitHub gave no machine to, the owner chose from Claude's
options:

| Asked | The owner's pick | The option as offered |
|---|---|---|
| What should happen while GitHub has no Macs | "#2" | "Release Windows and Linux without the Mac. Main goes green on the next merge, and Mac players stay on the Dec 1 version until a Mac build succeeds. This changes how releases work, so I'd only do it with your yes." |

## What it settles

- A merge releases the [[Desktop App]] for Windows and Linux without waiting for the Mac's, so a merge's run never
  waits on a Mac.
- Mac players keep the version they have until a Mac build succeeds.
- How it is built: [[Desktop App]].

Replaces in part [[The Desktop App Releases With Each Merge That Changes It]]: a merge releases Windows and Linux,
and the Mac waits for a Mac build.

## Claude's calls

| The call | Why |
|---|---|
| The Mac app is released by hand: `desktop.yml` run from `main` with `mac`, and only with the owner's yes | A Mac job in a merge's run marks the commit red whenever GitHub gives no Mac, even a job allowed to fail |
| Each half, Windows with Linux and the Mac, has its own version and feed; `latest.json` names the other half's installers at the version its own feed answers | A Mac released later must come after the Mac published, not after Windows; a download link never names a file that is not there |
| The Mac's releases are recorded under their own environment, `desktop-mac` | The next merge compares with the last Windows and Linux release alone |
