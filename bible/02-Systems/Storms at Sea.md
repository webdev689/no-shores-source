---
type: system
status: live
code:
  - crates/sky/src/sea_storm.rs#STORM_AT_SEA
  - crates/sky/src/sea_storm.rs#sea_here
  - crates/room/src/sea_storms.rs#Storms
  - crates/room/src/sea_storms.rs#open_find
  - crates/room/src/sea_weather.rs#SeaWeather
  - crates/room-wasm/src/sea_door.rs#swell_json
  - crates/land-wasm/src/sky_door.rs#sea_storms_numbers
  - client/src/sky/farStorms.ts#FarStorms
  - client/src/sky/farStormsLook.ts#FAR_STORMS_WGSL
  - client/src/heldmap/stormInks.ts#paintStorms
  - client/src/game/stormFinds.ts#wrackProps
  - client/src/city/wrackModules.ts#wrackModules
---
# Storms at Sea

Storms are seen coming: a dark tower of cloud on the horizon, sailed through for what it washes up or around to
stay safe
([[The Tithe Takes Its Tenth, Derelicts Are Boarded, Storms Are Seen Coming, and Strikes and Events Come to Sea]]).
Claude's calls are in [[The Sea, Islands and Fishing as Claude Builds Them]], "Storms".

## How it works

- **One storm.** A storm at sea stands wherever the sky's storm field ([[Weather]], `storm_at` in the open sea's air)
  runs past 0.5 (`STORM_AT_SEA`): the storm the sky draws overhead, the one the Storm Marlin bites in ([[Fishing]]) and
  the one the sea room wears ships in. Over a day it stands over about one part in eighty of the sea, and within 20 km
  of a ship about one time in seven.
- **The swell rises in it.** The sea's state is the world's or the storm's, whichever is higher (`STATE_BY_STORM`:
  none under 0.3, a rough sea at 0.5, a storm's sea at 1, blended), written once in `sky::sea_storm::sea_here`, which
  the room's fights and the page's module (`sea_swell`, `sea_heights`, `sea_hash`) both read; a fight keeps the
  weather it began in. The native and WebAssembly builds agree to the bit across a storm ("sea.storm" in
  `content/fingerprints.txt`).
- **Told.** Every 5 s the sea looks 20 km round each ship (16 bearings, 8 rings) and tells it once as a storm comes in
  sight, which of the eight ways it lies (told code 38, "A storm to the west."); each second it tells a ship sailing in
  or out of one (told code 39).
- **Inside**, out of home waters and out of a fight: each second the hull wears 1% and the canvas 1.5% a minute, and
  each of the sky's own bolts to the sea within 1.2 km takes 6% of the hull and 10% of the canvas (told code 40,
  "Lightning strikes the ship."); a flash that stays in the cloud hurts nothing. A storm leaves a ship a quarter of its
  hull and canvas at least. The hurts are kept with the character as a fight's are, until repaired at a port city. In
  home waters a storm is drawn, heard and told, and hurts no ship.
- **What it washes up.** Every 60 to 90 s inside (the wait starting afresh once out of a fight or home waters), a find
  bobs up 40 to 120 m from the ship, on open water (else where the ship lies): a bundle of wrack
  (`Piece::Wrack`, flotsam kind 3) that is the player's alone and drifts down the wind, gathered within 25 m as any
  piece. It holds ship materials (`Source::Storm`: two lots of 1 to 3 commons, Heartwood one time in five, a module
  one time in twelve, coloured as a Major's) and a chart one time in sixteen (`find_chart`), told with code 40. The
  page draws it riding the swell, rocking (`wrackProps`), with the gold mark a fight's flotsam wears over it, as large
  on the screen near or far (`wrackMarks`).
- **Seen coming.** At sea the page samples the storm field on a grid 64 km a side round the eye every 3 s
  (`land_sea_storms`), gathers each patch past the threshold into a storm, and draws the six nearest within 24 km as
  towers in the sky (`FAR_STORMS_WGSL`): a trunk from a base 700 m up rising to an anvil (7.5 km tall at the
  threshold, 12 km at the strongest), its edge billowing with the clouds' drift, grey rain shafts slanting under it to
  the sea, lit from within by the strikes falling under it, hazed by distance. Each eases from its last place to its
  new between samples, so it drifts with the field. Inside its own radius a tower fades as the deck overhead, read at
  the eye, darkens into the same storm.
- **The held map** at sea shades each storm within 30 km: a slate wash hatched with rain and ringed by a broken line.
- **Heard.** The sea's own ambience plays the wind, the rain on the water and the deck, and each strike's thunder from
  the sky's reading at the eye ([[Ambience]]).

## Limits

- The far towers are drawn in the sky, behind everything at sea; an island between the eye and a storm hides it.
