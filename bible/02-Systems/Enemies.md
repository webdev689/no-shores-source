---
type: system
status: live
code:
  - crates/combat/src/fighter.rs#Side
  - crates/foes/src/factions.rs#FACTIONS
  - crates/foes/src/roles.rs#numbers
  - crates/foes/src/roster.rs#ROSTER
  - crates/foes/src/roster.rs#OLD_SALTWORM
  - crates/room/src/saltfang.rs#burrow
  - client/src/combat/saltworm.ts#SALTWORM_STAND_IN
  - crates/foes/src/roster.rs#spawn
  - crates/foes/src/ranks.rs#ranked
  - crates/foes/src/ranks.rs#phases
  - crates/foes/src/ranks.rs#Call
  - crates/foes/src/tell.rs#roar
  - crates/room/src/foes.rs#spawn_asked
  - crates/room/src/foes.rs#call
  - crates/room/src/foes.rs#fall_with_callers
  - crates/room/src/garrison.rs#groups
  - crates/room/src/garrison.rs#stand_garrison
  - crates/room/src/garrison.rs#keep_garrison
  - crates/room/src/garrison.rs#gird_of
  - crates/room/src/dungeon_room.rs#stand_dungeon_garrison
  - crates/room/src/dungeon_room.rs#band_rooms
  - crates/room/src/garrison.rs#raise_garrison
  - crates/room/src/beat.rs#walk_beats
  - crates/room/src/beat.rs#Beat
  - crates/room/src/groups.rs#leader_of
  - crates/room/src/groups.rs#lead_groups
  - crates/room/src/groups.rs#give_ground
  - crates/room/src/groups.rs#arrive
  - crates/room/src/arrivals.rs#by_airship
  - crates/room/src/arrivals.rs#under_crown
  - crates/room/src/arrivals.rs#as_called
  - crates/room/src/arrivals.rs#up_the_way
  - crates/room/src/arrivals.rs#keep_arrivals
  - crates/room/src/stands.rs#stand_sites
  - crates/room/src/stands.rs#lift_sites
  - crates/room/src/packs.rs#pack
  - crates/room/src/packs.rs#room_pack
  - crates/room/src/packs.rs#lay_dens
  - crates/room/src/packs.rs#move_packs
  - crates/room/src/smaller.rs#beside_bands
  - client/src/combat/foeArrivals.ts#arrivalLook
  - client/src/combat/airshipFlight.ts#shipPose
  - client/src/combat/crownLife.ts#crownState
  - client/src/combat/arrivalLooks.ts#layBeam
  - client/src/game/arrivalsView.ts#ArrivalsView
  - crates/room-wasm/src/roster_door.rs#roster_json
  - client/src/rules/roster.ts#rankBand
  - client/src/rules/roster.ts#rankMark
  - client/src/combat/foePlate.ts#FoePlate
  - client/src/combat/statusIcons.ts#foeDebuffs
  - client/src/combat/foeBars.ts#FoeBars
  - client/src/combat/foeBars.ts#bossInFight
  - client/src/player/foeDress.ts#foeDress
  - client/src/combat/foeFigures.ts#FoeFigures
  - client/src/testground/panel.ts#Panel
---
# Enemies

Who a player fights: enemy factions, each with its own types of foe on land and at sea, every foe of a rank that sets
how much it takes, how it defends and which telegraphed blows it throws. The owner decided the ranks and the factions
([[Enemies Come in Five Ranks, After Destiny]], [[Enemy Factions Start With the Grey Tithe]]), and that a Miniboss
throws more often than an Elite, a Boss's called foes fall with it and a garrison leashes to its posts
([[Foes Leash to Their Posts and Fall With Their Boss]]), and that fewer plates show and their size goes with rank
([[Fewer Plates Show, Sized by Rank, After Destiny]]), and that garrisons fight in groups that lead, break and give
ground, after Bungie's ([[Foes Fight in Groups That Lead, Break and Give Ground, After Bungie]]), and that some foes
stand already while others arrive, the Grey Tithe's by airship and the Lattice's under crystal, in varied groups and
more present in patrol ([[Some Foes Stand Already, Others Arrive by the Tithe's Airships and the Lattice's Crystal]]);
the roster, the numbers and how the groups and the arrivals do it are Claude's ([[The Enemies as Claude Builds Them]],
[[Foe Groups as Claude Builds Them]], [[Foe Arrivals as Claude Builds Them]]). How each foe thinks is [[Foes]]; ships'
ranks are [[Naval Combat]]'s. The Lattice, the next faction, has its types in the roster and comes out of the Fissure, a
public event ([[Public Events]]); its look is drawn ([[The Lattice Are the Ruined Ports' People, Overtaken]],
[[Lattice]]).

## Factions

A fighter's side is the players' or a faction's, by its number. Fighters of different sides are enemies: foes of two
factions fight each other as they fight players, and never their own side. The Brig's crew (number 0 for a faction)
fight on the players' side: foes of every faction fight them, and no player strikes them, nor they a player; so do
the crew's own five types (13 to 17), the types a companion fights as. On the prologue's wreck every boarder is the
Grey Tithe's ([[The Wreck's Boarders Are One Side]], [[Pirates Are Replaced by the Grey Tithe]]), each a Minor or a
Major at its own rank's strength but Thule, the boss ([[Prologue]]).

| Number | Faction | Present | On land | On deck | Ships |
|---|---|---|---|---|---|
| 1 | The Grey Tithe | at sea and on land | Runner, Collector, Crossbowman, Enforcer, Marksman, Reeve, High Assessor Corvane, the Elite Dungeons' 18 Bosses | Deckhand, Hookman, Pistoleer, Bosun, Tithe-Mate, Captain Brannoc Thule | Tithe Sloop |
| 3 | The Lattice | on land | Husk, Flicker, Idol, Ravager, Bulwark, Heart | | |
| 4 | Wildlife | on land | Giant Rat, Giant Bat, Giant Spider, Giant Scorpion | | |

The Grey Tithe holds the land: a garrison of its foes stands in every node but the social spaces, on every continent
(below), and its Tithe-Taker comes only with its raid on a hamlet; its ships sail every water but Overlook's home
waters. The Lattice hold none
either: they come under its crowns out of a Fissure while it is open ([[Public Events]]), and their leaders are never
screened. Wildlife, the wild animals, are fodder that roams a patrol's ways and holds a few of a dungeon's rooms (In a
room, below; [[Wildlife Roams as Fodder - Giant Rats, Bats, Spiders and Scorpions]]): they attack on sight, fight the
Grey Tithe where they meet, and are never screened.

## The roster

Each type fights as one of five roles (the behaviour and numbers of [[Foes]]) with its own weapons, and comes in the
ranks listed. Its numbers are its role's as a Major; its rank scales them. In a group a skirmisher is the one that
works round to its target's flank, and a shield-bearer holds the line; a group that sees several players shares itself
out among them ([[Foes]]).

| No. | Type | Role | Right hand | Left hand | Ranks |
|---|---|---|---|---|---|
| 1 | Runner | Skirmisher | `dagger_iron` | `dagger_iron_l` | Minor, Major |
| 2 | Collector | Swordsman | `sword_iron` | `shield_kite_iron` | Minor, Major |
| 3 | Crossbowman | Archer | `crossbow_iron` | | Minor, Major |
| 4 | Enforcer | Brute | `warhammer_iron` | | Major, Elite |
| 5 | Marksman | Archer, standing off half as far again | `thunderlock` | | Elite |
| 6 | Reeve | Captain | `mace_iron` | `shield_kite_iron` | Elite, Miniboss |
| 7 | Deckhand | Skirmisher | `dagger_iron` | `dagger_iron_l` | Minor, Major |
| 8 | Hookman | Swordsman | `axe_iron` (two hands) | | Minor, Major |
| 9 | Pistoleer | Archer | `pistolet` | | Minor, Major |
| 10 | Bosun | Brute | `warhammer_iron` | | Major, Elite |
| 11 | Tithe-Mate | Captain | `sword_steel` | | Elite, Miniboss, Major (the prologue's wreck, and the captain below a Minor's or a Major's boarded deck) |
| 12 | Captain Brannoc Thule | Captain | `sword_ebony` | | Boss |
| 13 | Skirmisher (the crew's) | Skirmisher | `dagger_iron` | `dagger_iron_l` | Minor, Major |
| 14 | Swordsman (the crew's) | Swordsman | `sword_steel` | `shield_kite_steel` | Minor, Major |
| 15 | Brute (the crew's) | Brute | `warhammer_iron` | | Major, Elite |
| 16 | Archer (the crew's) | Archer | `bow_short_iron` | | Minor, Major |
| 17 | Captain (the crew's) | Captain | `sword_ebony` | | Elite, Miniboss |
| 18 | High Assessor Corvane | Captain | `flail_iron` | `shield_kite_iron` | Boss |
| 19 | Crew (the Brig's) | Swordsman | `sword_iron` | | Minor, Major |
| 20 | Crew (the Brig's) | Skirmisher | `dagger_iron` | `dagger_iron_l` | Minor, Major |
| 21 | Wreck-Reeve Oswin Tarr (krakens-grotto's Boss) | Captain | `sword_steel` |  | Boss |
| 22 | Pearl-Keeper Isolde Varne (pearl-tomb's Boss) | Captain | `mace_iron` | `shield_kite_iron` | Boss |
| 23 | Forgemaster Garrick Soot (cinder-deep's Boss) | Captain | `warhammer_iron` |  | Boss |
| 24 | Tithe-Warden Mabry Hollis (hollow-crypt's Boss) | Captain | `mace_iron` | `shield_kite_iron` | Boss |
| 25 | Wrecker Dunstan Black (black-tide-caverns's Boss) | Captain | `axe_iron` |  | Boss |
| 26 | Sister-Assessor Aldith (pale-undercroft's Boss) | Captain | `flail_iron` | `shield_kite_iron` | Boss |
| 27 | Cistern-Steward Corwin Vey (forsaken-cistern's Boss) | Captain | `sword_steel` | `shield_kite_steel` | Boss |
| 28 | Vaultwarden Hesk Amaro (sandworn-vault's Boss) | Captain | `warhammer_iron` |  | Boss |
| 29 | Gaoler Renna Crake (smugglers-labyrinth's Boss) | Captain | `sword_iron` | `shield_kite_iron` | Boss |
| 30 | Barrow-Reeve Tobin Silt (silt-barrows's Boss) | Captain | `mace_iron` |  | Boss |
| 31 | Treasurer Lucan Deeps (deepwater-vault's Boss) | Captain | `sword_ebony` |  | Boss |
| 32 | Factor Odile Coralle (coral-halls's Boss) | Captain | `flail_iron` |  | Boss |
| 33 | Lord-Assessor Edric Barrow (barrow-halls's Boss) | Captain | `sword_ebony` | `shield_kite_steel` | Boss |
| 34 | Digmaster Ulf Hargreave (saltworm-warrens's Boss) | Captain | `axe_iron` |  | Boss |
| 35 | Bog-Reeve Hester Mire (mire-hollows's Boss) | Captain | `mace_iron` | `shield_kite_iron` | Boss |
| 36 | Sluice-Warden Abel Rook (rotwater-sewers's Boss) | Captain | `sword_steel` |  | Boss |
| 37 | Abbess Ylva Frost (frozen-sepulchre's Boss) | Captain | `flail_iron` | `shield_kite_steel` | Boss |
| 38 | Catacomb-Reeve Silas Brine (brine-catacombs's Boss) | Captain | `warhammer_iron` |  | Boss |
| 39 | Husk (Lattice) | Swordsman | `sword_iron` | | Minor, Major |
| 40 | Flicker (Lattice) | Skirmisher | `dagger_iron` | `dagger_iron_l` | Minor, Major |
| 41 | Idol (Lattice) | Archer | `bow_short_iron` | | Major, Elite |
| 42 | Ravager (Lattice) | Brute | `warhammer_iron` | | Major, Elite |
| 43 | Bulwark (Lattice) | Brute | `mace_iron` | `shield_kite_iron` | Elite, Miniboss |
| 44 | Heart (Lattice) | Captain | `flail_iron` | | Boss, with no phases of its own yet |
| 45 | Tithe-Taker | Captain | `mace_iron` | | Elite |
| 46 | Bell (Lattice) | Brute, never moving or striking | | | Minor |
| 47 | The Scrivener (Lattice) | Archer, standing off half as far again | `bow_short_iron` | | Boss |
| 48 | The Steward (Lattice) | Captain | `flail_iron` | | Boss |
| 49 | Bailiff Hask (the first story mission's Boss) | Captain | `mace_iron` | `shield_kite_iron` | Boss |
| 50 | Giant Rat (Wildlife) | Skirmisher | | | Minor |
| 51 | Giant Bat (Wildlife) | Skirmisher | | | Minor |
| 52 | Giant Spider (Wildlife) | Skirmisher | | | Minor, Major |
| 53 | Giant Scorpion (Wildlife) | Brute | | | Minor, Major |
| 54 | The Old Saltworm (the Worm's Throat's den) | Brute: lunge, sweep | | | Miniboss |
| 55 | Portreeve Calder (the second story mission's Boss) | Captain | `sword_steel` | | Boss |

Types 21 to 38 are the Elite Dungeons' Bosses, one each ([[Activities]]): each a Grey Tithe land Captain, the faction
of the dungeon garrison it ends, at Boss rank, fighting in Corvane's three phases under a name of its own over its
bar, dressed as Corvane is.

Types 46 to 48 are the Drowned Vale's own ([[Breaches]]): its crystal bells, which the room keeps and which have no
figure, and its two great foes, the Scrivener in the Idol's body and the Steward in the Heart's.

Type 49 is Bailiff Hask, the Grey Tithe officer at the end of the first story mission's run under the Saltgrass Downs
([[Dungeons]], "A story mission's run"): made as the Elite Dungeons' Bosses are, so he fights in Corvane's three
phases and calls two Minor Crossbowmen behind him at two thirds and two Major Collectors to his sides at one third. He
stands alone in the run's end room, with 0.45 more of his health for each player of the company past the first, as a
Breach's great foes have, grown as the company grows while he stands. He wears the Grey Tithe's own layers in a cut
of his own, iron over leather under a grey tunic and a dark cloak, never the High Assessor's, and his fight plays
Corvane's score.

Types 50 to 53 are Wildlife's ([[Wildlife Roams as Fodder - Giant Rats, Bats, Spiders and Scorpions]]): each bites,
claws or stings bare, as fists, by its role's numbers, with no poison.
Type 54 is the Old Saltworm, the great worm in the den of the Worm's Throat behind the Saltworm Warrens' hollow wall
([[Dungeons]], "The Worm's Throat"). A beast with nothing in its hands, it fights as a Brute but throws its own blows
in its role's place, a lunge and a sweep, and as a Miniboss charges and leaps as well; it never guards or dodges. It
is of the Grey Tithe's side, so the Warrens' own foes coming down the Throat never fight it. The room burrows it:
after 15 seconds of fighting, idle between its blows, it goes under, 6 m below its floor and thinking nothing, out of
every reach; 3 seconds on it rises 2 m from the living player nearest it and fights on. It is drawn from its own forge
pictures ([[Sprite Forge]], [[Lattice]]), its moves played as a Lattice foe's are; where they are missing, as a plain
bare figure in the salt's dun and grey.

Type 55 is Portreeve Calder, the Grey Tithe officer over Tollhaven at the end of the second story mission's run, alone
on the Long Quay ([[Dungeons]], "A story mission's run on land"). He duels in three phases of his own and calls no
one: sweeps and lunges; from two thirds quicker, the charge added, in chains of two; from one third quicker still and
harder, the leap and the ring added. He grows with the company as Bailiff Hask does, and is never killed: beaten, he
runs for his ship and is gone. He is dressed for the quay, iron at the shoulders over leather, a long grey shirt and
tunic and a short grey cloak, bareheaded and bearded, never as Hask or the High Assessor, and his fight plays the
Wrath ([[Mission 2 as Claude Builds It]]).

The Lattice's hands are those of the forge's weapons of the same reach: the [[Lattice]]'s own blades, emitter, maul and
anchor are drawn and dressed over them. A foe may stand under a name of its own in place of its type's, sent with it: a
public event's Warden and Marrow, and the Fissure's crystal growth.

The roles as a Major: Skirmisher 45 health, 18 Grace; Swordsman 70, 35; Brute 130, 70; Archer 50, 18; Captain 160,
60 (with [[Foes]]' other numbers for each).

## Ranks

| Rank | Bar | Health | Grace | Might | Reaction | Parry, block, dodge | Telegraphed blows | Tier |
|---|---|---|---|---|---|---|---|---|
| Minor | red | ×0.6 | ×0.7 | ×0.9 | 4 ticks slower | ×0.5 | none; a shooter never aims | ordinary |
| Major | orange | ×1 | ×1 | ×1 | as its role | ×1 | half its role's, rounded up, gap-closers last | ordinary |
| Elite | yellow | ×2.2 | ×1.6 | ×1.15 | 2 ticks quicker | ×1.25 | all its role's | elite |
| Miniboss | yellow | ×4 | ×2.4 | ×1.25 | 3 ticks quicker | ×1.4 | all, and a melee role's charge and leap | elite; feints; a second phase |
| Boss | the boss bar | ×7 | ×3.5 | ×1.35 | 4 ticks quicker | ×1.5 | by its phase | elite; feints; three phases |

Parry, block and dodge together never pass 0.85, scaled down evenly past it; a reaction is never under 13 ticks. The
elite tier is [[Foes]]' (quicker wind-ups and cooldowns, one blow in three iron, chains).

- **A Miniboss's first phase**: cooldowns ×0.8, so it throws its blows more often than an Elite. A Captain against a
  player standing still throws about 7.4 telegraphed blows a minute as a Miniboss and 6.8 as an Elite; at the Elite's
  cooldowns the Miniboss threw 6.4, its feints taking the place of chains, which follow only a blow that landed.
- **A Miniboss's second phase**, at 35% of its health: a roar, then wind-ups ×0.75, cooldowns ×0.6, might ×1.25, and
  chains of two.
- **A Boss's three phases** are its type's own, changing at 2/3 and 1/3 of its health. A phase may call foes: it
  names their type, their rank, how many, and whether they stand beside the Boss (in pairs, 1.5 m either side, each
  pair 1.5 m farther out) or behind it (3 m back, then the same either side). Called foes face the way the Boss
  faces, alert toward its foe, while the room's living foes leave room under its limit. When the Boss falls, the foes
  it called fall in the same tick, each told as slain, and lie their ten seconds as any foe does: each fight with it
  starts clean, and every phase's call comes. Called foes have no post: they never leash ([[Foes]]).
- **A garrison's Boss or Miniboss walking home** to its post, leashed or its search let go, goes back to its first
  phase as the walk begins: its numbers, blows and chains are that phase's, a roar owed is dropped, and the foes it
  called fall as at its death. It roars into no later phase on the way. Its next fight has every phase and call again,
  but the foes it calls after a leash drop nothing, so pulling it to its leash again and again pays no more
  ([[The Audit's Leftovers Are Fixed as Claude Suggested]]).
- **Captain Brannoc Thule's**:
  1. **The blade**: sweep and lunge, feints, chains of one.
  2. **The boarding**: adds charge and leap; wind-ups ×0.85, cooldowns ×0.8, chains of two.
  3. **The last stand**: adds slam and ring, both iron; wind-ups ×0.75, cooldowns ×0.6, might ×1.25 more, chains of
     two; and he calls his crew: two Minor Deckhands beside him.
- **High Assessor Corvane's**:
  1. **The levy**: sweep and lunge, feints, chains of one; his shield up while he waits his turn.
  2. **The summons**: adds the slam, iron; wind-ups ×0.85; and he calls two Minor Crossbowmen behind him.
  3. **The seizure**: adds charge, leap and ring; wind-ups ×0.85, cooldowns ×0.6, might ×1.25 more, chains of one;
     and he calls two Major Collectors beside him.

  Each change of phase is a roar of 1.2 s (an iron ring about its feet) as soon as it is free, owed until its wind-up
  begins (a foe knocked down first roars once it stands), and as it begins the phase's numbers hold (its wind-ups,
  cooldowns, might, chains and blows), its Grace is made whole and the foes its phase names called; a Boss killed in the
  step its roar begins calls none. Phases advance one at a time, so a blow that cuts through two roars twice.

Each Boss: 1,120 health, 210 Grace. Thule fights with an ebony sword, Corvane with an iron flail and a kite shield.

## In a room

On a course, a player asks the room for a foe by type and rank (a rank the type does not come in takes its first); the
room stands it 5 m before them. A node's room stands its garrison as it opens ([[Server]]) and takes no such ask, but
one a page playing alone runs is told to take them, for trying a fight on the node's land ([[Game]], `?offline&foes=`).
Every foe stands on the surface its place on the navmesh was found on: a block's top within a step of it, else the
ground. The room sends each foe's type, rank, faction, phase and alert state. The rules hand the browser the roster
through WebAssembly, so names, factions and weapons are read in one place.

**A garrison** is a node's groups of the Grey Tithe's land foes, by the node's kind:

| Kind | Groups |
|---|---|
| Patrol area | three or four groups of two to four, each foe a Runner, Collector or Crossbowman, Minor or Major; and beside them two or three smaller groups (below), the square standing 16 at most |
| Mission | the same, and a group of an Elite Enforcer and an Elite Reeve |
| Dungeon | three or four groups of two to four Majors and Elites (a Runner, Collector, Crossbowman or Enforcer Major; an Enforcer or Marksman Elite), and a Reeve as a Miniboss alone at the farthest post |
| World boss | High Assessor Corvane at the farthest post, with four Majors about him (Runners, Collectors, Crossbowmen or Enforcers) |
| Social space | none |

- **Who stands where** is drawn from the room's seed, the course's mixed with the node's id, so every machine stands
  the same garrison in the same places.
- **A patrol's smaller groups** (`smaller.rs`), drawn from a stream of their own after its bands, each kept only while
  the square stands 16 or fewer: a lone Crossbowman sentry, a lone Runner scout, a Collector and a Runner, a Collector
  and a Crossbowman, two Crossbowmen on watch, a Collector and two Runners; the lone foe a Major, the first of a pair
  or three a Major and the rest Minors. The sentry and the watch hold their posts, their first facing the nearest spawn,
  the rest round it facing out; the others walk beats as any group does.
- **Levels and shields** ([[Garrisons Take the Gear Loop's Levels and Shields]]): each foe stands at a level drawn
  evenly from its island's band ([[Gear]], "Where foes stand"), raised by the difficulty its voyage set out at, and one
  foe in five, a Boss or a Miniboss never, with a shield of an element drawn evenly, holding half its health and growing
  back once broken and left ten seconds unstruck ([[Gear]], "Elements and shields"); both are drawn
  from the node's id, so a group stands again with the same. Its level sets its power against a player's gear, and its
  rank multiplies on top: a Grey Tithe Elite at level 13 has 2.2 times a Major's health, times 1.07 to the 13th (2.41),
  5.30 times in all, and its blow is 1.15 times a Major's, times 2.41 on a level-13 player with no Defense. A Boss's
  called foes fight at its level, with no shield. A kill pays every player whose blow landed in its last ten seconds, as
  any foe's does ([[Gear]], "In the rooms").
- **The posts** are on a 5 m lattice over the room's navmesh, 10 m inside the section's edge and 5 m inside the
  mesh's square, 20 m apart. Each group draws its post from those left; a Reeve alone and a world boss take the one
  farthest from the nearest spawn, but a ringed world boss's group holds the middle of its arena, on a mesh baked
  there ([[Boss Rings]]). A point its group cannot stand at is passed over, and only a post that stands
  clears the points within 20 m of it. Every foe stands at least 25 m from every spawn, inside the section, idle.
- **A patrol zone's landing** is a safe place to arrive: no foe starts a fight with a player standing within 15 m of a
  spawn there, past its boardwalk, stores and signpost and short of every guard, until that player strikes from it; a
  fight brought into it goes on, so it is somewhere to arrive, not to hide. A spell cast is a strike. Its leave comes
  back once the player has left it and come back, or has stood again (`Room::left_be`,
  [[Each Patrol Zone Has a Built Landing Site, Its Guards Beyond It]]).
- **Territories and runs** ([[Patrol Foes Hold Territories Across the Zone, and None Comes on a Timer]]): a patrol
  zone's layout marks foes' sites, and its room stands a group of the Grey Tithe at each: its territories across the
  zone, every area but where players arrive or pass (its landing, gates and entrances), where folk live and work the
  land (a hamlet, a farm or a mill, which hold civilians only: [[Game]], "A patrol zone's folk"), where public events
  are fought (wilds), a Breach's hollow and a guild's plot, at the area's middle ([[Layouts]],
  "How a layout is planned"); and its runs' beats short of their end arenas, which hold their objective's site
  ([[Layouts]], "Runs"). One in the garrison's own square stands none, its ground held already, and none within 60 m of
  the edge of a public event's ground, which the event's own foes hold. A site's group stands when a player comes within
  150 m of it while it stands none, none is within 40 m, and the room's living foes leave room for all of it, on a
  navmesh baked round the site then, a slice a tick, as a quest's place's is ([[Navmesh]]): within a second or two, a
  keep's walls and floors within three. So no bake slows a room's opening. It is drawn as a
  patrol's other groups are (two to four Runners, Collectors and Crossbowmen, Minor or Major, at the island's levels,
  raised by the seas, a shield drawn as any foe's), from the room's seed and where the site is, so every machine
  stands the same; it stands round the site's middle, or the nearest point of the lattice within 20 m where its foes
  have room, walks a beat over the lattice round it, and stands again as any cleared group does, by airship under
  the open sky once no player is within 40 m. One no player, standing or fallen, has come within 220 m of for 90 s,
  its foes all idle and none arriving, is let go with its post, out of sight, cleared or not, and stands afresh,
  already on the ground, when a player next comes within 150 m: so a zone's territories stand where its players are,
  within the room's limit (`lift_sites`). A patrol's landing's own groups, its bands and smaller groups, are let go
  the same way ([[The Landing's Groups Are Let Go as Territories Are]]), their posts kept, and each stands again as it
  was laid, already on the ground, when a player next comes within 150 m and none within 40 m, its places in the
  meantime the rest of the zone's (`stand_own`). A mission's, a dungeon's or a boss's node stands none. A site's group
  is a band, never one of the smaller groups.
- **Wildlife's packs** ([[Wildlife Roams as Fodder - Giant Rats, Bats, Spiders and Scorpions]]): a patrol lays its dens
  once its sites, places, landings and public events are known: a point of a way each 150 m along it, 60 m past every
  place's reach, 100 m from every Tithe site and every other den, 80 m from every landing and every dungeon's entrance,
  inside its section and outside its own square, and 60 m past each public event's ground, twelve at most. Three hold a
  pack at a time, drawn from the room's seed apart from every Tithe draw. A pack is of one kind, drawn evenly: three or
  four giant rats, two or three bats, two or three spiders, or one or two scorpions; rats and bats all Minor, a pack of
  spiders or scorpions led by a Major. A den holding a pack is a site and stands it as a territory stands its band, at
  the island's levels, already on the ground, walking a beat along its way, and is let go as a territory is. A pack is
  never made whole and never comes by airship: 120 s after its last animal fell it moves to a den holding none, not its
  own, with no player within 150 m, and stands there when a player comes near; with no such den, its own once no player
  is within 150 m of it. A den whose ground holds no post for its pack is given up, and its pack moves on as a fallen
  one does. So a killed pack is replaced where no player sees it (`lay_dens`, `move_packs`).
- **The beats**: every group patrols a beat from its post but a Boss's or a Miniboss's, which holds its post, the
  fight a player seeks out at the node's far end, its phases calling foes about it in a known place. A beat is the
  post and up to three more points of the lattice, each 12 to 30 m from the one before and 10 m from every other,
  drawn from the room's seed apart from the posts, so every machine walks the same beats and drawing them moves no
  post. The way between points is the navmesh's, and each metre of it stays inside the section, 2.5 m inside its
  edge, and 27.5 m from every spawn; a point with no such way is given up, and a group with no second point holds
  its post. The group walks its beat at a stroll, 0.35 of a walk, its first foe leading on the way and the rest on a
  half ring 2.5 m behind it, each finding its way to its place by the room's routes; a place is the navmesh's point
  nearest it on the ground's level, else on its leader's, so beside a leader on a ledge or a ramp a foe keeps a place
  of its own there. It pauses 4 s at each point,
  its foes facing out from their leader and the leader the way on, then walks to the next, and from the last back to
  its post and round again. It halts while any of its foes is stirred, fights or walks back to its place, and waits
  for one more than 4 m from its place. A group that holds its post stands 2.5 m round it, each foe facing outward,
  a leader in the middle facing the nearest spawn.
- **A forged dungeon's garrison** ([[Dungeons]], "In the rooms") stands where the Forge puts foes rather than on the
  lattice: the Reeve, a Miniboss, alone in the end room, facing the way in; in each other room past the way in's, a
  band drawn from the dungeon's foes above, one for each ten of the room's cells, rounded, two to four, each on one of
  the room's free cells nearest its middle, those its props leave, its quiet cells first, facing out from the middle.
  When the bands and the Reeve would pass the room's 24, the rooms of the main way stand theirs first, the most that
  fit spread evenly along it; then each vault while foes remain; then the other rooms, the most that fit spread evenly
  along the walk ([[Dungeons]], "In the rooms"). A dungeon has no lattice to draw beats from, so its bands hold their
  posts. Its levels, shields, leash and standing again are any garrison's, at its patrol's island band. One band room
  in four, never the end room, holds a pack of Wildlife of as many animals in place of its band, at the same places,
  ranked as a patrol's pack, drawn from a stream of the room's own after the bands, so every band stays as it was
  drawn; a dungeon of two band rooms or more where none drew one holds one all the same, its room drawn
  (`pack_rooms`).
- **The leash**: a garrison foe, a world boss and its escort too, gives its fight up (never inside a boss's ring while
  it stands, [[Boss Rings]]) once its target stands 50 m from its
  place in its group or, farther than 14 m from the foe, stands on the ground off the room's navmesh
  ([[A Foe Gives Up Only When the Player Is Far Away]]), and walks back there, healing as it goes, to stand idle again;
  one whose search finds no one walks back the same way ([[Foes]]). Its group halts where its fight began, so it walks
  back to its place round that spot, and the group walks its beat on once all its foes are idle in their places. It is
  still its group's: a walk home never clears a group or stands it again.
- **Its leader** is its highest rank, a Captain first among equals, else the first of them. When it falls, every other
  foe of its group that is stirred and not walking home breaks, once each time the group stands: one of them that fights
  a target rages (a brute first, then a skirmisher, then a swordsman, the one nearest its target; never a shooter or a
  captain, and none if one of them rages already), and the rest fall back to cover for 8 s, breaking by their role where
  there is none ([[Foes]], "Its group").
- **Its breaking point**: once half the foes it stood have fallen, a garrison's group (never a wave) defends its ground
  until it stands again: its places gather back at its post (at its fallback point or the last stand while its garrison
  gives ground there), its foes fighting elsewhere fall back to them, each fighter hand to hand holds near its place,
  coming for a target that stands near it a while, and its shooters hide longer between their looks out ([[Foes]], "Its
  group"). In a patrol zone, as a Destiny patrol area resets once no one is near, it is made whole once no player has
  come within 40 m of its post for 120 s, its living foes are idle and the living foes leave room for its fallen: they
  stand at their places, it is led afresh, defends no more and walks its beat again.
- **The Grey Tithe's tactic**, its shield front: its shield-bearers hold the line before their target, and a leader that
  fights hand to hand, under a Miniboss, is screened by its lower ranks that fight hand to hand. While one of them that
  is not broken fights at its target, within its range and neither falling back nor holding ground away from it, the
  leader waits behind them, right behind the nearest shield-bearer of them, and lets them take the turns; once none of
  them stands unbroken, it goes in at once. A Miniboss or a Boss fights from its first phase, its escort screening
  nothing, and a shooter leads from where it shoots ([[Foes]], "Its group").
- **A mission's or a dungeon's garrison gives ground** as one encounter, by the share of the foes it stood that stand
  (its waves not counted). More than three quarters standing, it holds its territory: each group its own post and beat.
  More than half, it falls back: each group's places gather 2.5 m round its fallback point, a place each kept as others
  fall, halfway along the navmesh's way from its post to the last stand's post, the post farthest from the spawns (its
  own post where that point is off the mesh, outside the section or within 25 m of a spawn). Less, it makes its last
  stand: the last stand's group at its places there and every other of its foes on one ring 5 m round it, a place each
  kept as others fall, all defending (its waves come on, for the players), led by the highest rank standing as it
  begins; that one's fall breaks every foe there; groups standing again at its last stand take a leader afresh. As
  groups stand again the share rises, and they go back.
- **A mission's waves**: as its garrison falls back, a wave comes, and another for its last stand, both at once if it
  gives up both at once: each a band drawn as its bands are (two to four Runners, Collectors and Crossbowmen, Minor or
  Major), each wave its own, at the island's levels, a shield drawn as any foe's, brought by airship ("Arrivals"). It
  stands at the open point of the post lattice nearest the players that is at least 25 m from each of them, 20 m from
  every wave standing and 10 m from every foe and the place it keeps to, hunts the nearest player standing and seen, and
  holds there: its places are where it stood. A wave has its own leader and break, but no breaking point: it comes on
  whatever it loses. It never stands again once fallen. It comes once each time the garrison holds its territory, but
  not while a wave of before stands, not with no player standing and seen to hunt, and only while the room's living foes
  leave room for all of it; a garrison sent away calls none. No two places a garrison gives ground to stand within 1 m
  of each other or of a wave's where the floor round them has room: each is tried round three rings of twelve, 2.5 m
  apart, and in a pocket too small for them all the last go on their ring regardless.
- **The ways' patrols**: in a patrol zone whose brief asks for them (the Saltgrass Downs), a foes' site on a way
  ([[Layouts]], "How a layout is planned") stands its band as a territory's does as a player comes near, and walks
  its beat along the way, over the points of the room's lattice within 4 m of it, and each metre of its ways between
  them within 4 m too, so it keeps to a bend the mesh's way would cut across; the held map marks none, as it walks
  ([[Held Map]], "On land").
- **Standing again**: a group whose last foe has fallen stands again by airship under the open sky ("Arrivals"),
  whole and idle at its places at its post and its beat begun again from there, 120 s later (a group with a Miniboss or
  a Boss, 10 minutes later, so neither is farmed:
  [[Bosses and Dungeons Drop Items, Clears Pay, and Shapes Come From the Week's Abyss]]), once the room's living foes
  leave room for all of it: in a patrol zone's open land on time, around any players still at its post
  ([[The Saltgrass Downs Plays as Destiny 2's EDZ, Its Three Landing Zones Spread Across It]]); in a dungeon, a run or a
  mission's node once no player stands within 40 m of its post. In a dungeon run a band whose fall won a checkpoint
  holds its ground instead while anyone is in the room; elsewhere, a mission's group among them, its checkpoint falls
  back as it stands again ([[Revives]]).
- **The limit**: a node's room holds 24 foes, its garrison and every foe its Boss calls counted; a patrol's 32, 8 more
  for its territories standing near its players (48 in a zone that holds public events); a course's room 12.
  Only the living count when a group stands again or a Boss calls, so the fallen, lying their ten seconds, never
  hold them back.

## Arrivals

Some foes stand already and others arrive, as in Destiny
([[Some Foes Stand Already, Others Arrive by the Tithe's Airships and the Lattice's Crystal]]; every number Claude's,
in [[Foe Arrivals as Claude Builds Them]]). Already standing: a garrison as its room opens, a site's or a quest's
group as a player comes near, an escort's ambush and a step's watchers, a dungeon's bands, the prologue's boarders,
companions, and a foe a page asks for. The rest arrive (`arrivals.rs`):

- **By airship**, the Grey Tithe's, under the open sky (a node's land or an island's; nowhere else, where they stand as
  they are stood): a garrison group standing again, a half-fallen patrol group's fallen, a mission's waves, the raid's
  waves and its tithe-taker ([[Public Events]]), a quest defence's waves ([[Quests]]), the War Horn's Assessor and his
  four ([[Outposts]]), and a territory's group retaken (above). No foe comes on a timer
  ([[Patrol Foes Hold Territories Across the Zone, and None Comes on a Timer]]). A ship carries six at most; it comes in
  toward the nearest living player (swung up to 0.6 rad off that line), its flight 8 s; it hangs 16 m over the middle of
  its foes' places, lets the first down 1 s after it hangs and each next 0.5 s after, each built over 1 s; it lingers
  1.2 s after the last stands and flies on for 9 s. A ship to ground another's is over (within 40 m) sets out 1.5 s
  later and hangs 24 m abeam of the first, either side in turn, clear of its outriggers.
- **Under a crown**, the Lattice's: the Fissure's waves and its Warden, the Sunken Gate's Waking and the Bulwarks it
  sends to claim a mooring, and the Drowned Vale's waves, a crown over each mouth or perch they come out of. It forms
  over 1.2 s; each foe begins forming 0.25 s after the one before and forms over 1.3 s; it holds 0.6 s after the last
  and breaks over 0.8 s.
- **Called**: a Boss's called foes are built where they stand, over 0.6 s.
- **From below**: a boarded deck's captain climbs up at its companionway over 0.9 s ([[Sinking and Boarding]], "Its
  goals").
- **Up the way**: a story mission's fight's later stage comes on foot from deeper in, standing out of sight on the way
  on past the post's room, whole, held 0.5 s (`WAY_IN`) before it moves; its arrival carries which stage it is, from 1
  ([[Dungeons]], "A story mission's run").

A foe arriving neither thinks, steps nor hears (no noise reaches its brain), breaks with no fallen leader, and holds
its group's beat, is in no foe's sight, and no blow, shot, spell or telegraphed blow touches it until it lands; it
counts among the room's living foes. As it lands it takes up the hunt it came with at its
target as it stands then. The room sends each foe's arrival (what brings it, its number, the tick it is let down and
the tick it lands) and each airship and crown whole while it lasts (`ArrivalSeen`: where its ground is, the way it
comes, how high it hangs, and the ticks it set out, hangs, lets its last go and is gone).

## On screen

- **A Miniboss and a Boss stand larger** than the ranks under them
  ([[Bosses Stand Larger, Shields Regrow on More Foes, and Land Hides Plates]]): a Miniboss is drawn 1.25 times its
  type's size, a Boss 1.5 times (a Lattice foe's own size grown alike), and what stands on it grows with it: its plate
  and the line to its head a plate is seen by, its parry ring, "Dodge!", a stagger's stars, the Exposed diamond, a
  Lattice foe's looks and wave (`rankSize`). Only the drawing grows: the rules' body, its hit box and its reach, stays
  its type's, and the crosshair rests on that body.
- **A beast stands its own height**, not a man's
  ([[Wildlife Roams as Fodder - Giant Rats, Bats, Spiders and Scorpions]]): Wildlife's are drawn from their own
  pictures in their own moves (`combat/beasts.ts`), and what stands over a man's head stands over a beast's own top
  instead (its stature, the rat 0.8 m, the bat in flight 1.5 m, the spider 1.35 m, the scorpion 1 m): its plate, its
  parry ring, "Dodge!", its stars and diamond, and the soft lock's mark, which sits as far up its body as on a man's
  chest (`headShare`, `lockHeight`).
- **Over each foe**, just over its head (1.9 m over a man-sized foe's feet, over its parry ring round the head), its
  plate in the [[Interface]]'s kit: its level in a square at the left (empty for a foe of no level;
  [[Foes Show Their Level, Patrol in Groups and Climb]]), and to its right
  its type's name above a thin bar of its health, red for a Minor, orange for a Major, yellow for an Elite and a
  Miniboss, over a dark trough with a hairline edge. An Elite has one brass chevron beside its name, a Miniboss two. A
  "?" stands before the name while it is suspicious or searching, and a "!" for a second when it turns alert ([[Foes]]).
  An ally on the players' side (the Brig's crew) has its bar in green and no "?" or "!".
- **Over a figure, a plate's size goes with its rank**, as Destiny's bars do
  ([[Fewer Plates Show, Sized by Rank, After Destiny]]): a Minor's bar short and thin, a Major's as a ship's, an
  Elite's and a Miniboss's longer and cut in thirds ([[Interface]]). A Miniboss's second phase, at 35%, comes just over
  its lower third.
- **Plates are never overbearing.** The cone round the crosshair shows one plate: the foe whose body the crosshair is
  on, the nearest of them, else the foe in sight nearest it, within 6 degrees of its body (a Boss there takes the cone
  and shows none over its head); the foe the soft lock holds shows its plate wherever it is, and so do the foes fought
  in the last 6 s, theirs fading as the target plate does. None is seen through a block or the land, nor past 60 m; each
  shrinks with distance as its figure does ([[Interface]]; [[Plates Stay Light and Bars Do What Enhanced Plus Does]];
  Claude's calls in [[Plates as Claude Shows Them]]).
- **Plates never overlap**, but for one fading out of the cone, which holds its place for its quarter second. The
  nearest foe's stays over it, in front; a farther one that would cover it is lifted just clear, and the plates hold
  still from frame to frame ([[Interface]]).
- **Plates stand still however far out.** Each is placed through the camera's matrix kept in 64-bit numbers
  (`shiftedExactly`): out at sea, some 2,800 km from the world's origin, a 32-bit matrix rounds its offset to a quarter
  metre, enough to shake a plate some 30 px as the camera moves.
- **The boss bar**: for the nearest living Boss that is alert or struck, the same plate wide across the top of the
  screen: its level, its name and faction, "Phase n of 3", its health in yellow marked at 2/3 and 1/3, and its Grace
  track under it. A Boss has no plate over its head.
- **The target plate**: the foe the player is fighting (struck, locked or winding up at them), the same plate at the
  top with its Grace track under its health, beneath the boss bar while one shows; it fades 6 s after the last
  exchange ([[Interface]]).
- **A blow's harm reads** on the target plate and the boss bar as a strip held where the bar stood and a piece
  breaking off and falling; a blow's number carries what it did besides ([[Interface]]).
- **Its debuffs** stand beside the bar of every plate of it, over its head, on the target plate and on the boss bar:
  an icon for its Expose in Cosmic purple and its Charge in Volt blue, and once a Charge ends, a faded Charge while it
  cannot be Charged again, each over a thin line that shrinks as its time runs out ([[Combat]], "Statuses";
  [[Interface]]). A Charged foe's Grace track says "Charged". A Veiled player is no foe's target ([[Foes]]).
- **A group's break** shows in how its foes move, with no blurb over them
  ([[Foes Fight in Groups That Lead, Break and Give Ground, After Bungie]]): the broken fall back or run, and the one
  that rages charges in, its guard down.
- **Their dress**: the Grey Tithe in grey over leather or iron by role (Runner and Deckhand in leather; Crossbowman
  and Pistoleer women in leather; the Marksman under a grey hooded cloak; Collector and Tithe-Mate iron under a grey
  surcoat; the Hookman in leather and a vest; the Enforcer in full iron and a short grey cloak; the Bosun in iron with
  a grey sash; the Reeve in iron with a grey surcoat and cloak; Thule in full steel plate, a grey surcoat and a long
  grey cloak; Corvane in full iron plate, a grey surcoat and a long grey cloak), its bareheaded men bearded (the Runner
  in stubble, the Tithe-Taker in a moustache, the Deckhand, the Hookman and the Bosun in a full beard,
  [[The Game's Own People Wear the New Hair and Beards, as Claude Chooses]]); the crew's own five types in the Test
  Ground's first foes' clothes. A page may dress a foe in clothes of its own instead, its type's weapons drawn: the
  wreck dresses its crew as the Brig's hands ([[Prologue]]).
- **Arriving**, a foe is drawn only once it is let down or begins forming, and wears no plate, nor stops a player's
  aimed shot on the page, until it lands. A
  Grey Tithe foe is built from the feet up as a player arriving is, each 2 by 2 cell white as it lands and then a
  moment ember, in a beam from its airship's hatch, a ring of light at its feet and dust thrown up as it lands; a
  Lattice foe forms from the head down, its cells landing in its crystal, a thread of its crown's light down to it. A
  captain from below a deck rises through its planks from 1.8 m under, a step on wood heard as it begins; a foe up the
  way stands whole as it comes, a step on stone heard.
  The airship and the crown are the [[Modules]] `tithe-airship` and `lattice-crown`, drawn by the event props' drawer
  as `arrivalsView.ts` flies and grows them (`airshipFlight.ts`, `crownLife.ts`): the ship banks, pitches and bobs, its
  thrusters burn and its stacks smoke as hard as it drives (`arrivalLooks.ts`), its fires light the ground round it at
  night; the crown grows out of its heart, its crystal drawn in out of the air, and breaks in the Lattice's wave, its
  shards falling to the land under each and sinking. The page runs the room's ticks on between its snapshots, eased
  onto each and never stepped back (`foeArrivals.ts`), so a ship's flight and a foe's build run smoothly. Each is heard
  from recordings the owner picked, a beat it was long past when first seen not heard
  ([[Foe Arrivals as Claude Builds Them]]); the airship's engines and hatch and the crown's forming borrow recordings
  picked for other things until the owner picks their own on the sound sheet (`arrival.*` in
  `content/audio/freesound.json`), each then heard in place of the ones it borrowed.
- **The [[Test Ground]]'s panel** picks a faction, a type (marked land or deck) and one of its ranks.
- **In the [[Game]]**, on foot in a node, every foe its room holds is drawn and fought as on the Test Ground.

## Limits

- A garrison stands within its room's navmesh, a 70 m square by the first spawn (and a ringed boss's on its arena's),
  never across the whole section:
  baking a section's whole ring costs more time and memory than a room has. A garrison foe gives up a player who
  leaves the mesh more than 14 m from it; a foe a player asked for, or one a Boss called, chases them off it and walks
  straight.
- Outside a patrol zone's open land a cleared group stands again only while no player is within 40 m of its post, so
  a player waiting nearby holds it.
- A wave is brought by airship and set down at least 25 m from every player: its room's navmesh has no ground beyond
  its square to walk it in from.
- An airship and a crown are the page's drawing alone: nothing meets a ship's hull, and the room knows only the
  ground a ship brings its foes to and its ticks; on its way in and out the page keeps it 12 m over the land under it.
- A wave the room's limit leaves no room for does not come later, once foes have fallen, until its garrison holds its
  territory again.
- A group's leader is fixed as it stands: a leader walking home or leashed still leads it.
- Only the Sloop's hull for every rank of ship ([[Hulls]]).
- The Hookman's axe takes both hands, so he carries no shield.
