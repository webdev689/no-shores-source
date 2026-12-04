---
type: claude-calls
date: 2026-11-29
status: in force
---
# The Hidden Vaults and Breakables as Claude Builds Them

> "I want you to build everything to 100% and take autonomy to make everything detailed and the best that it can be."

## What it settles

Claude's choices for the hidden vault every dungeon keeps behind cracked walls
([[Every Dungeon Hides a Vault Behind a Cracked Wall]]) and for what else breaks when hit
([[More Things Break, Inside and Outside the Dungeons, as in Zelda and Diablo]]). The owner can change any of them.

## The hidden vault

| Choice | Chosen | Why |
|---|---|---|
| Which vault | The first of the dungeon's vaults whose walling off leaves every other room it walks to still reached from the way in (`Dungeon::sealable`, `hide_vault`) | A wall must never cut a dungeon in two |
| Where none is | The off-way room that can be walled off, nearest the vaults' own order (deepest storey, a dead end, the farthest walk), takes the last vault's place, so a dungeon keeps its count | 13 of the 2000 test dungeons; the vaults' order is the owner's |
| Where no room can be | A vault carved into the rock beside a room that is not the way in's nor the end's (beside the way in's in a dungeon of two rooms alone), one cell of corridor from its wall: 2 by 2 cells, else 1 by 2, else 1 by 1, a ring of rock round it, in that room's block and storey, before the dungeon is lit, so the forge lights, names and furnishes it as any vault; a torch on its first wall that takes one (`carve_vault`); a vault of 1 by 1 stands its chest in its one cell, beside its doorway (`against_walls`); over the 2000 test dungeons every carve is 2 by 2 | 31 of the 2000, all of two blocks, have no room off the main way; every dungeon has one |
| The hand-made dungeons | None hidden: they hold no vault | Nothing there to seal |
| The passages' dungeons | Their floors stand no walls: the hidden room is an open room | A passage holds no chests, and its sites may stand in any room |
| Its walls | One in each doorway of its room, filling the 1.6 m between the jambs, as deep as they are (0.3 m) on the corridor's side, from the floor to the doorway's frame (`hidden_walls`) | Nothing passes over or beside it |
| How a wall stands | A solid of the dungeon's ground after the Forge's boxes, as a jamb is, not a block | A block is climbed and a ground's solid is not: a body, a shot and a look stop at it as at a jamb, and the bake keeps it whole |
| Nothing inside | The navmesh is baked with the walls standing, so no path runs in, and the vault stands no band | A foe waiting behind a wall no one has broken would never be met |
| What breaks a wall | A player's swing whose stroke reaches the wall's face nearest them (the reach, arc and height a fighter gets, the line clear to just short of the face); a shot (arrow, bolt or ball) stopping within 0.15 m; each Art that strikes: Tempest's orb and the Duskraven's bolt that touch it (each spent on it), Arc Lash's cone, the Dawnflare's path and Dusk Daggers' ring that reach it. A foe's blow never | "A hit", any hit a player gives |
| Mending | All stand again as the dungeon's chests are drawn again, when its end foe stands again; never at an Abyss wipe; a wall waits while a living player stands in its box or in the vault | As the chests, so one run's secret is the next run's too |
| Its chest's grade | `HiddenChest`: 300 Aurem at level 5 (a vault's 150), a sure Vestige, an item one time in two (a vault's one in four), coloured a rank above a vault's (a Boss's), 3 or 4 of the resource (a vault's 2 or 3); no XP nor Essence | "Best in the dungeon"; weighed: it takes a Boss's colours but stays under a Boss's drop, whose item is sure |
| Pays | Every run, each player once a run, counted in "Chests N of M" | "Each find pays, every run" |
| Shut | Refused while every wall of its room stands, and not sent to any page until one is broken; so too any container searchable in the vault, so no one finds the vault by reading the socket; counted in "Chests N of M" all the same | The secret is the wall |
| Its lore | Each opening gives the first chapter not held of "What the Walls Kept" (twelve, in "Under the Islands"), in reading order; with all twelve, none; toasted as any chapter | "A lore page"; drafts for the owner's review |
| On the wire | The snapshot's `broken`, last of its table: a bit each, the walls first, sent whole, empty in a room with nothing to break; `EventKind::Broke` (70) told to every player, its amount which broke; the hidden chest's last number 2 | Whole, as the cache is; the room's numbers, the page's copies checked against them |
| The page's prediction | `fighter_broken` breaks down what the bits say in the dungeon predicted on | The page walks where the room's bodies walk |
| Its look | The doorway room's own wall picture, with three dark jagged cracks and a branch off each on both faces, from the foot to 0.78 to 0.92 of its height | Zelda's plain cracks, read by any torch in any style |
| Breaking | Its stones, irregular (a box with each corner pushed in or out), fall from the top course down under gravity and settle low (0.2 m at most) within about a metre of its foot, over 1.5 s, in soft stone dust that thins to nothing; the rubble stays, blocking nothing, until it stands again; heard as the rock tumble (`amb.rock.fall`) | An existing recording; no new download |
| The camera | Keeps short of a standing wall as of the dungeon's own walls (`seenBlocks`), and passes once it is broken; so too of a standing prop, pot, urn or barrel, which the crosshair stops on until it is smashed, in a dungeon or a patrol (the foot's `seenCourse`) | A third-person eye must not see through a secret |
| The chest | The vault chest in silver with a pale sheen of its own where a vault's is gold; its gain is "Hidden vault" | Reads past gold by any style's light |
| The held map | The map draws only where the feet have stood ([[A Run's Dungeon Map Starts Blank, Shows Only Where You Walked, and Your Mark Casts a Light]]), and a step between two reads of the feet never draws a room, so the vault is drawn only once walked into | A map must not tell the secret |

## What else breaks

| Choice | Chosen | Why |
|---|---|---|
| What smashes | The forged props of the families benches, chairs, tables, side tables, cabinets, shelves, step shelves, racks, wall racks, crates and small crates, a piece of them no more than 2 m across and 1.6 m high (`models::smashed`); and the pots, urns and barrels the rooms now stand (replaced in part by [[The Vast Dungeons as Claude Builds Them]], "The wrecked room": in a dungeon every piece of timber furniture smashes, whatever its size, `models::WOODEN`) | The dungeons' own light furniture and boxes, and the pots and barrels the owner named first |
| What never does | Beds, wardrobes, cupboards, dressers, long tables and shelves, counters, great crates, troughs, hearths, ladders, logs, beams, posts, rock, rubble, standing stones, columns, pedestals, lecterns, thrones, statues, obelisks, ankhs, sarcophagi, tombs, grave slabs, headstones, hangings, every landmark's, fixture's and seal's piece (a table candles burn on among them, so no candle burns over rubble), chests and doorways (replaced in part by [[The Vast Dungeons as Claude Builds Them]], "The wrecked room": in a dungeon the timber among them smashes, its beds, wardrobes, cupboards, dressers, long tables and shelves, counters, great crates, troughs, ladders, beams, posts, lecterns and thrones) | Heavy, stone, or what a room, a puzzle or a find relies on |
| Pots, urns and barrels | No forged family holds them, so the room stands them itself (`dungeon_pots.rs`) and the page turns each on a lathe (`dungeonVessels.ts`): a pot 0.4 m across and 0.5 m high, an urn 0.52 by 0.78, a barrel 0.6 by 0.9 with two iron hoops; clay in fired-clay colour, a barrel in the climate's timber | Zelda's and Diablo's rooms stand them; a lathe is a few rings |
| Which by style | Crypts, sanctums and barrows clay (pots and urns); mines barrels with a pot now and then; halls and cells barrels and pots; caverns and chalk pots and urns with a barrel now and then | Clay where the dead are kept, barrels where work was done |
| Where they stand | In clusters of one to three in a room's corners (a cell with rock on two sides that meet), 0.12 m off both walls, one cluster for each nine cells of a room, one to three; never on a doorway's cell, the way in's, the portal's or the main way's, nor on a cell holding a prop, a fixture or a landmark, nor in the way in's, the end's (the Court's), a seal's or any vault's room; each 0.1 m clear of every rock, solid and piece | Corners leave every way open; a test holds every room still reached on the navmesh |
| How many | Over the 918 patrol dungeons, about 17 pots and urns and 8 barrels a dungeon, beside about 25 smashing props and 1.6 walls; 137 breakables at most, 18 bytes on the snapshot | "A few" in each room that stands them |
| Smashed | A pot shatters into fourteen clay shards and is heard as stone tumbling (`amb.dungeon.rubble`); a barrel breaks into nine planks, heard as breaking wood; each drops, and stands again, as the furniture does | One rule for all |
| Where | Every dungeon of every tier, but an Elite Dungeon's seals' rooms and its end room, where the Court is fought (`unbroken_rooms`) | A seal's floor and the Court's are their encounters' |
| How it breaks | Any player's hit, as a wall: the same hooks, one call each | One layer for both |
| Smashed | It drops out of the ground (one mask, the bits on the wire as the walls', after them), and the page draws its planks thrown a little up and out to lie flat within about a metre of its foot over 1.5 s, in soft dust that thins to nothing (laid among the fight's see-through marks as the hoof dust is); they lie there, blocking nothing, until it stands again; heard as breaking wood (`sea.ship.break`) | An existing recording; dust as the game's other dust |
| What it drops | One smash in five (`SMASH_FINDS`): of those, 55 in 100 a search's Aurem (8 at level 5, paid at once), 30 an Ammo box laid as a kill's is, 10 a healing drink kept as a charge (to the most a fighter carries), 5 a Vestige coloured as a Minor's, thrown out of it as a search's is (`Character::smash`) | "Sometimes dropping something", never more than a plain chest pays (30 Aurem, a Major's Vestige) and under a search's own colour |
| A searchable one | Smashed by a player who has not searched it, it pays them its search, once; every page is told, and it is searchable to no one while it lies smashed, keeping its number when the containers are drawn again, so no one searches it twice in a turn | "Pays its search as if searched" |
| Standing again | With the walls, as the chests are drawn again; never on a living body | One rule for all |
| On the wire | The same `broken` bits: 137 breakables at most over the 918 patrol dungeons, 18 bytes and the vector's 4-byte length a snapshot | Whole each snapshot, as the cache is |
| The patrols | Built: below | |

## What breaks in a patrol

| Choice | Chosen | Why |
|---|---|---|
| What smashes | A patrol layout's props inside its ring of the same families and sizes as a dungeon's (benches, chairs, tables, side tables, cabinets, shelves, step shelves, racks, wall racks, crates, small crates; at most 2 m across and 1.6 m high), indoors and out (replaced in part by [[The Vast Dungeons as Claude Builds Them]], "The wrecked room": a dungeon's room smashes every piece of timber whatever its size, so these families and sizes are a patrol's alone) | One rule inside and outside the dungeons |
| What never does | Its buildings, walls, plinths, set pieces, rock, ruins, trees, gates, tents, carts, the runs' cover (solids, never props), the stores of its public events, and all of a city's or a hub's | Heavy, or what the place and its fights rely on |
| Pots, urns and barrels | Stood by the layout, no forged family holding them: against a building's wall (barrels twice as often as pots and urns) and beside a tent (barrels and pots), up to two clusters of one to three at corners of their own, the dungeons' sizes and spacing | Zelda's and Diablo's villages and camps stand them by walls |
| Where none stands | Before a doorway or any gap in the wall behind (it must be solid from a body's shin to its head along the cluster and 1.2 m past it), on water or ground falling over 0.15 m, within 0.8 m of a way's edge or 3 m of a site, spawn or landing, within 1.2 m of anything else a body meets, or by another cluster | No way, door or pocket of ground closes, as a check on the navmesh round every cluster holds |
| How many | 106 to 246 light props and 64 to 201 vessels a patrol over the nine; the Emerald Tangle fewest, with the fewest buildings | What the walls allow; no cluster is stood where it would block |
| How it breaks, drops, sounds and looks | As a dungeon's: any player's hit, never a foe's; one in five drops; planks and shards over 1.5 s in dust; a pot in the climate's plaster warmed to fired clay, a barrel in its timber | One rule for all; the city's pipelines draw no dungeon colour |
| Smashed | Its boxes leave the room's course and both the page's predictions' (matched to the bit), and the page draws it out of the layouts' city | The page walks where the room's bodies walk |
| Standing again | With the patrol's containers, every 10 minutes, each once no living body stands in its box | A patrol's chests move one at a time; its containers are its reset |
| On the wire | The same `broken` bits, the layout's order: 26 to 60 bytes a snapshot | Whole each snapshot, as a dungeon's |

## The dust

| Choice | Chosen | Why |
|---|---|---|
| Its look | Each puff a round pixel picture nine cells across, densest and palest at its middle, its rim ragged, turned to the eye, its cells thinned away as it settles (as the guns' smoke is laid), stone's grey and wood's or clay's brown | Flat squares read as a pale box, not dust |

Replaced in part by [[Every Patrol Area Keeps All Its Things to Smash]]: every pot, urn, barrel and piece of
furniture a patrol area's villages stand that smashes stays.

Replaced in part by [[More Breakables Stand in the Dungeons]]: a cluster of two or three stands in every free corner
of a room.

Replaced in part by [[The Roaming Animas as Claude Builds Them]]: the Duskraven's bolt is gone, and a crack of the
Shadow Lashes breaks a wall its cone reaches.

Replaced in part by
[[Chests and What Is Searched Give Materials One Time in Ten, the Life Skills Being Where They Come From]]: the hidden
vault's chest holds its resource one time in ten.
