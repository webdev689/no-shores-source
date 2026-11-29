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
| How it is drawn | One full-screen triangle drawn first in the dungeons' scene's pass, testing and writing no depth, only while the run's reach is set. Three noise octaves for the smoke, read twice, and two finer reads to tear its edges; one ridged octave with a finer one for the horizon; hashed cells for the spires, embers and ash; no texture. Its pipeline is built off the frame and nothing is drawn until it is ready. Half a level of an 8-bit canvas of dither, so the dark smoke shows no bands |
| Its colours | Display values: overhead 0.07, 0.018, 0.016; the band at the horizon 0.55, 0.16, 0.05; under it 0.3, 0.06, 0.02. They ride the sky's uniform as its zenith, horizon and fog, so `runSky` is their one home |
| The fog | Past a third of the reach a piece or figure fades into the run's air along its own line (`run_air`), never a single dark. At and under the horizon line the sky is drawn as that air exactly, the shapes' feet, the smoke, the far fires, the embers and the ash all kept above it, so a far space at eye level sits in the colour behind it. Above the line a far piece still fades to the air, not to the shapes or smoke behind it |
| Never black | The run's air's darkest, overhead, stays over a luminance of 0.025; its tests hold it there |
| The smoke | Heavy dark masses wound in a vortex round the point overhead (arms winding 2.2 radians from the horizon in), their edges torn by a finer noise pulling the smoke's place about, lit on the face turned out toward the fire and along their edges, the fire's glow through the gaps; darker toward the zenith, never black. One extra lookup of the smoke a little farther out tells which face is turned to the fire |
| The smoke's motion | One turn about the zenith in 20 minutes, its churn about a fiftieth of a noise cell a second; everything that moves repeats on whole turns and whole noise repeats, so nothing jumps |
| The horizon's shapes | Black silhouettes (luminance under 0.012, the far range a shade lighter than the crags) against the burning band, a thin rim of the band's light along each top. They turn black over 0.025 above the horizon line, their feet lost in the haze under that, and are lifted to stand clear of it (the far range from 0.035, the crags and spires from 0.03). About one spire in eight of 90 slots round the horizon |
| Embers and ash | Two layers of embers rising (14 and 34 square cells to a quarter turn, a tenth and a seventh of the cells lit, the nearer rising about two and a half degrees a second), each its own size and brightness, thinning out from about a third of the way up to the zenith, none under the horizon line; a little grey ash falling. In the sky only, behind the pieces: drawn over the pieces they would sit in front of near walls with no depth of their own |
| Reduced motion | The sky system has none of its own; the page's reduced motion (`motionReduced`) holds this sky where it stands, and it goes on from there once let go |
| Under ground elsewhere | A dungeon and a passage take the run's light but the plain dark for the sky's colours and no reach (`undergroundSky`), so no reader of the sky glows red there |
| The run's light | Unchanged: the cool light from above and the lamps, so the floor still reads (a median of at least 0.12 in sRGB where no lamp reaches) and the figures are lit as the stone. A warm light from below was left out, since the same sky's light reaches a dungeon's figures |
