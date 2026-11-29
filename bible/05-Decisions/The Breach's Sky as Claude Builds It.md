---
type: claude-calls
date: 2026-11-28
status: in force
---
# The Breach's Sky as Claude Builds It

The owner decided [[The Breach Has a Sky of Its Own, After DFO's Dagon Breach]] and left the rest: "Take care of
everything and dont come back until this is 100%. No questions". DFO's source could not be read, so its Dagon breach
is taken as the vault records it, an Oblivion Gate into Dagon's Deadlands. Everything below is Claude's, and the owner
may change any of it. How it works is in [[Sky]] ("The Breach's run") and [[Breaches]].

| Call | Choice |
|---|---|
| Its feel | The Deadlands' as the vault records them: a burning red band low all round under heavy dark smoke, lit from below by a fire far off, embers in the air, black jagged shapes on the horizon. Made our own, procedural, no picture or code from any game |
| Fitting the Drowned Vale | The vale lies drowned and written over; its sky is the fire under that water, so the run's light stays its cool light from above and the red is the sky's alone, mirrored in the drowned water |
| How it is drawn | One full-screen triangle drawn first in the dungeons' scene's pass, testing and writing no depth, only while the run's reach is set. Three noise octaves for the smoke, read twice, one ridged octave with a finer one for the horizon, hashed cells for the spires, embers and ash; no texture |
| Its colours | Display values: overhead 0.07, 0.018, 0.016; the band at the horizon 0.55, 0.16, 0.05; under it 0.3, 0.06, 0.02. They ride the sky's uniform as its zenith, horizon and fog, so `runSky` is their one home |
| The fog | Past a third of the reach a piece or figure fades into the run's air along its own line (`run_air`), the colour the sky is drawn from there, never a single dark. The smoke thins away near the horizon so the band a far space is seen against is that air |
| Never black | The run's air's darkest, overhead, stays over a luminance of 0.025; its tests hold it there |
| The smoke | Heavy dark masses wound in a vortex round the point overhead (arms winding 2.2 radians from the horizon in), lit on the face turned out toward the fire and along their edges, the fire's glow through the gaps; darker toward the zenith, never black. One extra lookup of the smoke a little farther out tells which face is turned to the fire |
| The smoke's motion | One turn about the zenith in 20 minutes, its churn about a fiftieth of a noise cell a second; everything that moves repeats on whole turns and whole noise repeats, so nothing jumps |
| The horizon's shapes | Black silhouettes (luminance under 0.012, the far range a shade lighter than the crags) against the burning band above the horizon line, a thin rim of the band's light along each top; under the line they fade into the glow over the 0.06 of the way down under it, so a far piece faded into the air there is not cut out against them. About one spire in eight of 90 slots round the horizon |
| Embers and ash | Two layers of embers rising (14 and 34 cells to a quarter turn, a tenth and a seventh of the cells lit), brightest low; a little grey ash falling. In the sky only, behind the pieces: drawn over the pieces they would sit in front of near walls with no depth of their own |
| Reduced motion | The sky system has none of its own; the page's reduced motion (`motionReduced`) holds this sky still |
| The run's light | Unchanged: the cool light from above and the lamps, so the floor still reads (a median of at least 0.12 in sRGB where no lamp reaches) and the figures are lit as the stone. A warm light from below was left out, since the same sky's light reaches a dungeon's figures |
