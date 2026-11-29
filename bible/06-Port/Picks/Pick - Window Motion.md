---
type: pick
area: Presentation and Tooling
verdict: Clean
effort: S
status: ported
dfo_paths:
  - src/ui/windowMotion.js
dfo_commit: f0a0d06d (main of webdev689/dfo-online-reference)
---
# Pick - Window Motion

DFO's windows unfold from a seam across their middle as they open and fold back to it as they go. The owner approved
it: "From our dfo repo, I want to bring over the UI fade element for all of our ui elements", choosing the windows'
unfolding and folding ([[Windows Unfold and Fold as DFO's Do]]). The file is DFO's own, written for its Enhanced Plus
skin, and names nothing of Daggerfall's ([[Own Work]]).

## What comes over

- The unfold: the window cut to a band from its middle, opening 24 px past its box over 0.24 s in eight steps, drawn
  1.9 times as bright at first, 1.25 a third of the way, as painted at its end; the dimming behind it fading in over
  0.18 s, eased out.
- The fold: an afterimage of the window as last seen, laid over the game and taking no pointer, folding back to the
  seam over 0.18 s in six steps, brightening to 1.9 times and fading to a fifth, it and its dimming fading out,
  eased in.
- A window swapped for one of its own kind plays nothing; with motion reduced, only the fades, 0.12 s in and 0.1 s
  out.

## What stays behind

- The DOM: the observer over `<body>`, the clone of a window's element, its canvases copied, its scrolls kept and its
  ids renamed. Our interface is a tree built each frame, so the afterimage is the last frame's drawing, kept.
- The list of window classes (`MOTION_WINDOWS`). Ours are the nodes that hold the keys (`modal`), and those that say
  they unfold.
- Motion off under an automated browser and the `?motion` and `?nomotion` switches: the headless pictures already
  ask for reduced motion unless a shot asks for motion ([[Interface]], "Checked headless").

## Our version

`client/src/ui/windowMotion.ts` draws each frame's laid tree, moving each window as it opens or goes, and keeps the
windows gone as afterimages; the quads take a brightness (`QuadList.bright`). A screen filling the view does not
unfold, as DFO's front screen did not ([[Windows Unfold and Fold as DFO's Do]]). The [[Interface]] note says how it
works.
