---
type: rule
---
# Generated Files Stay Out of Git

Anything a tool makes (forge renders, world bakes, web builds) is generated from sources in the repository and stored
outside git. Renders and bakes go to Cloudflare R2, addressed by the hash of what it is
([[Generated Files on Cloudflare R2]]). The web build is built by CI and published to GitHub Pages
([[The World Editor Is on GitHub Pages]]). Git holds the sources and the tools, never their output; a ship's
hand-made model lives on R2 beside its mesh ([[Ship Models Live on R2]]). No file in git is over 1 MB, except in the
[[Sprite Forge]], kept as DFO shipped it. Its renders are on R2, named in `content/forge/renders.json`.

The exception is the small pixel pictures a tool writes into the client as rows of letters: the [[Item Pictures]]
baked in Blender, and `shipGlyphs.ts`, where the ship's baked materials and modules stand beside the officers' posts
its writer draws by hand
([[Vestiges Are project-final's Crystals, and Physical Pictures Are Baked]]). On the owner's word, two more: the
meadow's sprites (`client/src/nature/meadowArt.ts`), and the props' parts (`content/forged/parts.json`), written from
the forge so the bake and the browser read the same
([[The Meadow Art Is the Owner's, Its Tables Stay in Git, and the Grass Takes the Trees' Rain]]); and the town library
(`content/world/town/`), which its tool writes and a test holds to it ([[The Town Library Stays in Git]]).

**Why.** DFO Online kept forge renders in 251 branches of their own, and its deploy needed size guards at 900 MB and
1.8 GB.

**Checked by.** The assets check, everywhere but the two folders kept as their authors ship them, the sprite forge
(`tools/forge/`) and the co-dev's toolkit (`tools/claude-toolkit/`) ([[Checks]]).
