---
type: decision
date: 2026-12-03
status: in force
---
# The Desktop App Skips the Mac for Now

GitHub's macOS runners took none of the desktop app's Mac builds for four tries running, so its release stood
unpublished; told so, the owner answered:

> "Skip mac for now"

## What it settles

- A release builds and publishes Windows and Linux alone, until the Mac is built again ([[Desktop App]], "Releases
  and downloads").

## Claude's calls

| Call | Chosen | Why |
|---|---|---|
| The Macs meanwhile | Their copies and the site's Mac downloads stay on the last release with a Mac, whose version the Macs' published feed names | A Mac download that answered nothing would lose the Mac players the site sends there |
| Putting it back | `macos-latest` back in `desktop.yml`'s build matrix; a release with the Mac built is whole as before | One line, marked where it stands |
