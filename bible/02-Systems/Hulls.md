---
type: system
status: live
code:
  - crates/sailing/src/hull.rs#Hull
  - crates/sailing/src/hull.rs#SLOOP
  - crates/sailing/src/hull.rs#HullKind
  - crates/naval/src/arms.rs#arms_of
  - crates/naval/src/ranks.rs#Rank
  - client/src/ships/sails.ts#SailRig
  - tools/ships/build_ship.py#HULLS
  - tools/ships/build_cabin.py#build_cabin
  - tools/ships/export_cabin.py#main
  - tools/ships/paint_ship.py#main
  - tools/ships/export_ship.py#main
  - client/src/ships/lanterns.ts#HULL_LANTERNS
  - client/src/ships/lanternMesh.ts#lanternMesh
  - tools/ships/export_ship.py#GLASS_SHELL
---
# Hulls

The ships No Shores sails beyond the Sloop, chosen in the Sloop's style for each rank of ship, the player's own hulls
and the merchantmen ([[Enemies Come in Five Ranks, After Destiny]], [[The Ships as Claude Shapes Them]],
[[The Sea Is a Patrol Zone, and the Ship Is Gear]], [[The Waters Come From the Islands]],
[[The Sea as Claude Shapes It]]). The Sloop, the Schooner, the Brig and the Frigate are built and sail ([[Sailing]]):
each captain sails its rank's ([[Naval Combat]], "Ranks and factions").

## The Sloop's style

Every hull keeps what the Sloop's model holds, at its detail:

- **Chunky, flat-shaded forms**: one hull mesh of broad faceted panels, no smoothing, and about 28,000 faces in all.
- **Five painted parts**: hull, deck, spar, sail and iron. The game's painter lays planks, canvas and iron over them;
  no hull carries a picture of its own. A player's dress colours the hull, the sails and the iron ([[Shipyard]],
  "Paint"). A window's pane is glass (below, "Stern windows").
- **Flat sails with clean corners**, which the game bellies and swings, on plain round spars.
- **Tall bulwarks with gunports**, each gun its own object named `Cannon.Port.N` or `Cannon.Starboard.N`, fore to aft
  ([[Ship Models Live on R2]]).
- **One deck to walk**, with a raised quarterdeck holding the wheel, a hatch and steps down.
- **A companionway into the cabin**, the one every ship shares, the Sloop's too, its doors modelled to be entered by
  ([[Every Ship Matches the Sloop's Detail, With a Cabin to Enter]]), opened at rest (below).
- **Made small and scaled up**, as the Sloop stands three times its model ([[The Sloop Is About 18 m Long]]).

## The hulls

Chosen by Claude ([[The Ships as Claude Shapes Them]]). The Schooner, the Brig and the Frigate are built, one at a
time in that order; the Tithe Ram and the Fluyt wait, as the owner said not yet to them ([[Open Questions]], "The
ships"). One model serves every side, dressed in its colours by the game's painter.

| Hull | Length | Rig | Guns a side | Sails as |
|---|---|---|---|---|
| Schooner | About 26 m | Two gaff sails and a staysail | 5 | Elite ships; the player's fast ship |
| Brig | About 32 m | Two masts, square sails | 7 | Miniboss ships; the player's heavy ship |
| Frigate | About 40 m | Three masts, square sails, two gun decks | 10 | Boss ships, a sea strike's flagship; the player's last ship |
| The Tithe Ram | About 40 m | The Frigate's, with an iron ram bow | 8 | Captain Brannoc Thule's flagship |
| Fluyt | About 28 m | Two masts, square sails; a broad belly and a high stern | 2 | Merchantmen, and the Grey Tithe's tribute ships |

The Sloop, built and the smallest, sails as Minor and Major ships and is the player's first ship.

The prologue draws Captain Brannoc Thule's ship as the Frigate, at its own size, from the ram to the deep.

## How one is made

1. `tools/ships/build_ship.py` makes the hull from its numbers in `HULLS`, in the Sloop's style: its faceted shell,
   lined gunports and capped rail, its quarterdeck and any forecastle with rails and steps at their edges, its rig
   and sails, its fittings, the Sloop's own cannon at each port, and its companionway, whose doors an empty named
   `Cabin.Entrance` marks as its way into the cabin. `ship_rig.py` rigs a mast either way: a gaff mast with its boom,
   gaff and sail; or a square mast with a top, topmast and topgallant, a yard and sail for each (its lowest yards bare
   where its numbers say), and a gaff spanker abaft it; its headsails are bent to stays to its bowsprit and any
   jibboom. A lower gun deck's ports are framed on its side, dark within, its guns' muzzles out through them; a side's
   guns are numbered from its bow to its stern across both decks.
   `ship_details.py` adds what the Sloop does not carry: wales, gunport lids, channels with deadeyes and chainplates,
   shrouds with ratlines, stays, a bobstay and dolphin striker, mast hoops, a rudder, catheads with anchors, hawse
   holes, a stern lantern, a windlass, a bell, a binnacle, a skylight, boom gallows, a ship's boat, pin rails, stores
   and coils of rope. Each gun is placed by its own muzzle, measured from its mesh: its wheels on its deck and its
   barrel through the middle of a port cut round it. A mast's channel moves forward until its chainplates clear every
   port. No face shares a plane with another facing the same way where either shows: Cycles renders such a spot black.
   No sail is cut by a spar, a rope or a fitting: each stay leaves its mast between the sails above and below it.
2. It is painted and rendered from four sides, on deck and beside the Sloop, for the owner's yes. The Schooner has
   it, and the cabin, the Brig and the Frigate.

The cabin is one room for every ship ([[Every Ship Matches the Sloop's Detail, With a Cabin to Enter]]):
`tools/ships/build_cabin.py` builds it: spacious, about 10 m by 6.4 m with a 3 m ceiling, its middle and forward
floor kept open for players to furnish later; its walls leaning out as a ship's sides do, stairs down from a hatch at
its forward end, shut over them, and six windows across its stern. `cabin_props.py` furnishes it along its walls and
stern: frames, a wainscot, a stern bench, a set table on a rug, a curtained bunk and sea chest, a desk, a bookshelf, a
weapon rack, lanterns, and stores by the stairs. `Cabin.Inside` marks
where a player stands on coming down, and `Cabin.Exit` the foot of the stairs, where they go back up. The `ships`
workflow builds, paints and publishes it as it does a ship: `export_cabin.py` writes its mesh in a ship's frame (its
bow east, its starboard south, as the cabin's room stands it) and names it, its source and its two marks in the
manifest's `cabin`; the game draws it by that mesh, a way in waiting for it ([[Decorating]]); the page's
`dwellings.ts` keeps where its marks stand, tested against the manifest's, and where its built furniture stands,
copied from `cabin_props.py`. Leaving it stands the player on its deck at its companionway's doors, facing out
(the deck's `cabin` spot, `deck_door.rs`).

Each ship's deck entry names where a player stands to open its cabin's doors (`cabin`, in the deck's walk frame), the
doorstep a boarded deck's captain climbs up at too ([[Sinking and Boarding]], "Its goals"): the
export measures it from its `Cabin.Entrance` and `deck.py` keeps it; the Sloop, whose model has no companionway,
keeps the spot set for it on its main deck before its hatch. Walking its deck at rest (no voyage under way: docked,
anchored or stopped), within 1.2 m of it, E (or the offer over the strip, "Enter cabin") opens its cabin, a room of its
own for its owner that they decorate as a home is ([[Decorating]]); "Leave" at the foot of its stairs goes back to the
ship.
3. `paint_ship.py` sorts its faces into the five parts and lays its UVs; `export_ship.py` measures its waterline,
   guns, boxes, sails and deck, its helm where the model's empty named `Helm` stands, and publishes it to R2 with its
   entry in `content/ships/ships.json`. The `ships` workflow does this for every ship built, from any branch
   ([[Model Packs Upload From Any Branch]]), in a job that holds no secret and stages what it makes; a second job
   uploads it with the repository's `CLOUDFLARE_TOKEN` ([[Toolchain]]).
   A square sail is measured by its four corners, each named by its side.

## Lanterns

Every hull carries lanterns where DFO hung them ([[Ships' Lanterns Come Over From DFO]]): two on poles at its quarters'
rails, one at its taffrail, and one on an arm beside its cabin's door. Each is placed by the hull's own parts, measured
from its published mesh (`HULL_LANTERNS`): the Schooner, the Brig and the Frigate carry the taffrail lantern
`ship_details.py` makes ("Its lanterns" below); the game draws the rest with the hull, each a six-sided glass between
an iron foot and a peaked cap (`lanternMesh.ts`). The Sloop has no companionway of its own in its mesh, so it carries
three: its taffrail's on a pole and its quarters'. Every one burns and lights as the taffrail's does, with its ship's
flicker, and none on a ship running dark, whose glass is pale horn ([[Sailing]], "Lanterns at night").

## Stern windows

The Schooner, the Brig and the Frigate each carry four windows round their stern, two a side, and the cabin six across
its stern wall; the Sloop's model has none, its transom one plain face
([[Night Sight Reaches Every Sighting at Sea, Stern Windows Burn, and Fight Effects Improve]]). Each pane is built in
the part `glass`, which `paint_ship.py` keeps, and `export_ship.py` writes it as iron with its vertices' second part
byte 2 (`GLASS_SHELL`). The game draws it as it draws a lantern's glass, burning evenly
while its ship's lanterns burn and flickering with them, and pale horn on a ship running dark ([[Sailing]], "Lanterns
at night"). The `ships` workflow tests the
export's bytes (`tools/ships/test_export.py`) before it builds. The prologue's wreck keeps its ships' panes in
`glass`, its ground counting them as solid as iron; `export_wreck.py` writes each as iron with its vertices' third
part byte `GLASS_SHELL`, and the wreck's shader burns it as a lit ship's pane, flickering as a lantern does
([[The Wreck's Stern Windows Glow]]).

## What the code needs

Done for the Schooner, the Brig and the Frigate:

- **Its numbers**: `SCHOONER`, `BRIG` and `FRIGATE` beside `SLOOP`, from their exports, each with DFO's gain for the
  matching rig and its sails; `HullKind` names each by its manifest key. Its arms (`arms_of`): each side's mouths
  fore to aft, its hull's box and each sail's.
- **Square sails** in the rules: a square-rigged hull sails, tacks and turns as the Sloop does. A captain's way is
  the Sloop's times its rank's, and its hull's gain shapes its handling (how its way comes and goes, and its
  steerage); a player's is the Sloop's times its hull's class, at the Sloop's gain ([[Shipyard]]).
- **A ship's hull, everywhere** in the rules: every ship in a fight carries its hull and sails, fights, is struck and
  rams as it; a captain's rank picks it (`Rank::hull`) and names the ship (the Tithe Brig, the Tithe Frigate; a friendly
  ship keeps the traffic's hull, the Merchant Brig); the snapshots, a fight's view and the doors carry it.
- **Never a captain's strength**: its canvas drives it no harder than the Sloop's, and its side's broadside takes as
  much from a ship as the Sloop's, however many guns share it ([[Naval Combat]], "Ranks and factions").
- **A player's hull's own numbers**: a player sails any of the four the Harbourmaster keeps, each by its class: how
  long it lasts, its broadside's weight and reload, its way and swing (answering its helm as the Sloop does), and its
  boarders ([[Shipyard]],
  [[The Harbourmaster Keeps Every Ship, Each With Its Own Numbers and Dress]]).
- **Drawing them**: every ship is drawn as its own hull in its side's colours, its square sails bellied and their
  yards braced round ([[Sailing]], "Square sails"); a hull with no model yet is drawn as the Sloop.
- **Its drawn size**: every hull grows by one law as the view comes in, never under its true size ([[Game]], "Its
  size coming in").
- **Its people**: every hull but the player's own carries its captain behind its wheel, where its export measures its
  helm, and its own number of hands about its deck: the Sloop 3, the Schooner 4, the Brig 5, the Frigate 6 ([[Game]],
  "At sea").

Left:

- **The ram**: a ram bow that strikes harder than a stem, for the Tithe Ram.
- **The Fluyt**: not yet modelled; the sea's Tithe convoy sails a Brig as its laden ship meanwhile ([[Public Events]],
  "At sea").
