---
type: system
status: live
code:
  - tools/lattice/render.py#foe_layers
  - tools/lattice/growth.py#grow
  - tools/lattice/growth.py#veins
  - tools/lattice/motion.py#summed
  - tools/lattice/husk.py
  - tools/lattice/husk_moves.py
  - tools/lattice/flicker.py
  - tools/lattice/flicker_moves.py
  - tools/lattice/idol.py
  - tools/lattice/idol_moves.py
  - tools/lattice/ravager.py
  - tools/lattice/ravager_moves.py
  - tools/lattice/bulwark.py
  - tools/lattice/bulwark_moves.py
  - tools/lattice/heart.py
  - tools/lattice/heart_moves.py
  - tools/lattice/saltworm.py#parts
  - tools/lattice/saltworm_moves.py
  - tools/lattice/render.py#prefix
  - tools/lattice/armoury.py
  - tools/lattice/arsenal.py
  - tools/lattice/firstperson.py
  - tools/lattice/layin.py
  - tools/lattice/wave.py
  - tools/lattice/props.py
  - tools/lattice/jobs.py
  - tools/forge_publish.py#lattice
  - client/src/combat/lattice.ts#latticeMove
  - client/src/combat/lattice.ts#blowPlayedOn
  - client/src/combat/lattice.ts#latticeHidden
  - client/src/combat/latticeLooks.ts#LatticeWaves
  - client/src/combat/latticeLooks.ts#layLatticeLooks
  - client/src/combat/latticeLooks.ts#sealWave
  - client/src/combat/latticeStrikes.ts#layLatticeStrike
  - client/src/combat/tracers.ts#LatticeOf
  - client/src/game/latticeShade.ts#latticeLit
  - client/src/combat/crownLife.ts#crownState
  - tools/modules/crown.py#crown
  - client/src/player/foeDress.ts#CLOTHES
---
# Lattice

The Lattice's six foes drawn by the [[Sprite Forge]], each with its look and its own moves, as pictures the game will
compose as it composes any figure ([[The Lattice Are the Ruined Ports' People, Overtaken]],
[[The Lattice Is Drawn Whole Before It Comes Into the Game]],
[[The Lattice as Claude Shapes It]]). The game draws them from their published pictures: the `lattice` workflow has
rendered and published the five foes the [[Public Events]] use and the death wave; the Heart waits
([[The Lattice Comes Into the Game Meaningfully, Talked Through First]], [[Public Events as Claude Builds Them]]).

## How it works

- **One entry point.** `render.py` runs the forge's own render (`layers.main`) for one foe, without changing anything
  in `tools/forge/`: it gives the foe a body of its own, made as the forge makes a child's from the man's with shape
  factors, registers the foe's moves before the forge loads its body, and swaps in a builder that returns the foe's
  layers. The forge's index and keys go to the output folder.
- **A foe's module** (`husk.py` and the rest) gives its make, its clothes from the forge's wardrobe, where its crystal
  grows, what of its body the crystal ate (`reshape`), its own parts and its moves (`<foe>_moves.py`).
- **The growth** (`growth.py`) is shared: shards in clusters on the skin, each dark at its root and bright toward its
  point; a torn wound round each; torn flesh, blood run down the skin and spattered; and veins creeping from every
  wound. Flesh, blood and veins are shells of the skin, so they bend with the body as the forge's own face paint does.
- **The layers.** Each foe draws its body; its clothes; `lattice_<foe>`, its crystal; `lattice_<foe>_gore`, its flesh
  and blood, drawn over any cloth so the cloth looks torn and soaked; `lattice_<foe>_veins`, under any cloth; and one
  layer for each of its own parts, for the game to show or take away: the Flicker's two blades, the Idol's emitter,
  the Ravager's hood, blades and the shards it throws, the Bulwark's head, shield and maul, the Heart's fused people,
  heart, anchor and the person it tears out of itself.
- **The moves** are poses a frame, as the forge's own cast is: rotations summed in layers over a base, keys eased
  through, a seeded tremor (the same each time it is drawn), and the forge's arm solver laying wrists and hands
  (`motion.py`). Feet stand flat on the ground: in a crouch both are laid down by the forge's leg solver and the hips
  sink where a leg cannot reach; a walk plants the foot bearing its weight. Every attack holds a frame or more before
  it lands, its tell, and starts and ends in the foe's idle stance. `<foe>_still` is a one-frame still of its first
  move, to judge its look by.
- **Struck and killed.** Every foe flinches (`<foe>_hurt`, four frames) and staggers (`<foe>_stagger`, eight, a step
  back; the Heart down on one knee, set on it as the forge sets a body down, `poses.py` `grounded_body`). None dies on
  its own: a foe killed disperses in one wave of crystallized energy for all (`wave.py`), a burst of light where it
  stood, its figure gone to crystal and flung up and out, a ring of shards rushing out along the ground on a band of
  light, then gone. It is drawn once at a man's size from one side, as a brightness map, as the forge draws the Arts'
  birds; the game tints it in the foe's crystal and scales it to the foe as it fades the foe's figure.
  `python -I ../lattice/wave.py --out <folder>`.
- **A foe that is no Lattice's** (`saltworm.py`, `saltworm_moves.py`). The Old Saltworm ([[Enemies]], type 54) is
  drawn through the same entry point: the forge's body is its rig alone (`BODY`, `HANDS` false, never drawn), and the
  worm is its own parts hung on the trunk's joints from the hips up, so turning the trunk bends it: a ringed grey-brown
  hide crusted with salt from a mound of salt on the floor, and a round maw of teeth turned in, one fang half as long
  again. It grows no crystal and its layers are named for it (`PREFIX`): `saltworm_coils` and `saltworm_jaw`. Its
  moves turn the trunk alone: `saltworm_stand`, `_idle` (12 frames), `_crawl` (12), `_lunge` (12), `_sweep` (14),
  `_slam` (14), `_hurt` (4) and `_stagger` (8), each attack held a frame or more coiled before it lands. It is not in
  `jobs.py`: its strips are rendered on the owner's PC, `python -I ../lattice/render.py --enemy saltworm --anims
  saltworm_stand,saltworm_idle,saltworm_crawl,saltworm_lunge,saltworm_sweep,saltworm_slam,saltworm_hurt,saltworm_stagger
  --out <folder>` from `tools/forge/`, then laid in and published as the Lattice's are. The game plays it from body
  `saltworm` once `saltworm_idle` is published, its moves as a Lattice foe's (`latticeMove`), and until then a plain
  stand-in (`SALTWORM_STAND_IN`).
- **The Lattice's armour** (`armoury.py`), in Daedric's place
  ([[The Lattice's Armour and Weapons Take Daedric's Place]]): a set registered beside the forge's own, every piece
  its own make, built from the forge's armour kit (its bands, plates, blades, cuffs and helm shells), so it is graded
  and shaded as every set is. Its crystal is drawn grey and graded red, purple in its shadows; every plate's edge is
  rolled in the seam's own light, purple. Its helm is drawn up to a point harder than any of the forge's, so it is grown
  until the skull's crown lies inside it (`enclosing`). `python -I ../lattice/armoury.py --body male --anims idle
  --out <folder>`.
- **The Lattice's weapons and shields** (`arsenal.py`,
  [[The Lattice Keeps Its Crystal Plate, and Daedric Goes to the Abyss Dungeons]]): grown plate, as the suit is, in its
  materials: each faceted, keeled, its edges broken into points and lit purple; crystal clustered at the guard, collar
  or pommel; its grip leather over a dark core. Each is made in its kind's frame at the size of the forge's own (the
  right fist at the origin), and named as the forge names its kind's, so shape.py sizes a sword or an axe and bends a
  bow as it does the forge's. The sword and short sword, dagger, great axe, warhammer, mace, flail (its handle up to
  the forge's flail's eye, its chain laid as the forge's lies), staff, long and short bows, and the buckler, round,
  kite and tower shields. They are drawn large and held: `python -I ../lattice/arsenal.py --out <folder> [--looks
  sword_lattice]`, and with `--held` the forge's figure layers (`layers.py`'s own arguments) draw them in hand. It
  registers the Lattice beside the forge's metals before the forge's layers load: its name in each list of metals, and
  each builder handed the Lattice's make for it, so the figure holds every kind, a pair's left hand too, and the worn
  dagger sits in a sheath fitted to its blade. The crossbow is built in the owner's crossbows' held frame. The forge
  grades a layer by the set its name ends in, so the crossbow slung over a shield (`sheath_crossbow_lattice_kite`) is
  told to it as the Lattice's. The warhammer's head is solid between its two faceted halves, and its leather is wound
  only where the hands hold it.
- **In first person** (`firstperson.py`): each kind's own first-person forge run for the metal `Lattice` (the mace's,
  the warhammer's, the staff's, the battleaxe's, the crossbow's carry, the dagger's and the swords' layers over the
  hand, the flail's, the bows' and the shields'), handed the Lattice's mesh in that forge's frame, every facet its
  own, and its materials on that forge's roles. Its crystal is graded from each frame's own light onto the suit's
  colours, never grey, so no dye touches it; the flail's chain and the bows' limbs are made again at each pose. A
  shield shows no wear in any condition tier. The warhammer's bare haft and grip are lit lighter than the suit's dark,
  the haft casting no shadow as the forge's own hafts, so the archive's grade keeps their shading up close.
  `python -I ../lattice/firstperson.py --weapon mace --out <folder>`.
- **The forge's cache does not see `tools/lattice/`**: a strip whose forge inputs did not change is kept, though the
  Lattice's code did; the full render draws every Lattice strip afresh (`--force`).
- **The full render** runs on the public forge mirror's `lattice.yml`, its forge brought to the source's and its
  published tables pulled first (`forge_publish.py pull` on `main`): a job a chunk of `lattice-jobs.json` (the suit,
  the weapons held and worn, by body and moves; first person), each begun from the published index so a move keeps
  its cell and only a Lattice strip that overruns it has its own, each tarred onto the run's release. `python3 -I
  tools/lattice/layin.py <folder> <release tag>` fetches the tars and lays them in: each job's index cut to the
  Lattice's strips its folder holds (the published index it began from may name others) and laid in by
  `forge_publish.py figures`, first person where the published frames of its kind
  lie, the layers filed in the fitted lists under each move's current body and their keys merged; then
  `UPDATE_DRAWN=1` on `forgeDrawn.test.ts` and the stage ([[Sprite Forge]]). The short sword is left out of what is
  published: no item wears it.
- **Its props** (`props.py`), for the places it corrupts and for world events
  ([[The Lattice Has Props of Its Own, Made in Blender]]): each built in Blender at the origin, in metres, in either
  crystal, from the same shards its foes are grown with, on its own patch of blackened ground crusted with crystal.
  Crystal growths (the blighted ground alone, a spire, a cluster, a vein); the ports' things overtaken (a crusted
  rock, a crate, a barrel, a cart, a wall, a lamppost, a boat); its own structures (a nest, a pylon, a shrine); and
  what an event leaves (a fissure, a crater). `python -I ../lattice/props.py --out <folder> [--props spire,crate]
  [--strain red]` draws a picture of each.
- **Its public event**, the Fissure ([[Public Events Run on a Clock, After Destiny 1]], [[Public Events]]): the
  Lattice pours out of a crack in the Saltgrass Downs' High Downs on the clock.
- **Sizes.** The Bulwark is drawn at 1.2 times a man and the Heart at 3 times, each on a larger work frame. Every
  move has rows under the ground for what it brings down before its feet (a maul's head, an anchor's crown).

```
python -I ../lattice/render.py --enemy husk --anims husk_walk,husk_lunge,husk_gore --out <folder>
```

Run from `tools/forge/` with Blender's module, as the forge runs ([[Sprite Forge]], "Running it"). The `lattice`
workflow renders every move of every foe and the wave this way, a job a move, and publishes them ([[Sprite Forge]]).

## In the game

- **Types and dress.** `foeDress.ts` dresses types 39 Husk, 40 Flicker, 41 Idol, 42 Ravager, 43 Bulwark and 44 the
  Heart, the numbers the public events give them for the rules' roster, each on its own body in the cloth it still
  wears, dyed, then its crystal, gore, veins and own parts. Their skin is published with their bodies, the man's in the
  ashen grey-green of the dead, whatever tone is asked. 45 the Tithe-Taker, a Grey Tithe officer, wears the forge's own
  pieces.
- **Moves.** `lattice.ts` `latticeMove` plays each foe's own moves in the man's place: the Husk lunges at a thrust
  and gores at any other blow ([[The Husk Shambles, Strikes Its Own Way and Wears the Townsfolk's Clothes]]); the
  Flicker slashes left and right in turn and brings both blades down; the Idol
  charges as it draws and fires its beam; the Ravager hurls its shards as it shoots and mauls up close; the Bulwark
  discharges its shield, and once changed (its second phase, or half its health; the change played once) sweeps and
  slams its maul; the Heart slams, sweeps, stomps and tears. A telegraphed blow holds in its tell (the first 0.35 of
  the move) while the rules hold it; once they end it, landed or missed, `blowPlayedOn` plays the move on from past
  its tell at 1/14 s a frame, a missed one then held on its last frame while the foe is open. A feint or an aimed
  shot plays nothing on. The Flicker and the Idol never walk: the rules' dodge is a blink, out through their landing
  backwards and in through it.
- **Its parts.** `latticeHidden` takes away the Ravager's shards from its first throw to its hurl's end, the
  Bulwark's maul until it changes and its shield from then, and the Heart's torn one but from its grip to its fling.
- **What the game draws over the pictures** (`latticeLooks.ts`): the Idol's lens glowing through its charge, its
  beam to the chest it aims at with a burst where it lands, and the beam's shadow lingering two frames after, thinning;
  the Bulwark's core flaring through its discharge's tell, then its burst; each shard the Ravager throws, from
  alternate hands, a thread of its crystal's shadow trailing back to the hand; and the blink's dissolve, in the
  purple.
- **Its blows** (`latticeStrikes.ts`), each in the foe's crystal and at its size, by the share of the move played:
  through the tell (its first 0.35) a star of crystal grows where the blow comes from; the strike (to 0.55) is a cut
  across it (the Flicker's slashes left and right and its overhead, the Ravager's maul, the Bulwark's sweep and slam,
  the Heart's slam and sweep; a diagonal one mirrored as the figure's card is) or a rush's streak behind it (the Husk's
  lunge and gore, the Heart's stomp); then (to 0.8) a ring of shards on the ground where it lands, widening and breaking
  up, a flash at its heart.
- **Its shots** (`tracers.ts`): the Idol's shots, an archer's in the rules, fly as its crystal, not as steel arrows: a
  trail twice an arrow's in its crystal's body and white-hot, its head a glint (`FightEffects` asks each shooter's
  type).
- **The death wave.** A Lattice foe killed bursts at once in its wave, tinted in its crystal (red graded purple, or
  the purple) and scaled to its size, as its figure fades; `sealWave` bursts the same wave four times a man's size
  for the Fissure to call where it is sealed.
- **Shaded darker** ([[The Lattice Is Shaded Darker, With Detailed Attacks and Projectile Tracers]]): a Lattice
  figure takes 0.78 of the light a man's picture takes, day and night, its skin, cloth, gore and mantle sitting in the
  light round them; only its crystal's bright points (a texel brighter than 0.72 and more than 0.4 between its
  strongest and weakest channel: the shards' tips and the veins) glow of themselves, never lit below 0.7
  (`game/latticeShade.ts`, drawn by `game/figureView.ts`).
- **The ruined cities** are overtaken by its crystal, drawn by code in the city's crystal material: the landmark
  crowned, the buildings, heaps, rubble and wrecks grown through ([[Cities]], "Overtaken by the Lattice").
- **Its coming** ([[Some Foes Stand Already, Others Arrive by the Tithe's Airships and the Lattice's Crystal]],
  [[Foe Arrivals as Claude Builds Them]], [[Enemies]], "Arrivals"): its foes form under a crown of its crystal, the
  `lattice-crown` module ([[Modules]]), built from the same shards its foes are grown with. The crown grows out of its
  heart 6.4 m over the ground, its crystal drawn in out of the air; each foe forms under it from the head down, its
  cells landing in its crystal, a thread of the crown's light down to it and a ring round its feet; the crown holds a
  moment, cracks and breaks in its wave, 2.4 times a man's size, its shards falling and sinking into the ground
  (`arrivalsView.ts`, `crownLife.ts`). One of its own a great foe calls forms where it stands, in its crystal.
- **Before the pictures are published** a Lattice foe is drawn as a plain man in grey and brown at its size, and dies
  in its fade alone.

## Limits

- The Heart's pictures are not published: only the five foes the events use are rendered. A push to a branch other
  than `main` that names it in `tools/lattice/render-request.txt` renders it.
- Where its foes appear (the Fissure) and their numbers are the rules' ([[Public Events as Claude Builds Them]]).
- The Lattice's weapons are drawn in the moves of the full render only: in a gun's stance, a shield's guard, a pair's
  moves, the roll and the crossbow's run, a Lattice weapon held falls back to its own moves and one worn at the hip or
  on the back is not drawn. Its suit is drawn in every move.
- The props are pictures only, not placed in the world, except what the public events draw ([[Modules]]): the
  Fissure, its scar, the growth and the shard are meshes built from the props' own shards, clusters, crusts and
  boulders.
- The Tithe-Taker holds no ledger: the forge has no ledger to give him.
- The figures' shading and glow at night and the seal's wave are drawn, but no picture of them at night in the game
  has been looked at, only the published pictures lit by the same sums ([[Public Events]], "Limits").
- The Idol's beam and the Ravager's shards are drawn along the foe's facing when it aims at no fighter the page
  knows; the Heart's moves are drawn but it is in no event.
- The wardrobe asks DFO's game code what may be worn under each garment, and that code is not in this repository:
  `render.py` answers it from the foe's fixed outfit.
- A move is the finest the forge's render splits: `--views` draws views only beside a move's strips already drawn. On
  four cores at 32 samples the Husk's four-frame flinch takes about two minutes and the wave six seconds; a move of
  the Heart's takes far longer.
