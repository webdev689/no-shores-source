---
type: system
status: live
code:
  - tools/forge/tools/sprite-forge/layers.py
  - tools/forge/tools/sprite-forge/weaponart.py
  - tools/forge/tools/sprite-forge/armourart.py
  - tools/forge/tools/sprite-forge/fanout.py
  - tools/forge/tools/forgeViewer/pack.py
  - tools/forge_publish.py#publish
  - tools/forge_publish.py#add
  - tools/forge_publish.py#figures
  - tools/forge/tools/sprite-forge/quaff.py
  - tools/forge/tools/sprite-forge/whistle.py
  - tools/forge/tools/sprite-forge/animas.py
  - tools/forge/tools/sprite-forge/felling.py
  - tools/forge/tools/sprite-forge/quarrying.py
  - tools/forge/tools/sprite-forge/reaping.py
  - tools/forge/tools/sprite-forge/angling.py
  - client/src/game/skillMoves.ts
  - tools/forge_dyes.mjs
  - tools/beasts/render.py
  - tools/beasts/moves.py
  - content/forge/renders.json
---
# Sprite Forge

DFO Online's forge, brought over exactly ([[DFO's Sprite Forge Comes Over Exactly]]). It builds a body, its gear and
its moves in Blender and renders each as strips of pictures. The game composes a figure from the strips at run time.
The [[Test Ground]] shows them.

## What it renders

- **Bodies**: a man and a woman, with a boy and a girl for the townsfolk. Khajiit and Argonians wear bodies of their
  own; every other race is the bare body with its skin coloured as a frame is composed.
- **Layers**: 701 on the man and 707 on the woman. Clothes, armour sets, helms, hair, worn and held weapons, bows,
  staffs, shields, instruments, tools and the horse a rider sits on.
- **Hair, beards and brows** (`hair.py`, [[Character Creation Gains Skyrim's Hair, Beards and Brows]]): each style a
  layer, `hair_<style>`: a cap over the head, shaved where the style is (a strip down the middle, the crown alone, or
  one side below the parting) and raised in a knot or a braid wound round it, with what hangs from it. A style shaved
  on one side is drawn again shaved on the other (`<layer>_l`), and the views drawn mirrored wear it, so the shaved
  side stays where it is; Shaved bald draws nothing. A man's beards (`beard_<style>`) and every body's one brow
  (`brows`, [[Every Figure With Hair Wears One Standard Brow]]) are cut from the face's own skin, placed off its nose's
  tip as a helm's painted face is; where the face's mesh is coarser than the brow or the moustache, the shader cuts
  their outline off the shaped head. Stubble lies on its colour's darker steps, a shadow. A Khajiit's are cut from its
  own face, in the beast set (`beard_full_khajiit`, `brows_khajiit`). Each is in the hair's grey, coloured as the hair
  is.
- **Moves**: 139 on each adult body, the Animas' seven and the life skills' four (below) among them. They include
  walking, running, fighting with each weapon, the owner's blows (an overhead, a side cut and a thrust in each of five
  holds: one hand, a haft, a long hilt, a pair, and a staff in both hands a forearm apart), the bow's own hold, walk and
  sprint, casting, dying, climbing, riding, driving a wagon's bench and playing each instrument. Some moves turn the
  body by CC0 motion: Quaternius's libraries and KayKit's clips. In the walk the free left arm hangs as near the side
  as the right fist's carry.
- **The healing drink** (`quaff.py`, [[The Healing Drink Is a Red Flask, Drunk in Both Views, and Heals in Red Light]]):
  four frames over the drink's second, the weapon put away. The right fist takes a small round flask of glowing red
  draught from the belt, raises it to the chin, tips it up at the lips with the head thrown back, and lowers it before
  the chest; the left arm hangs. The flask is a prop layer of its own (`prop_flask`, props3p.py `flask`) drawn in it.
- **The whistle** (`whistle.py`; [[A Rider Keeps the Weapon Away, Gets Down to Use, and the Horse Comes to a Whistle]]):
  four frames over the whistle's two seconds that call the horse, the weapon put
  away and the body standing as at rest. The right hand rises past the chest to the mouth, a loosely closed fist with
  the curled index finger and the thumb at the lips and the elbow out and down; it blows with the head tipped back a
  little and the chest risen, and lowers. The left arm hangs, and there is no prop. Moving stops the whistle, so it has
  no twin on the move and no first-person frames. It is published for every body and outfit, and the page plays it.
- **The life skills' work**: a move for each skill's tool, the weapon put away and worn weapons sheathed through it.
  Each tool is a prop layer of its own (props3p.py), the first person's own model (lifetools.py) at its own size, its
  iron a bright steel. `fell` (`felling.py`, Forestry): the Wood-Axe (`prop_woodaxe`) in both fists, the left at its
  butt, drawn back over the right shoulder, swung round level, struck into a trunk ahead at chest-to-waist height with
  the body turned into it, and recoiled. `quarry` (`quarrying.py`, Quarrying): the Pick-Axe (`prop_pickaxe`) raised
  overhead, brought over and struck down on a rock face low ahead with the body bent into it, its point biting, and
  rebounding. `reap` (`reaping.py`, Gathering): crouched on the heels, the left hand reaching to the plants and closing
  on a bunch, the Sickle (`prop_sickle`) thrust past them and drawn back through them, and the bunch lifted. Each is
  four frames, a loop played while the work goes on. `angle` (`angling.py`, Fishing): six frames, one for each state of
  the line (held out, wound back, cast, waiting, the bite, the haul), the Fishing Rod (`prop_rod`) in the right fist,
  bowed toward the fish at the bite and the haul (`prop_rod_bent`). The page's `skillMoves.ts` gives the move and frame
  for a skill's work where the figure draws the move whole; other players' figures at work (`footRoom.ts`)
  and fishing (`footFishing.ts`) call it.
- **The Animas** (`animas.py`, [[Each Anima Gets Its Own Forge Move and Roams With Its Caster]]): each Art's Anima a
  move of its own, four frames, the weapon put away and worn weapons sheathed or slung through it. Each hand is placed
  from the ground under the body, as the page and the room place it, wherever the stance sets the root. `hover`,
  Tempest's: hanging in the air, the legs loose and the toes down, the left arm out for balance, the right hand raised
  at the shoulder 0.28 m to the right and 0.55 ahead and aimed, palm ahead, the cast's spark in its palm (thrust out as
  an orb leaves, drawn back, gathering, gathered). `suncall`, the Sunwell's call to the sun: both arms swept up from the
  sides, raised open to the sky with the chest risen and the head thrown back, held at full stretch on the toes, lowered
  open. `lashr` and `lashl`, a crack of the Shadow Lashes from either fist: thrown back high over the shoulder, brought
  over at the head, cracked out at the shoulder with the weight onto the front foot, followed through low across the
  body, both fists closed on their grips, the other held at the hip; the legs are the cast's, and the left fist's crack
  is the right's whole stance mirrored. The call and the cracks have twins on the move (`suncallwalk`, `lashrwalk`,
  `lashlwalk`). Standing, every hand meets the page's and the room's keys (`client/src/player/animaPoses.ts`) to the
  centimetre, the thrust's at the arm's full reach; on the move the walk's hips carry the arms with them, a few
  centimetres off the keys. The page draws the storm and the lashes from where the forge drew each hand, read off the
  points tables (`forgepoints.py`); a figures publish lays strips in without measuring them again, so run
  `forgepoints.py` for each body before `add` whenever moves are added.
- **The blows**: each captured whole from Quaternius's sword clips, the body stepping, turning and crouching into it:
  the overhead raised behind the shoulder and brought down across the body, the side cut a low lunge sweeping across
  the front, the thrust a crouched charge with the arm driven straight ahead. Both hands stay on a two-handed weapon;
  a pair's left blade holds at guard while the right strikes.
- **Actions on the move** ([[DFO's Blows on the Move Come Over Before the Merge]]): each blow, the bow's shot, a gun's
  and the braced pistols' shots, the reloads and the cast drawn again with the walk's hips and legs under the action's
  chest, which keeps the action's turn and half its lean (`onthemove.py`, named `over1hwalk`, `bowshotwalk`, `castwalk`,
  `quaffwalk` and so on). The sprint's fists close thumb up, the wrist straight.
- **A gun at a sprint** (`gunplay.py`): carried on the chest as at the ready. The Thunderlock leans with the chest, so
  its barrel stays as clear of it as at the walk; a Pistolet, alone or in a brace, is held up by its shoulder, out
  clear of the body.
- **A cloak** (`rigcape.py`, [[Cloaks Hang From the Neck Down the Back, Rigged to the Body]]): in a move of one key (a
  crouch, a sit, a guard) it falls until it rests, so a body bent far over shows it hanging, never caught mid-fall.
  There its rig keeps it off capsules round the bones, no fatter than a limb's middle, and the legs of a still move
  are fitted to each view, so a calf or a knee may reach past them; once it rests, the cloth below its yoke is pushed
  back, level the way the back faces, past any leg behind it (`drape.py` `Cloak._lie_off`), so from behind no leg
  shows through it. Astride and lying it is left as it rests. `cloakclip.py` counts, on the composed strips, the leg
  texels drawn over a cloak's near panel inside its outline from the back and the back three-quarters.
  Its lining is its own cloth, graded as bright as its outside (`clothes.py` `LINING_GRADE`), so an inside turned to
  the eye takes the dye, never black ([[A Cloak's Inside Is as Bright as Its Outside]]).
- **The dodge roll**: drawn by DFO for No Shores, outside its own studio, on both adult bodies and what they wear, but
  no weapon, held or worn: a weapon is not seen through a roll
  ([[DFO's Next Forge Work Comes Over, With Its Dodge Roll]]).
- **Views**: five, from the front round to the back. The other three are drawn mirrored.

The first-person frames are pictures of their own: each weapon's idle and its six strokes, the bow's draw and loose,
fists and kicks, held things, and the hands that cast, climb, run, ride and work. DFO kept them outside the studio
folder as its site's art; they are published with the rest. So are the instruments' first-person frames, and the
pictures of things the forge renders from models of its own: items, props and the light set's pieces
([[The Audit Branch's Forge Renders Come Over]]), and the material nodes gathered in Explore's forest and on the
sea's islands (`items/nodes.py`, `items/nodeplants.py`, `specs/pictures/nodes.json`), one for each island's resource
and drawn as it: brineglass as salt cubes in a tide pool, cairn iron as rust-dark seams in a stone cairn, heartwood
resin as amber beads on an old stump, sunstone as glowing stones on sand, goldgrass seed as a clump of tall grass in
seed, mistbloom as pale flowers over low green, windthistle as purple thistles going to down, bog pearl as mussels and
pearls in black water, and rimecrystal as frost crystals on rock. Each is laid from the forge's own models of stone,
ore, crystal, amber and leaves where one fits, and each also as it looks spent, the same spot picked over and drawn at
the same scale ([[Material Nodes Stand Where They Are Dressed, Worked by Holding E]]).

The healing flask is a held thing of the forge's own (`fpflask.py`, `specs/FLASK.json`): the figure's flask
(`props3p.py` `flask`) at the first-person hand's size, in the right fist round the neck's foot, the neck and the cork
standing clear past it. Its draught glows red, dark at its foot and bright at its top under a pale line, inside a clear
glass shell pale at its rim, and lights the hand through the glass. Its four frames over the drink are keyed by hand on
the screen, as no picture of Daggerfall's gives them: brought up from below the screen's right foot, half under it;
raised before the face; tipped up at the lips, the neck toward the eye with the cork's end showing below the fist and
the belly glowing past it; and lowered away, tilted out to the right. `fpflask.py --spec` writes the poses
(`FLASK-fit.json`) and `--grade` the hands' grade, then `fpheldforge.py --spec tools/sprite-forge/specs/FLASK.json
--objects` draws the flask and the hands in the bare glove and every armour set into `forge/held`.

Each strip is a layer in one move: a row for each view, a cell for each frame, at 62 pixels a metre. A strip may be
2304 texels wide (nine cells of 256, as a standing thrust's reach needs) and 2048 tall. Its twin, `_z`,
holds the depth of each pixel in red and green, and the part of the body (torso, arm, head, foot, weapon, drape,
horse, hair) in blue. The forge's index (`forgeLooks.json`) gives each move's cell and the root, where the feet stand.
It also holds each layer's moves, and the order, cover and under values that decide which layer shows where two meet.

The forge also draws the [[Arts]]' bird (`artbirds.py`): Dawnflare's bird of fire, in four wing beats and the five
views a figure is drawn in, a little from above, rendered at four times its size with Cycles and averaged down, each
texel's light weighted by its cover, as light alone for the page to colour in the caster's element. It is published as
`@art/arts/birds/fire-<view>-<beat>.png`.

It draws the weapons large for the weapon rows and gear screens (`weaponart.py`,
[[Weapons Are Forged Large for the Weapon Rows and Gear Screens]]): each look a loadout's hand takes, in every metal
the forge makes it in, each bow long and short, each shield buckler, round, kite and tower, plain or in a metal,
the orcish short sword and each gun plain and gilded, 145 in all, its model alone at four times the man's pixels a metre
(about 250), level with its business end to the right. Each is made, lit, graded (a bow's grip on the armour's leather,
as the weapon run's) and laid grey for its dye as the man's layer in hand is, so the page colours it as it colours that
layer. They are published as `@art/weapons/<layer>.png`; a left hand's twin (`dagger_iron_l`) is its right hand's
picture.

It draws armour, cloaks and clothes large in the same way for the gear screens (`armourart.py`,
[[Armour, Cloaks and Clothes Are Forged Large for the Gear Screens]]), on each body: every armour set's slots where
the set has their pieces (`head_<set>`, the helm; `torso_<set>`, the cuirass with its pauldrons; `arms_<set>`, the
gauntlets; `legs_<set>`, the greaves and boots), and each garment look an item wears alone in its slot
(`specs/armour-art.json`: a shirt, a shirt and what goes over it, breeches or a skirt and what is on the feet, and the
two cloaks), its garments joined by `+`. Each is the figure's own layers, made, lit and graded as their strips are, at
the weapons' four times the body's pixels a metre, worn standing and seen from the front as the strips are (looking
down 8 degrees), the body left out; a slot's layers are joined by depth, and a pair of gauntlets is brought side by
side, 6 texels apart. They are published as `@art/armour/<body>/<look>.png`. A page test holds the garment looks to
those the gear wears (`armourArt.test.ts`).

The Lattice's foes are drawn by it, with their own looks and moves, from beside it: [[Lattice]]; so is the Old
Saltworm ([[Enemies]], type 54), a worm and no man, through the same entry point (`saltworm.py`).

**Wildlife's beasts** (`tools/beasts/`,
[[Wildlife Roams as Fodder - Giant Rats, Bats, Spiders and Scorpions]]): the forge's own giant rat, bat, spider and
scorpion (`beasts/`, DFO's creature bodies fitted to Daggerfall's), drawn as figures, without touching `tools/forge/`.
Each is built with its spec's shape, tints and grade, posed by its own keys (never by its fits to Daggerfall's views,
which were made for Daggerfall's camera), at 62 pixels a metre times its fitted size (the scorpion at 0.42 of it,
about 2 m claw to sting), the camera looking down 8 degrees, from the five views. Its moves are its module's walk,
attack and hurt, its idle (the bat's is its flight; the scorpion's is posed new) and a death posed new for each
(`moves.py`): the rat rolled onto its side, the bat folding as it falls, the spider sinking with its legs drawn in, the
scorpion slumping flat; each frame of a death is let down toward lying on the ground by its share of the fall. A move
is a strip of one layer, `body`, with its depth twin, written as `<beast>/body_<beast>_<move>.png`; its index names the
body among its `beasts`, so the publish gives it no skin and its colours are its own.
`python -I ../beasts/render.py --beast rat --out <folder> [--moves idle,walk] [--samples 32]`, from `tools/forge/`.

## Where it lives

`tools/forge/` holds the forge as DFO laid it out, so its paths work unchanged: the code in `tools/sprite-forge/`, the
packer in `tools/forgeViewer/`, and the horse's sources in `src/assets/horse/`. The size, comment and assets checks
skip the folder. What it makes stays out of git ([[Generated Files Stay Out of Git]]): strips go in
`public/art/studio/`, tables in `src/systems/studioArt/`, packs in `packs/`.

`tools/forge_publish.py` publishes them to the `overlook-forge` bucket on R2 ([[Generated Files on Cloudflare R2]]):

- `publish` packs every picture as lossless WebP with DFO's `pack.py`, uploads the packs, the pack index and the
  tables, and writes `content/forge/renders.json`, which names each by its hash. WebP keeps no PNG chunks, so it first
  reads each first-person frame's place on the 320 by 200 screen (`oFFs`, `boXs`) into the `frames` table.
- `add` publishes the pictures on disk beside those already published, in packs of their own, adding them to the
  published index and frames table, so the rest need not be pulled first.
- `pull` fetches the tables back for the forge to render more. `pull --strips` also unpacks every strip as PNG.
- `roll <folder>` lays the dodge roll DFO drew outside its studio in beside the studio's strips, and its moves into
  the looks table, for `add` to publish.
- `lattice <folder>...` does the same for the [[Lattice]]'s renders: each foe's strips, its moves and layers in the
  looks table, its body's skin (the man's, in the dead's colour) in the skins table, and the death wave cut into its
  frames as the site's own pictures (`@art/lattice/wave-<frame>.png`).

The bucket is public at `pub-d12f498b9e8d40e7a180531f21e17c18.r2.dev` and lets the site and local servers read it.
Cloudflare limits how often an `r2.dev` address answers; the renders will move to a name under `daggerfalljs.dev`
([[The Forge's Renders Will Use daggerfalljs.dev]]).

## Colours

The forge renders dyeable cloth and metal in greys. They take Daggerfall's exact colours
([[The Player Plays as in DFO]]). `tools/forge_dyes.mjs` reads Daggerfall's palette once from `ART_PAL.COL` into the
`dyes` table. The table holds the palette's 256 colours, a 16-colour ramp for each of the ten clothing dyes, and one
for each of the ten metals.

A garment's grey takes its dye's ramp. Armour, its padding, shields, bows, staffs and their sheaths take their metal's.
Leather and chain take steel's; the guild sets keep their own colours, unless a dye or a faction's colour is worn,
which covers every set's armour whole by its light ([[Gear]], "Cosmetics"). A composed frame is then snapped to the
palette, nearest in OKLab with hue weighed four times light, as DFO's game does.

Skin and hair are coloured on the page (`client/src/forge/skins.ts`). A Human's skin tone mixes the forge's four
natural skin ramps, lightest to deepest. A Khajiit's or an Argonian's own body and face keep their drawn colours, a
shade lifting every channel toward white by up to a quarter at its lightest or darkening it to six tenths at its
deepest, as far as a Human's deepest tone goes past its darkest ramp; the middle shade is the body as drawn. The
keepers and townsfolk of those races wear the middle shade. Hair takes
its colour's 16-step ramp from `forgeHairColours.json`, the race's own where the forge has one. Five more colours are
made on the page from those ramps, step for step, and never published: Raven is black's ramp with its light kept and a
cold blue turned into its lighter steps; Chestnut is brown and auburn mixed half and half; Copper is red with a third
of blond; Ash is grey with a third of blond; Platinum is white with three tenths of blond. Blond's light steps carry
next to no blue, so more of it would turn Ash and Platinum yellow.

A weapon's hilt, guard and trim are marked in every strip and picture of it: each such texel is drawn at alpha 254,
every other drawn texel at 255 (`stage.py` `mark_trim`). The trim is each material of a fitting's, a grip's or an
accent's class, never a glow (`metals.py` `is_trim`), on every sword, dagger, axe, mace, flail and warhammer layer,
in hand or sheathed (`layers.py` `TRIMMED`, the large pictures of `weaponart.py`), and the first person's sword and
dagger (`fplayers.py` `TRIM_MATS`). The page lays a faction's colour on those texels of a faction's blade alone, by
their light across the trim's own span ([[Gear]], "Looks"); a strip without marks draws as it did. A trimmed layer's
render key carries the mark, so a figures run draws those strips again and no others.

## Running it

Blender runs as a Python module: `pip install bpy==5.2.3` on Python 3.13, with `scipy`, `cma` and `pillow`. Run
`python3 -I tools/forge_publish.py pull --strips` first, then run the forge from `tools/forge/`, as in DFO:

```
python -I tools/sprite-forge/layers.py --body male --anims walk,idle --layers helm_iron --out public/art/studio/forge/layers
python -I tools/sprite-forge/forgepoints.py --body male
```

Without the pull, `layers.py` starts from an empty index and writes one that holds only its own run.
A change to `layers.py` or `stage.py` leaves the code's digest in `keys/version.json` stale.
Where the change draws nothing new, run `python3 -I tools/sprite-forge/rendercache.py --record` to write it again.

A layer takes its set's or metal's own grades by its name (`layers.set_of`), a pair's left twin (`_l`) and a short
sword (`_short`) their metal's as the right hand's. A strip whose inputs did not change is kept; `fanout.py` splits a
large render into shards. Then `python3 -I tools/forge_publish.py publish` uploads what changed and rewrites the
manifest for a pull request. `pull` notes beside the tables the hash of the manifest it read, and `add` publishes
only over that manifest, and only where it holds what `main` has published: the checkout's is `main`'s, or it holds
every picture `main`'s index does and `main`'s has not changed since the checkout last met `main`. Otherwise it
refuses, naming the pictures it lacks and `main`'s commit to merge and pull on (in a workflow: to run it again from
`main` once that commit has landed), so tables pulled on one branch are never staged over another's, nor a branch's
older manifest over `main`'s newer art. Only then is a workflow's shallow checkout deepened to find where its branch
met `main`; one that cannot reach `main` lays from the manifest its own commit names. The `forge` workflow renders the
Arts' birds, the weapons and the armour, cloaks and clothes drawn large, the material nodes and the first person's
flask, and adds them to what is published whenever any of the forge's modules (`*.py`: `artbirds.py`, `weaponart.py`,
`armourart.py`, `itempics.py` and `fpflask.py`, and what they import, which for the weapons is most of the forge), the
armour's spec, the item forge's models (`items/`, which the nodes are laid from), the nodes' rows, the flask's specs or
their pinned packages change on main, or when a run is asked for on a branch. The armour, cloaks and clothes, its
longest step (19 minutes on the owner's PC), are drawn only when `armourart.py` or its spec is among what was pushed, or
a run asks for them (`armour`); what was drawn before stays published. The job that renders holds no secret and stages
them, and its log ends with the manifest; a second job uploads them with the repository's `CLOUDFLARE_TOKEN`
([[Toolchain]]), and a commit then takes the manifest into `content/forge/renders.json`. A run asked for may also draw
the first person's dagger and sword blade layers (`firstperson`: runs split by `;`, each `weapon|metals`, the weapon
`dagger` or `sword`, the metals empty for every make), for the right hand and the left's twin, into the studio's
`forge/WEAPON02/layers` or `forge/WEAPON04/layers`, with a limit of 90 minutes (every make of both weapons is reckoned
at about 40 on four cores, from one record's time); the hands are not drawn again, and the wear maps are not, as the
game reads none. A run `pistolet|<layers>` draws instead those finishes of the first person's pistolet alone
(`fpheldforge.py` with `specs/PISTOLET.json`, `GunErrata` Errata's) into `forge/held`. `fplayers.py --check` checks,
without rendering, that every record is cut from the canvas it was rendered on. The weapons take under a minute on four
cores; `weaponart.py --check` checks their layout without rendering.

The `figures` workflow draws figure strips for both bodies and publishes them, only when a run is asked for: by hand
(`anims`, the moves, and `layers`, empty for every layer), or by a push to a branch other than `main` that changes
`tools/forge/figures-request.txt`, its first line the moves, its second the layers and its third the sets (each
empty for all); a push whose request file is
`main`'s own, as a merge of `main` brings it in, asks for nothing. A first line `publish-from <run ids>` draws
nothing: it lays those earlier runs' strips in, in the order named, over the tables `main`'s manifest names, so runs
drawn from an older manifest publish beside what `main` has published since. A cloud session holds no
Cloudflare key, so this is how a figure strip reaches R2 from one. It runs a job for each set of layers
(`layers.py --set`: classic, wardrobe, armour; and the Lattice's suit, `lattice`, drawn by `tools/lattice/armoury.py`),
body and move in parallel, and one for each body's hair and beasts' layers in every move (`forge_publish.py jobs`),
each with up to 360 minutes and no secret. Each draws from an index begun empty, so its move's cell is reckoned from
its own layers. One job then lays them all into the published tables (`forge_publish.py figures`, held by
`tools/test_forge_figures.py`; it first refuses a colour strip drawn dark, no channel of any drawn texel reaching
16, while its layer's idle strip, from the same run, the studio or what is published, is not, naming the layer and the
move, as a runner's failed colour pass draws, so the job is drawn again, not published): the classic set's job gives a
move its cell, a layer drawn in another cell keeps that cell as its own, and a published layer not drawn again keeps the
cell its strip was drawn in; the Lattice's suit is laid in last and beside the rest, giving no move already drawn its
cell. It publishes only once every job has drawn, and its log ends with the manifest. Every armour set is drawn in every
move any set is, but the drink, which plays only where the whole dress is drawn in it (`modelsWorn.test.ts`): a set
missing a move drops out of it, its wearer bare.
`tools/forge_figures_local.py --run <id>` does the same on one machine of the owner's, costing no Actions minutes, as a
heavy render does ([[Heavy Renders Run on the Owner's PC, Not on Actions]]): it takes the jobs a run finished from its
artifacts (`gh`), draws the rest side by side, and publishes them with the first person's flask. A heavy redraw may
instead run on the runners of the public mirror `webdev689/no-shores-forge`, which cost no Actions minutes, when the
owner says so; its strips are laid into the studio on the owner's PC, or from a cloud session where the owner says
so ([[Lattice]], "The full render"), the publish staged there (`R2_STAGE=<folder> python3 -I tools/forge_publish.py
add`), its tar laid on a release of the mirror (from a cloud session, which may not make a release, by the mirror's
`stage.yml` from a `stage-<12 hex>` branch holding the stage under `stage/`), and the stage
uploaded by `forge-stage.yml` with the repository's token, by `python3 -I tools/r2.py upload <folder>` as
`forge.yml`'s publish job does: a push of `tools/forge/stage-request.txt` (the tar's address, then its SHA-256) asks
for it, and a request that is `main`'s own asks for nothing
([[Heavy Forge Renders May Run on the Public Forge Mirror]]). A mirror run's outputs reach a cloud session only as
release assets: the hosts GitHub keeps a run's artifacts on are refused from a session, and a session cannot make a
release. `tools/lattice/layin.py` lays in the Lattice's run by default, and any other redraw by the jobs and layers
named (`--jobs 'redraw-*' --keep 'hair_*,cloak_*'`, patterns of job folders and of layer names); the fitted lists and
keys it writes are committed with the manifest, as the figures workflow's own publish writes neither.

One publishing run at a time on a branch: each lays its tables over the manifest it starts from, so runs started
together each drop the others' art. Merge `main` before the chain, never during it, then run it in order: the
Lattice (its `publish-from` starts from `main`'s manifest), commit its manifest, a fresh figures draw, commit, then
the forge (both start from the branch's).

The `lattice` workflow renders Wildlife's beasts too, a job a beast (`jobs.py`), when its request names them (`rat`,
`bat`, `spider`, `scorpion`). It runs only when asked: by a push to a branch other than `main` that changes
`tools/lattice/render-request.txt`, whose first line names the foes (not when it is `main`'s own, as for the
figures), or by hand on `main`. Its actions are pinned by
commit, as `ci.yml`, `pages.yml` and `rooms.yml` pin theirs. A job plans one render job for each move of each foe asked
for (the Old Saltworm, `saltworm`, among them, which plans no wave), one for each beast asked for, and one for the wave
where a Lattice foe is asked for or none is named (`tools/lattice/jobs.py`); the first checks the publisher, and they
render in parallel without the token, and one job pulls the tables, lays them all in (`lattice`), adds them to what is
published and ends its log with the manifest. A first line `publish-from <run id>` renders nothing: the publish job
checks that earlier run is this workflow's own, run on this repository by a push or by hand, downloads its `lattice-*`
artifacts (while GitHub keeps them) and lays them into the tables as published now, those `main`'s
`content/forge/renders.json` names (the publish job starts from it, not the branch's), refusing a body whose name is not
lower-case letters and underscores, so the forge's own changes to the tables never need the Lattice rendered again. The
forge's runs share one concurrency group (`forge`): one runs at a time, and GitHub keeps one more waiting, so a newer
run that waits replaces an older one still waiting. The Lattice's publish job is in no group, so no forge run cancels it
while it waits: every object either uploads is named by its own hash, so the two may publish at once. Each installs only
the exact wheels its requirements name by their hashes (the forge
`tools/forge/tools/sprite-forge/artbirds-requirements.txt`, the Lattice `tools/lattice/requirements.txt`: the forge's
wheels, SciPy among them, and nothing more), and its checkout keeps no git credential.

The tools that fit the forge to Daggerfall's sprites (`fit.py`, `colour.py`, the `*Reference.mjs` readers) and the
doll and class-look tools need Daggerfall's files and DFO's game code, so they do not run here. The wardrobe's garments
follow DFO's own tables (each clothing item's slot and garments, the armour pieces, the skirts to the ankles), saved
from its modules into `specs/game-tables.json` (`gametables.py`), so they draw here.
