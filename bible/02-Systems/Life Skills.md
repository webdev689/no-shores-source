---
type: system
status: live
code:
  - crates/gear/src/skills.rs#Skill
  - crates/gear/src/skills.rs#yielded
  - crates/gear/src/skills.rs#gather_xp
  - crates/gear/src/skills.rs#chance_at
  - crates/gear/src/skills.rs#Tables
  - content/lifeskills/tables.json
  - crates/isle/src/nodes.rs#chosen
  - crates/room/src/gather/mod.rs#Nodes
  - crates/room/src/gather/mod.rs#ACT_MOST_TICKS
  - crates/room/src/gather/sites.rs#forest_nodes
  - crates/room/src/island.rs#spent_today
  - crates/gear/src/forest_week.rs#gather_in_forest
  - client/src/game/skills/skillAct.ts#TOOL_OF
  - client/src/game/skills/chopAct.ts#CHOP
  - client/src/game/skills/strikeAct.ts#STRIKE
  - client/src/game/skills/reapAct.ts#REAP
  - client/src/game/skills/gatherFlow.ts#GatherFlow
  - client/src/game/skills/actMeter.ts#actNode
  - client/src/game/skills/workShown.ts#WorkScene
  - client/src/game/skillMoves.ts#skillMove
  - client/src/game/gearCards.ts#skillsOf
---
# Life Skills

Four skills, each worked with its own tool and each from level 0 to 100:
[[Life Skills Come, Forestry, Quarrying, Gathering and Fishing, Each 0 to 100 With Its Own Tool]]. The acts and their
numbers are DFO's last, undeployed overhaul ([[Pick - Professions]]); fishing is its own system ([[Fishing]]).
Claude's choices are in [[Life Skills and Explore as Claude Builds Them]].

| Skill | Tool | Works | Gives |
| --- | --- | --- | --- |
| Forestry | Woodaxe | A tree | Heartwood Resin, Timber, Windthistle |
| Quarrying | Pickaxe | A vein of ore, a rock | Iron, Cairn Iron, Sunstone, Rimecrystal, Brineglass |
| Gathering | Sickle | A patch of flora | Goldgrass Seed, Mistbloom, Canvas |
| Fishing | Rod | Water | Bog Pearl |

## Levels

- **XP to a level** is ten times its square: level 10 at 1,000 XP, 50 at 25,000, 100 at 100,000, past which none is
  kept. The ranks are Novice from 0, Apprentice from 25, Journeyman from 50, Expert from 75 and Master at 100.
- **A gather pays** the skill's own XP (a tree 30, ore 35, flora 25, water 45), 15 more for each tier of the material
  it got, half again for a clean act.

## A gather

- **What it draws.** Each place has a table (`content/lifeskills/tables.json`): each island by its continent, and each
  region of Explore by its own key, Beacon Shore's for Underbough's forest. A skill's materials are weighed in tiers: 0
  the ship's material it gives (Timber, Iron, Canvas), 1 the island's own resource, 2 another island's. The level
  weighs the rarer tiers up: at 100 a tier-1 material is drawn twice as often as at 0 against the ship's, a tier-2
  three times.
- **How many.** A tree gives 2 to 4, ore 2 to 3, flora 1 to 3, water 1 to 2, each as likely; that times one and the
  level's share of 100, times 1.25 for a clean act, its fraction the chance of one more. The Rich Seam passage current
  and the Forager trait each add one.
- **What else turns up.** Apart from the material, each gather rolls for Aurem (12% at level 0 to 20% at 100: 3 to 9,
  raised by the level's share), a Vestige (2% to 5%) and a piece of gear (0.5% to 2%), both in a Minor's colours at
  the place's foes' level, thrown out as a kill's.
- **A full bag** still gathers while something asks for the material, and what it cannot hold is lost:
  [[A Full Bag Still Gathers While Something Asks for It, and What It Cannot Hold Is Lost]].
- Each gather is told to the player's quests and bounties.

## Where nodes stand

| Place | Nodes | Spent |
| --- | --- | --- |
| A sea island | Two or three of its own trees, one or two rocks and one or two shrubs, chosen from its dressing | For that character in any room of the island until the day turns (09:00 UTC), and for every character of its account while that room stays open |
| A block of Explore's forest | Two or three of its own trees and one or two ferns, chosen as an island's are, and its pond where it holds one | For that character in every copy of the block until the day turns; a new week's forest starts afresh |
| A dungeon | One to three veins of ore, pictured as Cairn Iron, and a water at each water landmark a body reaches, or none or one pool where it has none | For the run |
| A patrol, a passage's vein | A resource's piles where the layout stands them | Until the node returns |
| The Test Ground | A tree, a rock, a patch of plants and a pond on its course ([[Test Ground]]) | Until its panel's "Stand the nodes again" |
| The sea | Cast off a node's land or a sea island's ground, or off the player's own deck with the ship stopped ([[Fishing]]) | Never |

## The acts

E at a node within reach (2.5 m, nothing solid between), the one nearest the look of those, asks to begin; the room
takes it or says why not. The act runs
on the page, and its end is one ask: done, clean or not, paid once its least time has passed, or let go, nothing lost.

- **Forestry** (`chopAct.ts`): each chop lands where the look meets the trunk, over the ground on its uphill side. The
  first on the wood opens the cut there; a chop in the cut (near its height and side, wider at a higher level) deepens
  it and counts two, one elsewhere on the wood counts one, one at the air nothing. Five's worth fells the tree; it
  creaks at half, falls about its root away from the player, breaks where it strikes into logs, branches and dust, and
  leaves its stump. Clean when every chop was in the cut.
- **Quarrying** (`strikeAct.ts`): a crack opens from the rock's heart and spreads as it is worked; a strike in it counts
  two, elsewhere on the rock one. Four's worth breaks the rock. Clean when every strike was in the crack. Only a sea
  island's rocks are drawn cracking, by the islands' view (`veinCrack.ts`); a dungeon's vein and a pile are not.
- **Gathering** (`reapAct.ts`): one plant a swing, the uncut one nearest where the look meets the ground; each goes
  under as it is cut. Once the feet have moved from where they stood, a foot among the uncut plants bruises the patch.
  Clean when unbruised.
- **The room's bounds**: a felling takes 1.35 s at least, a quarrying 0.9 s, a reaping 2.1 s; an act stands 30 s at
  most. Walking a metre past reach, being struck, a window opened or Esc ends it, nothing lost; said done after any of
  these, it is not paid. The bag filled meanwhile ends it too, and says "No room for more."; a room joined again holds
  none, and the page lets its own go. One thing is worked at a time: no act begins while a line is out, and no cast
  while an act is under way. The weapon stays put away while one is worked, whatever is pressed, and is as it was
  after. The page tells the room as its tree creaks (`Asked::Creak`, heard once an act); the room tells every player
  that, and each act it pays (`EventKind::Creaked`, `Worked`, the amount the skill).
- **The feel**: the hands and the look dip as each blow lands; a ring round the crosshair is lit brass while a blow now
  would land in the cut or the crack, the count as pips under it (`actMeter.ts`).
- **What is heard** (`ACT_SOUNDS`, each the owner's pick:
  [[The Life Skills Sound Heavy at the Tree, Crisp at the Rock, Soft in the Plants and Quiet at the Water]]): the axe's
  and the pick's swing as a heavy weapon's; each blow where it landed, a blow in the cut or the crack as its own in
  place of the plain one; the tree's groan at half and its crash as it falls; the rock breaking; the sickle's swish and
  each plant cut; the patch's rustle once trodden. Another player's work is heard where their figure stands, each
  swing and blow as it is seen swinging, and their tree's creak and fall and rock breaking as the room tells them,
  softer with distance and out of hearing past 40 m (`FootSkills.heard`).
- **What others see**: the figure swings the tool in the forge's moves (felling, quarrying, reaping, angling), a blow
  at a time as fast as the player's own swing and at rest between, a blow every 1.2 s (a reap every 1 s), since the
  room tells only that the work goes on; it stands as it is where the forge has not drawn the move whole for its dress
  (`skillMoves.ts`).
- **A spent node** stands worked out: a stump, a rock cracked through (each rock its own way, by where it stands), a
  patch reaped, until it stands again for that player. A pile is its forge picture, which shows it spent.

## On the page

The inventory's Skills shelf shows each skill's level, rank and XP to the next level, and its card what it works,
where it is found, what it gives and what its level does ([[Menu]]). A gather's material, Aurem, Vestige or gear
shows in the Acquired feed, its XP as a line and a level gained as a row.
