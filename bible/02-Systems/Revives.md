---
type: system
status: live
code:
  - crates/room/src/revive.rs#REVIVE_TICKS
  - crates/room/src/revive.rs#raise_the_dead
  - crates/room/src/revive.rs#darkness_for
  - crates/room/src/revive.rs#stand_up
  - crates/room/src/respawns.rs#near_where_fell
  - crates/room/src/checkpoints.rs#Checkpoint
  - crates/room/src/checkpoints.rs#doorway_of
  - crates/room/src/checkpoints.rs#holds_ground
  - crates/room/src/checkpoints.rs#landing_of
  - crates/room/src/checkpoints.rs#give_up_landings
  - crates/room/src/encounters.rs#court_start_over
  - client/src/game/footRevive.ts#reviveHere
  - client/src/game/footRevive.ts#fallenOf
  - client/src/game/footRevive.ts#ReviveNotices
---
# Revives

A player who falls in a fight lies where they fell until another player revives them or they respawn, as in Destiny
([[Fallen Players Are Revived as in Destiny]]). A respawn stands them near where they fell in a patrol zone and at
the last checkpoint in a dungeon or a mission
([[Activities Keep Checkpoints, and Patrol Zones Respawn the Player Near Where They Fell]]). The numbers and words are
Claude's ([[Revives, Respawns and Relogs as Claude Shapes Them]]). The room judges all of it ([[Server]]); the page
shows what the room says.

## How it works

- **Falling.** A player whose health runs out in a fight is down (combat's `Dead`): they lie where they fell, their
  inputs taken without steering them. A death past a node's section or by a fall in a social space is [[Reach]]'s and
  stands again only by its own respawn.
- **Revived.** Another player in the room, alive, on foot and not riding, who holds Use within 2.5 m across and 2 m up
  or down of the fallen body (`REVIVE_REACH_M`, `REVIVE_RISE_M`) holds a revive. Each input says whether Use is held
  (`revive`); a hold counts a tick of the room's clock at a time and, at 120 ticks (2 s, `REVIVE_TICKS`), stands the
  fallen player where they lay. Letting go, leaving the reach, falling or mounting lets it go, and it starts again from
  nothing; a blow taken does not. Each ally holds on over the player they were reviving, or takes up the nearest within
  reach no one else revives, so one fallen player has one hold.
- **Respawned.** Once they have lain 4 s (`RESPAWN`), the fallen may ask to respawn (`respawn`), as the page asks when
  Respawn is pressed; nothing stands them up unasked, but in a room with no section (the Test Ground, the prologue's
  wreck), whose page never asks. Where they stand (`stand_again`):
  - At their activity's checkpoint, once one is won (below).
  - In a patrol zone or a world boss's node, near where they fell (`near_where_fell`): of the section's spawns and the
    points every 25 m along the node's ways (`ALONG_M`), each 8 m or more inside the section with room for a body, the
    one nearest the fall with no living foe within 25 m, facing where they fell; where a foe stands by every one, the
    spawn nearest them.
  - Anywhere else, the section's spawn nearest them, or the room's spawn.
- **Standing up**, either way, is whole with every healing charge, inside the section, a fall measured from where the
  feet stand, the foes leaving them be for 3 s unless they strike first (`stand_up`). Everyone is told: `Revived`
  (35), its striker the ally, or `Respawned` (9).
- **Checkpoints** (`checkpoints.rs`). A dungeon lays one at each room whose band stands, and in an Elite Dungeon one at
  each seal's room and one at the Court in its end room: each at the doorway cell the walk from the way in enters its
  room by, facing in from the cell before it (`doorway_of`). One is won while its band has fallen, its seal is broken,
  or the Court's Boss has woken; in an Elite Dungeon with no seal, whose Boss stands awake from the first, the Court's
  is won once a living player has stood in the Court with it. A mission lays one at each of its garrison's posts, won
  while its group is cleared, along by its distance from the first spawn. The fallen stand at the one won farthest
  along, before any at the way in; every player is told `Checkpoint` (36) as the one used moves on. In a run's own room
  (`holds_ground`) a band or group whose fall won a checkpoint holds its ground: it does not stand again while anyone is
  in the room. In a shared room it stands again as any group does, and its checkpoint falls back to the one won before
  it ([[Enemies]], "Standing again").
- **A great space's landings** (`landing_of`; Claude's calls in [[The Vast Dungeons as Claude Builds Them]]). A
  dungeon lays a checkpoint at each of a great space's two landings, facing into the space at its way in and out of
  it at its way out. Each is won for good once a living player's feet stand on the ground within half a cell (1.6 m)
  across and 1 m up or down of it, so a missed leap costs the space, not the run. A dungeon's checkpoints rank by the
  step of the main way a walk to their ground leaves it at (`progress`), so none won before a space outranks its far
  landing. A band standing again, in a shared room or at an Abyss wipe, gives up every landing won farther along than
  its own checkpoint (`give_up_landings`), so no fallen player stands past it.
- **Darkness zones** (`darkness_for`). A body lying on a cell of an Elite Dungeon's Court while its Boss stands, at
  Elite or Abyss (`court_dark`; at Normal the Court is no darkness zone: a company down there stands again by its own
  asks at the Court's checkpoint, and the Court runs on as it stood), or anywhere in an Abyss run with no revive left,
  takes no ask to respawn: only an ally stands them up. One fallen outside the Court, come back down at the way in, may
  still respawn. When every player the room judges (those it keeps, where it keeps anyone) is down while the Court is
  dark, below Abyss, the last of them for 4 s (`RESPAWN`) so the company sees itself fall, each is told `FellBack` (37),
  shots, blows waiting and spells are dropped, every player stands whole at the Court's checkpoint, and the Court starts
  over (`court_start_over`: its waves gone, its ward, anchors and Fury as they first were, its Boss stood again whole
  and awake). Every seal stays broken.
- **An Abyss run** spends one of the company's five revives on every stand, revived or respawned; with none left no
  hold is taken up, and an Abyss wipe ends the run ([[Activities]], "Abyss's rules").
- **Revived where they lay**: on the ground under the body, a ledge or a floor above as much as the terrain, facing as
  they fell.
- **A boss's ring** ([[Boss Rings]]): inside one while it stands is a darkness zone too, so only an ally inside raises
  a fallen player there; once no living player is left inside, it falls, and they may respawn.
- **A Breach** stands its fallen by its own rules on top of these ([[Breaches]], `breach/fallen.rs`): of themselves,
  unasked, after its own times at its stage reached, its checkpoint; at Hard each revive spends one of the attempt's
  revives; at its gate, the Waking's company is revived only by its own.
- **On the wire.** Each input carries `revive`, Use held to revive. Each snapshot on land, and on a ship's deck,
  carries `darkness`, whether the darkness holds the player it is sent to, and `reviving`: each fallen player being
  revived, their reviver and the hold's share per mille ([[Server]]); the page hears them on a deck and a sea island
  as on land.

## On the page

- **E over a fallen ally** (`reviveHere`): the use prompt says "Hold to revive" and their name (none for a guest);
  held, the fight sends `revive` with each input, and the prompt's ring shows the room's share. It comes before any
  other use where the player stands. A fallen ally another player revives is passed over for the next within reach,
  as the room takes them; in an Abyss run with no revive left it offers nothing, so E stays the cache's or the
  door's.
- **The fallen ally's mark** (`fallenMarks`): a faceted shell of light round a glowing eye, after Destiny's Ghost,
  1.1 m over the body, lit, so it beats and shows through walls ([[What a Player Can Use Wears Its Mark Over It]]).
- **The player fallen** (`fallenOf`): the world greys and the screen's edge darkens over 1.2 s and the fight's display
  falls away, the pointer kept to look round while an ally comes, and the death screen stands over the view
  ([[Interface]], "The death screen"): "FALLEN" between two brass-pointed rules, what struck the last blow where the
  page knows it ("Slain by" the foe), then "Respawn in 3 s" and Respawn waiting, its face filling as the wait runs out,
  "You fell." and Respawn once it may be pressed (the respawn key, Enter or the pad's A, the keys' "dead" context), "Ada
  is reviving you  40%" while an ally holds, or "Darkness zone. Only an ally can raise you." and "No revives left. Down
  for the rest of the run." with no Respawn. The key strip shows Respawn only once it may be pressed. The place line
  adds "Darkness zone" while the darkness holds the player ([[Interface]]).
- **Told** over the view for 3 s (`ReviveNotices`): "Ada is down" as another player falls, "Ada revived you", "You
  revived Ada", "Checkpoint reached", and "Your company fell. Back to the checkpoint".
- **Standing again**, revived or respawned, the player's figure arrives as a respawn does
  ([[Players Arrive as Destiny's Transmat Does, Unexplained]]).
- **Scripted players** (the public events' bots, `&bots=`, and the rules' agreement runs) ask to respawn every tick,
  so they stand again as soon as they may.

## Limits

- A fallen player who leaves and comes back within two minutes stays down (`left.rs`), and asks again; onto a deck
  they come whole, and in an Abyss run their body is kept by the run.
- The points near a patrol's fall are laid only from the ways the node's file names; a page playing alone writes them
  into its own node file from the layout, as the bake does.
- Nothing yet speeds a revive or raises a fallen player alone (Destiny 1's Fireborn had no match here).
