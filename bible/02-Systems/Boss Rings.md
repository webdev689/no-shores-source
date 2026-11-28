---
type: system
status: live
code:
  - crates/movement/src/fence.rs#Fence
  - crates/movement/src/fence.rs#keep
  - crates/movement/src/fence.rs#crossing
  - crates/room/src/boss_ring.rs#RADIUS_M
  - crates/room/src/boss_ring.rs#RINGED
  - crates/room/src/boss_ring.rs#arena_of
  - crates/room/src/boss_ring.rs#bake_arena
  - crates/room/src/boss_ring.rs#keep_boss_ring
  - crates/room/src/floor.rs#Floor
  - crates/foes/src/leash.rs#within
  - crates/foes/src/leash.rs#fenced_in
  - crates/room-wasm/src/fighter_door.rs#set_ring
  - client/src/game/bossRingLook.ts#PYLON
  - client/src/game/bossRingLook.ts#ringPylons
  - client/src/game/bossRingLook.ts#ringMarks
  - client/src/game/bossRingLook.ts#curtainLight
  - client/src/game/bossRingView.ts#BossRingView
---
# Boss Rings

A boss fought in the world fights inside a ring of pylons, a glowing curtain between them, that rises as its fight
starts and that no one crosses while it stands
([[Bosses in the World Fight Inside a Ring Like DFO's Ghostfence]], [[Pick - Boss Rings]]). The choices made in
building it are [[Boss Rings as Claude Builds Them]].

## How it works

- **Which bosses.** `RINGED` names each node whose world boss fights in a ring, and the place its layout names as its
  arena. Only Saltmere's: High Assessor Corvane in the Maw of the Shallows, whose arena is the layout's area of that
  name, some 260 m in from the Strand where players arrive.
- **His post.** As the node's room opens, a mesh is baked whole round the arena (35 m each way, as a quest's place
  gets one, [[Quests]]) before the garrison stands, and the boss's group holds its post at the arena's middle on it
  ([[Enemies]], "A garrison"). Its foes think and find their way on that mesh ([[Foes]]).
- **The wall** (`movement::Fence`): a circle on the map, its middle the boss's post and its radius 28 m. While it
  stands it is part of the node's ground (`Floor::Land`), so every rule that asks the ground meets it:
  - A body, a player's or a foe's, is kept on the side its feet stood before its step: one inside stops its radius
    (0.35 m) short of the wall, one outside its radius past it, and its speed toward the wall is taken off. The wall
    has no top: nothing climbs, mantles or leaps over it. A point on the line counts as inside.
  - A look, a blow, a noise, a soft lock and a telegraphed blow's reach stop at it (`line_walled`), and a shot or a
    ball stops where it meets it (`wall_entry`), so no fight crosses it.
  - A spell strikes no foe on the other side from its caster, an ally revives no one across it, and a foe a boss
    calls stands on its caller's side.
- **Rising.** Each tick after the garrison's, the ring rises once the boss has a target, the boss and every living
  foe of its group stand inside its line, and a living player stands inside it. A fight pulled from outside the line
  goes on as any fight does, leash and all, until a player steps in.
- **Inside.** While it stands, a foe inside fights only fighters inside, never gives them up however far or high
  they stand, and never walks home: a target left outside as the ring rose it lets go, its fight and its phase kept,
  and a search that finds no one leaves it looking about where it stands. A foe outside takes no one inside. Inside the
  ring is a darkness zone ([[Revives]]): no one fallen there respawns by their own ask, and only an ally inside raises
  them.
- **Falling.** It falls in the tick its boss falls, or once no living player stands inside it: all of them down or
  gone. Then the darkness lifts, so the fallen may respawn, and the boss's fight runs down as any fight does: losing
  its target, it searches, walks home healing, back in its first phase ([[Enemies]], "A Boss's three phases").
- **On the wire.** The snapshot sends the ring while it stands, its middle and radius ([[Server]]); the page hands it
  to the rules it predicts with (`set_ring`), so its own body meets the wall the room's does
  ([[Clients Predict With the Shared Rules]]).

- **Drawn** (`bossRingLook.ts`), after DFO's Ghostfence at a quarter of its size: a pylon every 12 m round the ring
  (15 round the Maw's), each standing just outside the line (0.25 m) so a body held at the wall stands clear of its
  plinth, and turned to face out. A pylon is 7.15 m tall: a plinth sunk 0.75 m and its cap, an eight-sided shaft banded
  at its middle, a flaring collar and four horns curling in over an orb. It is a module made on the page and drawn as
  the public events' props are ([[Public Events]]), lit by the sky and in its shadows: dark basalt laid in courses
  half a metre high with paler joints, and the orb pale green, giving its own light. Between the pylons, on the ring's
  own line, a pale green curtain 5 m high, its light full from near its foot to near its top and gone at both, never
  under about a third of its strongest so it reads as a wall face on, in strands that climb it; and round each orb a
  halo turned to the eye. Both are see-through marks ([[Game]], "Drawing").
- **Rising and sinking** (`BossRingView`): as the snapshot first sends the ring it rises out of the ground over 1.5 s,
  pylons, curtain and halos together; once the snapshot stops sending it, it sinks back where it stood over as long.
  With reduced motion it stands or is gone at once.

## Limits

- The curtain and the halos hold one strength by day and by night: DFO's ghost-light burned brighter at night.
- Nothing is heard as the ring rises or falls.
- A player on a rock inside the ring that the boss's mesh does not reach keeps the boss fighting from below without a
  way up to them; the arena is flat, so none stands there today.
