---
type: system
status: live
code:
  - crates/room/src/sea_strike.rs#Strike
  - crates/room/src/sea_strike.rs#strike_place
  - crates/room/src/sea_strike.rs#strike_water_in
  - crates/room/src/sea_strike.rs#tick_strike
  - crates/room/src/sea_strike.rs#keep_the_fleet
  - tools/claude-toolkit/dungeon-qa-build.sh
  - client/src/network/localRoom.ts#seaRequestText
  - crates/room/src/sea_musters.rs#Mustered
  - crates/room/src/flotsam_chests.rs#open_sea_chest
  - crates/gear/src/sea_strike.rs#open_strike_chest
  - crates/protocol/src/sea_snapshot.rs#sea_snapshot_bytes
  - crates/room-wasm/src/run_door.rs#activities_json
  - client/src/game/seaEventsLaw.ts#strikeBannerOf
  - client/src/game/seaBanners.ts#SeaBanners
  - client/src/game/decor/uniqueLooksAtSea.ts#SEA_BUILDS
---
# Sea Strikes

A strike for a fleet on the Grey Tithe's flagship, Captain Brannoc Thule's Frigate, with a Brig and a Schooner at its
side, standing at sea by the day. The owner approved it ([[The Sea Is a Patrol Zone, and the Ship Is Gear]],
[[The Tithe Takes Its Tenth, Derelicts Are Boarded, Storms Are Seen Coming, and Strikes and Events Come to Sea]]);
the rest is Claude's ([[The Sea, Islands and Fishing as Claude Builds Them]], "Sea strikes and public events at
sea"). The sea room ([[Server]]) is the only authority; the page draws what its snapshot says.

## How it works

**Where it stands.** By the gear clock's day ([[Activities]], "The clock"), so it moves as the day turns at 09:00 UTC
and stands in the same place for everyone: on an even day in the Sunscorch Coves, on an odd day in the Rimeholt Deep,
the Grey Tithe's two waters (`TITHE_WATERS`). While that water's island is not yet named its sea is locked
([[World Map]]), and the strike stands instead in the Tithe's sea past Overlook's home waters, the Lantern Sea's
(`strike_water_in`); today every Tithe island waits for its name, so it stands there every day. Its place is the first
of up to 512 points drawn from the day round that island, 8 to 60 km past its coast's farthest reach, that lies in the
island's Tithe-held water, in no locked sea, 8 km clear of every coast and 6 km clear of every leg the friendly ships
sail (`strike_place`). Rolled islands keep clear of it as of any hostile ship. The flagship stands there with its
escorts 600 m off it, a radian either side of its heading; each is bold, of the water's top level raised to the sea's
tier ([[Activities]], "The tiers"), seen from 4 km (`MUSTER_SIGHT_M`).

**The ships the sea stands itself** (`sea_musters.rs`). The strike's ships, and a public event's at sea
([[Public Events]], "At sea"), are not the ships that roll for players ([[Naval Combat]], "At sea"): they stand where
their strike or event has them and never leave the sea. A player out of home waters and not fighting who comes within
750 m (`ENGAGE_RANGE`) of one begins a fight with it, the others near it joining on its side. In a fight each is
followed where the fight has it; sunk, or struck and gone down, it is gone; left afloat by a fight its players all left,
it stands at sea where the fight left it, keeping the hull it had, and is met again there.

**The fight.** A player who comes within reach of an escort begins it with both escorts; the flagship holds off. Every
other player who sails within reach of the fight's ships joins it ([[Naval Combat]], "At sea"), up to four ships
(`FLEET_MOST`), counting only those whose fight would be the strike's (a player joins the first fight near them): those
coming on in the same tick join together, or, where together they would pass four, none of them does, each told once
while they stay near that the fight is full (`keep_the_fleet`). A passenger comes in their captain's ship. Once both
escorts are sunk or struck the flagship comes in, 650 m from the nearest of the fight's players toward where it stood.
At half its hull it calls a Brig and a Schooner to its side, once, on the ring a called captain comes to. It may be
boarded once it strikes, as every Tithe captain's ship may, Thule below with its deck crew ([[Naval Combat]], "At sea").
A player whose ship goes down washes up as after any fight. Once its flagship goes down the strike is won for the day;
until then, a fight its players all left lets it stand again.

**Its chest** (`flotsam_chests.rs`, `gear/src/sea_strike.rs`). Sunk, or struck and gone down, the flagship leaves the
strike's chest in the flotsam where it sank, for each player who fought it whose character has not had one today, lying
10 minutes; one left lying is opened for its player as its time is up, or dropped if they have left the sea. Opened, it
pays for the day it was won, once a day per character, and holds what a Boss's kill drops (`loot_kill`), the flagship's
own salvage (`Source::Strike`: three common ship materials of four to eight, Heartwood one time in two and a sure module
coloured as a Boss's drop) and, the first time, the strike's unique piece of furniture, the Flagship's Stern Lantern
([[Decorating]]). The week's first chest holds the drop and the salvage twice over. Each character's day and week keep
`sea_strike` ([[Activities]]).

**Told.** The sea tells each player of the fight the strike's beats on its line 43 (begun, the flagship in, two more
called, won, and to one left out, the fight full), and what the chest held on line 44.

## The page

`seaEventsLaw.ts` and `seaBanners.ts`. While the player fights within 4 km of the strike's place its banner stands
under the compass at sea (`Hud.eventBanner`), and in a fight under the fight's card, the ships' plates keeping under
it and a Boss's plate heading them: "Sea strike", "Captain Brannoc Thule's Frigate", the water, how many of four ships
fight it, "Sink the escorts. The flagship holds off" or "Sink or take the flagship", and the flagship's hull. It slides
in afresh as the fight begins, as the flagship comes in or calls for help, and as it is won ("Sea strike won", standing
12 s); as it is won a toast says "Thule's flagship is taken" for 6 s. Within 8 km while it waits the display's status
line says the flagship is near, beside the voyage's own word ("At anchor · The Tithe's flagship is near · 6.0 km").
The held map at sea marks it for every player with a red ring and pennant, "Sea strike: the Tithe's flagship" and the
time until it moves ([[Held Map]]). The Journal's timers list it under Today with the water it stands in until the day
turns (`activities_json`'s `seaStrike`, [[Activities]], "The screen"). The sea's word tells each beat and the chest's
pay as DFO's notices. The fight plays the sea fight's own music ([[Music]]).

**Playing alone.** The page's own sea room is opened as the server opens its sea, with the islands' names
(`seaRequestText`), so it locks the same seas the page will not sail and stands the strike where the page can travel.
A development page lends its pictures a step of the strike's fight through the rooms' worker (`LocalRoom.qaStrike`:
the escorts sunk, the flagship worn under half its hull, the flagship sunk), only from the scratch room module
`dungeon-qa-build.sh` makes; the shipped module, and so a player's page, has none.

## Limits

- The Fluyt is not built ([[Hulls]]): no hull of the strike's is new.
- The strike's place is drawn from the layout and the day alone; islands rolled near it before it stood may lie close.
- The strike's beats have no sound of their own beyond the sea fight's music and the notices.
