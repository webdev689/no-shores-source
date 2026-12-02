---
type: system
status: live
code:
  - tools/islands/build.py#build_kit
  - tools/islands/catalog.py#required
  - tools/islands/envelope.py#problems
  - tools/islands/envelope.py#contract_problems
  - tools/islands/export.py#pack
  - tools/islands/publish.py#read_build
  - tools/islands/preview.py#sheet
  - tools/islands/kits/rocks.py#pieces
  - tools/islands/kits/trees.py#broadleaf
  - tools/islands/kits/wreck.py#hull
  - tools/islands/kits/wreck.py#reef
  - tools/islands/kits/storehouse.py#pieces
  - tools/islands/kits/signs.py#pieces
  - tools/islands/kits/passage.py
  - content/islands/kits.json
  - .github/workflows/island-modules.yml
---
# Island Modules

The pieces the game dresses its procedural sea islands with: every module `content/islands/kits.json` names, made in
Blender by code, checked, packed and published as the dungeon's modules are.

## The contract

`kits.json` holds the parts every piece wears, the kits (four biome kits, temperate, arid, tropical and frozen, which
hold the same pieces, the common kit every climate shares, and the passages' kit) and each module's role, size and
solids. A part is only ever added at the end of the parts (the hoard's coin, `gold`, came last), so a pack published
before it names the parts before it, each where it was: the page reads such a pack (`readKitPack`), and the
committed manifest may name them until the workflow publishes again (`test_envelope.py`).
`catalog.py` reads it once for every other file.

A module stands in its own frame: x east, y south, z up, metres; its origin the middle of its base, its front facing
north (-y). Its mesh lies within its size, x within half its width either way, y within half its depth, and z from a
skirt of up to 0.8 m below 0 (so it never floats where the game sets it on a slope) to its height. Its solids, discs
a body cannot walk through as tall as the module, stand where the mesh is solid.

## How a kit is made

`build.py --out DIR [--kit K] [--preview]` runs `kits/<kit>.py`'s `build(kit)` for each kit, with the kit's helpers
(`kit/`: boxes, turned and swept shapes, rocks, masonry, planks, ropes, cloth, and `nature.py`'s limbs, fronds and
blades, each part a material named by its part and UVs in metres). The biome kits share `kits/rocks.py` (granite with
weed lines, sandstone in bands, basalt columns with coral, slate under snow), `kits/trees.py` and `kits/growth.py`
(shrubs, grasses and each biome's drift); the common kit's are in `kits/wreck.py` (with the reef's great broken hull,
its back broken in two halves heeled apart, a stern castle and a snapped mast with its yard hanging), `ruins.py`,
`doors.py`, `landmarks.py`, `storehouse.py` (the Grey Tithe's storehouse, open inside behind its doorway, a run of its
yard's palisade, its gate with its leaves folded back, the beacon's trestle tower with its fire basket's coals an
`ember`, the hoard's open chest heaped and spilling with coin (`gold`) beside a strongbox and burlap sacks, and its
stacks of crates and of barrels; the storehouse has windows with their shutters out, a skylight in its back roof and
two lanterns hung inside, one over the hoard, their glass an `ember` the game lights at night) and `signs.py` (the
Tithe's flagpole on its cairn, no cloth on it, the mound of turned earth over a chart's cache, a dome of dark earth with
two stakes crossed in an X standing in it and a spade, and the chest a dug cache brings up, its lid thrown open). The
passages' kit (`kits/passage.py`) holds the pieces a passage zone above ground stands: the lamp, its mouths open and
shut, the way in, the Kindle lamp, the tally post whole and broken, and the reliquary shut and open. They are the
dungeon's passage pieces, made from the same faces (`tools/dungeon/styles/passage/pieces.py`, [[Dungeon Modules]]), each
role in an island part: the lamp's glass the `ember` the game lights, the chalk on the way in `snow`'s white, roots
`bark`. Their names sort before `temperate` and `tropical`, whose modules' numbers so come after theirs: an island
dressed from those kits is pinned by those numbers. No climate gives the grey-green stone its colour: it wears the
climate's `stone`.

The build refuses a missing or extra module and checks each against `envelope.py`: within its envelope (2 cm
tolerance), its mesh spanning at least 70% of its size across x and along y and 80% of its height, every part one of
the contract's, mesh under each solid, and its role's triangle budget (a tree 1800, a landmark 9000, a storehouse's
piece 6000, the reef's hull 4000, a sign 600, a cache's piece 900). It writes
`DIR/<kit>.modules` in the dungeon's pack format (format 1, the header's `style` naming the kit), `DIR/modules.blend`,
and with `--preview` a contact sheet of each kit in flat part colours on a light ground (`DIR/previews/<kit>.png`);
the island's own pictures are the game's. A second build on the same machine writes the same bytes (CI builds twice and
compares); that another machine's Blender writes them too is not checked.

## Checks and publishing

`test_envelope.py` checks the contract and the envelopes without Blender, and with `ISLAND_MODULES=DIR` every pack a
build wrote. `client/src/islands/islands.test.ts` reads every kit's pack from such a folder too: CI fetches the packs
the committed manifest names into one, each checked against the hash its key is named by, so the game's reader is
tried on the published packs in every check.
A build stamps its folder (`built.json`) with the hash of each pack and the `.blend` it wrote, and
`publish.py DIR` takes only a folder one build wrote every kit of: it puts each pack and the `.blend` on R2 under
`islands/` through `tools/r2.py`, checks each comes back, writes `content/islands/modules.json` (`base`, `parts`,
`kits`, `source`) and ends its log with it on one line; `--dry-run` shows the manifest without sending. The
`island-modules` workflow runs all of it whenever `tools/islands/` or the contract changes, keeps the sheets (even
when a module is refused) and the packs as artifacts, and publishes with the repository's `CLOUDFLARE_TOKEN` when it
is set, from any branch ([[Model Packs Upload From Any Branch]]). Its machine is thrown away with the manifest it wrote,
so a commit takes the manifest from its log, and the run warns while the committed one is behind; until then the page
draws the packs the committed manifest names.
