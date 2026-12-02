---
type: system
status: live
code:
  - crates/gear/src/tithe.rs#Counted
  - crates/room/src/sea_tithe.rs#Tithe
  - crates/room/src/sea_tithe.rs#HailSeen
  - crates/room/src/hostiles.rs#Hold
  - crates/protocol/src/sea_snapshot.rs#sea_snapshot_bytes
  - client/src/game/titheHail.ts#TitheHail
  - client/src/game/titheHail.ts#playHail
  - client/src/game/stormWords.ts#stormTitheLine
---
# The Tithe's Tenth

A Grey Tithe ship hails the player at sea and demands a tenth of what they carry; they pay, run or fight
([[The Tithe Takes Its Tenth, Derelicts Are Boarded, Storms Are Seen Coming, and Strikes and Events Come to Sea]],
[[The Grey Tithe Take a Tenth, and Overlook Does Not Pay]]). Claude's calls are in
[[The Sea, Islands and Fishing as Claude Builds Them]], "The Tithe's tenth".

## How it works

- **Who hails.** A Tithe ship the sea's rolls sent ([[Naval Combat]], `Hostile::levies`), of Minor or Major rank,
  hails the player it comes for instead of meeting them: by day as it comes within 1200 m of them, and by night, when
  it sights them only within its night sight, as it would have met them. A ship stood by hand (the strike's, an
  event's, a lesson's hulk) never hails; an Elite or greater comes on as before. A player in home waters, fighting,
  boarding or hailed already is not hailed; nor one whose course ends in Overlook's home waters (no mercy), nor one
  whose account paid within ten minutes of the sea's clock, kept across a rejoin. Those ten minutes the ships that hail
  let them be: they come for others, and one that meets them sails off.
- **The hail.** The ship comes to rest 1200 m off on its bearing (in sight, outside its guns' 750 m) where the water
  there is open to it, else where it lies, broadside on, and lies still, meeting no one (`Hold::HoveTo`); the player's
  ship heaves to facing it, as for a fight (any repair stops). They are told (told code 34, the ship's number), and each
  snapshot carries the hail (`TitheHail`: the ship, each count the tenth would take and the seconds left of 30).
- **Pay** (Course ask 9). In one step the character loses a tenth, rounded down, of the Aurem and of every count:
  fragments, Essence, Fruit of Dagon, Shapes, each island's resource, the ship's materials and each kind of fish
  (`Character::pay_tenth`); a count under ten gives nothing, so nothing goes below zero; items, Vestiges and a fish's
  record are never taken. The gear is saved and sent, the player is told what went (told code 35), and the ship turns
  away and sails off (`Hold::SailingOff`), coming for no one until it is gone.
- **Refuse** (Course ask 10), or the 30 s run out: the fight begins on the next tick, as a met ship's does.
- **Run.** A course set while hailed is running, but for one in the first 2 s, which the page sent before it knew of
  the hail and is refused (`CourseRefused::Hailed`): the hail ends and the ship gives chase (told code 37), bold, at its
  own speed, and meets the player if it closes to 750 m. Once the player is past its sight it gives up, sails off and
  says so (told code 36, "The Tithe ship gives up the chase.").
- **The page.** A card above the middle of the view names the ship's signal ("heave to and pay a tenth"), each count
  the tenth takes, the seconds left, Refuse (Escape) and Pay (Enter). A hail sounds two long blasts of a ship's horn on
  the game's own synthesiser and stops the page's voyage, so nothing the page set sails on by itself.

## Limits

- The horn is synthesised; the owner may pick a recording for it later.
