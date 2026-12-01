---
type: system
status: live
code:
  - crates/room/src/flotsam.rs#Flotsam
  - crates/room/src/battle.rs#Fights
  - crates/room/src/deck_fight.rs
  - crates/room/src/deck_goals.rs#Goals
  - crates/room/src/sea_decks.rs#Decks
  - crates/foes/src/crews.rs#deck_crew
  - crates/room/src/harbour.rs#Harbours
  - crates/room/src/harbour.rs#Repair
  - client/src/game/deckBoarding.ts
  - client/src/game/deckFight.ts
  - client/src/network/seaHarbour.ts#harbourOf
  - crates/room-wasm/src/deck_door.rs
  - client/src/ships/spars.ts
---
# Sinking and Boarding

How a fight at sea ends ([[Naval Combat]]): a captain's ship sinks and lays what floats, or strikes and is boarded, its
deck fought for on foot. A player whose ship goes down, or who is beaten aboard, washes up at a port city, and the
damage stays until repaired. Each is a rule the owner chose
([[The Sea's Fights, Waves and Close Views Get a Detailed Pass]]) with Claude's numbers, held by the sea room
([[Server]], "The sea").

## How it works

- **Sinking, and what floats** (`flotsam.rs`). A captain's ship that goes down lays, where it went, 3 pieces for a
  Minor, 4 a Major, 5 an Elite, 6 a Miniboss and 8 a Boss, for each player who fought it, kept for that player alone as
  a land drop is, within 30 m, drifting downwind at 0.3 m/s and gone after 180 s. A player's ship within 25 m of one of
  their pieces, anywhere along the way it sailed that tick, gathers it. What floats for a player is their account's:
  dropped and joined again, the pieces still floating are theirs again (`Sea::own`); the first piece laid for each
  player also holds their Atheric quests' finds and pieces of that sinking, never of a won deck's hold, whose ship
  sinks after (the Drift Soles, the Reef Iron, the
  Lightship's Chain, the sea marking a ship sunk in the Lattice's waters by the water's holder), taken as it is gathered
  ([[Quests]], "Atheric quests"); and so is what a fight they fought
  still owes them (its flotsam, ship XP and bounties when a captain goes down), once however often they joined it. A
  ship drops as one foe of its rank at its level does (its water's, raised by the sea's tier), by the gear loop's own
  law ([[Gear]], "Drops"): the first piece laid for each player holds its Vestige by its rank's chance (at Elite or
  Abyss times the tier's reward, as a harder voyage's kill on land, `loot_kill`), and an Ammo box by its rank. Every
  piece holds the ship's salvage ([[Ship Power]], "Found"); what the player has
  no room for is lost with the piece. For an Elite or higher one piece of each player's is a chest, its salvage rolled
  as a ship one rank higher. A piece looks like a crate or a barrel (half each by its draw) or a chest.
- **Striking, and boarding.** A Tithe captain who strikes lies hove to, firing nothing, their colours still flying
  until a boarder cuts them ([[A Boarded Deck Is Won by Its Crew, Its Flag and Its Captain, After Black Flag]]). For
  90 s any player in the fight may board the captain's ship: their ship within 30 m of it, both under 2 m/s, and its
  deck holding a crew. With no one aboard by then it is scuttled (`Sinking`) and lays what floats. A struck Tithe
  captain never sails off from the fight. A friendly ship holds no crew for boarders: one that strikes leaves its fight
  at once, afloat, and sails on for its port (`sailed_off`), never held struck nor scuttled. The page tells the player
  it gives up and to come alongside, naming it ("The Tithe Brig gives up. …"); E asks to board it
  when the sea's snapshot says the player may (`may_board`, from `Fights::alongside`, the rule a boarding is taken by;
  the fight's controls let E through), and the sea's line says "Boarders away." as the boarder goes from their helm to
  its deck.
- **Its deck** (`deck_fight.rs`, `deck_goals.rs`, `sea_decks.rs`). The sea room holds the deck fight, so the one
  authority over the fight knows when the struck ship's deck is won and when the last boarder leaves, and no second room
  is trusted with it: a room on land built as a node's room is, its floor the deck's grid of heights from the ship's
  hull's manifest (in the ship's own frame, a wall off its planks), its ring the deck's bounds, its spawns at the ship's
  rails amidships, half a metre in from its outermost plank (`rail_spot`; at its helm where no plank lies across its
  middle). A boarder comes over its rail on the side their own ship lies, clear of its masts (which stand on its middle
  line), facing its bow and its crew; one who falls lies until an ally revives them, standing where they lay, or they
  respawn, standing at the rail nearest ([[Revives]]). So the land combat runs unchanged on its deck, with each
  boarder's character. Its crew is its faction's deck types for its rank (`foes::crews`): a Minor three Minors; a Major
  four, the Bosun a Major; an Elite five, the Bosun an Elite; a Miniboss five Minors; a Boss six Minors. The plain hands
  are the Grey Tithe's skirmisher, swordsman and shot in turn (the Deckhand, Hookman and Pistoleer), standing two
  abreast along its deck from 2 m forward of amidships, 1.6 m apart, facing aft, at its level. Its deck room takes the
  sea's tier, so its crew's kills pay XP and Aurem as a harder voyage's; they drop no Vestige or item, as the hold is
  the boarding's loot.
- **Its goals** (`deck_goals.rs`, after Black Flag's,
  [[A Boarded Deck Is Won by Its Crew, Its Flag and Its Captain, After Black Flag]]; the numbers are Claude's,
  [[Boarded Decks as Claude Builds Them]]). Three goals win its deck:
  - **Its crew cut down**: all but one of the crew stood on it, so more on a bigger ship (2 of a Minor's 3, 3 of a
    Major's 4, 4 of an Elite's or a Miniboss's 5, 5 of a Boss's 6).
  - **Its captain fallen**. Its captain waits below deck, unseen, and once that many have fallen climbs up at its
    companionway (the opening before its raised stern deck: the Sloop's down through its deck, the others' cabin
    entrance), on the doorstep facing its bow: the deck's `cabin` spot, where a player opens its cabin's doors too
    ([[Hulls]]; read by `deck_door.rs` and tested against each hull's deck grid). It climbs for 0.9 s
    (`Bringer::Below`), drawn rising from 1.8 m under the planks to where it stands, a step on wood heard as it begins,
    untouched meanwhile as any foe arriving is. It is the Tithe-Mate at the ship's rank (a Major's for a Minor's ship),
    Captain Brannoc Thule on a Boss's.
  - **Its colours cut**: by a player, E held for 3 s within 2 m of the mast they fly from (its highest sail's, found
    from the manifest's sails, `deck_door::flag_mast_of`); a hurt or a fall stops it at any time, and a stir past 0.3 m,
    leaving its reach or E let go before its last quarter second, as a find's opening is stopped. Cut, each player's
    view of its fight names it so (`cut`, kept while a fight holds that captain), and every page in it lowers its flag,
    one that joins later too.

  Every goal met (judged as it stands, so a captain felled on the tick the last boarder falls wins it), the crew
  left give up at the next tick: they stand at rest where they were, on the planks under them, thinking and fighting no
  more (the room's `inert`); no foe fights them (`left_be`) and no blow, shot or cast touches them (`untouched`); and
  the page draws them with empty hands, their weapons dropped, and no plate over them (`FoeFigures.disarm`). Its hold
  opens: what floats, twice over, for each boarder, every chest's salvage a rank higher still, and its drop what a foe
  one rank above the ship would leave; on top of the lot every player who fought it takes when it is scuttled. A boarder
  leaves its deck (back aboard their own ship) once its goals are met, and a minute after they are met every boarder
  still aboard is sent back; it is scuttled when the last one has left it. A boarder's own ship takes no orders or
  course while they stand on the struck ship's deck: as they board, its helm, brace and lay let go and its sails are
  furled, so it drifts to a stop beside the struck ship; as they come back aboard, its sails are set again at the rung
  they stood at when they boarded. Its deck room fights with the boarder's character, the real one even when the
  accounts answer after boarding, and gives it back with what was won aboard. The sea's snapshot carries each deck to
  its boarders alone: their numbers there, the ship's hull, its deck room's own snapshot, the ticks its won deck holds
  them yet, and its goals; their gear while aboard is its deck room's, at the sea's minute ([[Naval Combat]], "The
  sea's minute"), sent through the sea's link, and the sea's once more as they step off; and every boarder's dress is
  sent again as each one comes over its side, who had no welcome to bring it.
- **The fight on a struck deck, on the page** (`deckBoarding.ts`, `deckFight.ts`). Once the sea says the player stands
  on the struck ship's deck, the page plays on foot there exactly as on land: the same `Foot`, controls, first and third
  person, display, bars and marks, its crew drawn as the land's foes and the other boarders as players. Its link is the
  sea's: land inputs sent through it, which the room hands to the ship's deck room, and each of its deck room's
  snapshots handed on from the sea's (`SeaRoom.hearDeck`). The page predicts on the deck's grid of heights by the
  movement crate and the fight's rules (`fighter_heights`), as the room steps it. Everything on the deck is in the
  ship's own frame, laid into the world as the ship lies in the fight (the captain nearest where it lay, its heading,
  heave, pitch and roll): figures by `deckToWorld`, the camera's eye riding it and level, and the marks, arcs, blood and
  display through the deck's turn (`deckTurn`) after the world camera's matrix. The third-person camera keeps a clear
  line to the boarder past its masts, booms, gaffs and yards, and stays inboard of its sides (`spars.ts`: boxes from its
  manifest's sails, and walls past its outermost plank on each row and across its bow and stern, for the camera alone),
  pulling in as on land its does off walls. In first person no other figure's card stands nearer the eye than a metre,
  so a foe in a melee never fills the view (`cardStand`'s `nearest`, on land too). While the deck holds the player the
  fight's keys and pointer are the foot's. Its line under the ship's name says its goals ("Crew 1 of 3 · Flag flying ·
  Captain below", then "Captain on deck" and "Captain down", "Flag cut"); within 1.8 m of its mast while its colours fly
  (inside the room's 2 m, for a body the room has a step behind) E's prompt is "Hold to cut their flag", its ring
  filling over the 3 s as a gather's does (`coloursUse`), and letting go of E tells the room.
  Won, the display says "Its deck is yours" over its hold's take as the room laid it ("Its hold: 2 crates, a chest"),
  and the keys begin "E back to your ship · 45 s left"; E or the minute's end, the room has the boarder
  back at their own ship's helm and the view is the sea's fight's again. Beaten, they wash up (below). On its deck E
  leaves once its goals are met and is the foot's before (its colours cut); every other key but Enter (respawn), the
  menu's and Escape is the fight's on foot. Once its goals are met the page foresees no blow on the crew who gave up.
- **Losing.** A player whose ship goes down, or who is beaten on a deck with no boarder left standing there, washes
  up at the port city nearest by the sea's way round land (`world::traffic::SeaWays`, on the traffic's sea mask: one
  search from every port when the room opens gives each cell of open water its nearest, so asking is a lookup): on foot
  in its social space, their ship moored at its roadstead at rest, a sunk one with 10% of its hull, 25% of its canvas
  and half its men, a beaten boarder's with the hurts it had (a sunk ship's if it is going down). A player who leaves
  the sea mid-fight is kept as the fight has them, less the hands who fell on a deck they leave from, and at the port
  city they would wash up at; one who leaves under a third of their ship's hull is kept as sunk (`LEFT_AS_SUNK`). Every
  boarder of a deck lost is let go of the fight, and the struck ship is scuttled with no one aboard; a captain going
  down or struck in a fight its last player left (gone, or gone down) goes down all the same, laying what floats for
  those who fought it. The page says washing up one way, in its notice and on the veil alike: "Your ship went down.
  Washed up at Sunspire. Your ship lies in its roadstead."
- **Kept damage.** A player's ship's hull, canvas and men are kept as shares of whole, with their berth at sea and in
  their character (`ship`, in ten-thousandths), across sessions, until repaired; it starts every fight with them, and
  its voyage sails at its pace times the canvas it keeps (never under half), in the room and the page alike. Where
  the sea last kept it is kept too (`ship_at`, to the metre, and `ship_heading`, in thousandths of a radian; none for
  a ship left mid-fight, which lies at a port): back at sea it lies there, turned as it lay, whatever the page first
  said, and the page is told (`MOORED`). The sea sails no course of the ship's before the accounts have answered for the
  player's character: a course asked meanwhile waits, and sails once they answer with none kept (or the page sends an
  input before its token); given back later, even mid-fight, the ship is moored where it was kept, that fight over for
  it. A fight's waters run past the world's edge, but the ship is kept within it: where the fight has it, where it
  washes up and where its next course starts. What changes the player's character at sea (a piece gathered, a fight's
  hurts, a repair done or stopped, washing up) is sent to the player as their gear, five times a second at most, and so
  saved within 2 s ([[Accounts]]).
- **Repair** (`harbour.rs`). Within 3 km of a port city's roadstead, at rest and out of a fight, Manage offers
  "Repair: free, at rest within 3 km of a port city" (R; the reach is the rules', from the waters' table): free,
  the ship is made whole evenly over a second for each hundredth it is missing (the most of hull, canvas and men), 100 s
  at most. Setting a course, heaving to for a fight or leaving the sea stops it where it stood.

## Limits

- The weapons a deck's crew drop as they give up are not drawn on its planks: an item lies only as a drop, glowing
  to be taken, so they are shown only gone from their hands. A captain climbing up rises through the planks on its
  companionway's doorstep; no hatch or door opens for it.
- On a struck ship's deck the camera stays level while it rolls, as on the player's own deck, so the crosshair aims a
  hair off where its heeled deck's frame would put it; the view cuts to its deck, with no pan down.
- A player washed up walks into the port city's social space once the page has opened the landmass it stands on, as
  it does for any coast the ship nears.
