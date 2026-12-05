---
type: system
status: live
code:
  - content/decor/catalogue.json
  - client/src/game/decor/catalogue.ts
  - client/src/game/decor/decorLaw.ts#settleBatch
  - client/src/game/decor/decorLaw.ts#placedRefusal
  - client/src/game/decor/decorPlace.ts#standAt
  - client/src/game/decor/decorDraft.ts#DecorDraft
  - client/src/game/decor/decorHotbar.ts
  - client/src/game/decor/dwellings.ts
  - client/src/game/decor/dwellingKeep.ts#judge
  - client/src/game/decor/dwellingHere.ts#DwellingHere
  - client/src/game/decor/dwellingTrip.ts#enterDwelling
  - client/src/game/decor/dwellingTrips.ts#dwellingTrips
  - client/src/game/decor/dwellingLooks.ts
  - client/src/game/decor/decoratePage.ts#decoratePage
  - client/src/game/decor/homeDoors.ts#homeUseAt
  - client/src/game/decor/villaHouses.ts
  - client/src/game/guild/decorPlacing.ts
  - client/src/game/codedModules.ts
  - client/src/game/builtModule.ts
  - client/src/game/decor/uniqueLooks.ts#uniqueModel
  - client/src/game/decor/piecePicture.ts#piecePicture
  - server/dwellingHost.ts#DwellingHost
  - server/accounts/homes.ts
  - server/accounts/migrations/20261129210000_homes.sql
  - server/accounts/migrations/20261203210000_homes_owners.sql
  - crates/gear/src/furniture.rs
  - crates/room/src/dwelling.rs
  - crates/city/src/hub/homes.rs
  - tools/ships/export_cabin.py
---
# Decorating

A player decorates their own home, in Overlook or Underbough, and their ship's cabin, as DFO's homes were decorated,
and a guild its outposts ([[Outposts]]): one law judges every piece, one placer stands it, one catalogue offers it
([[The Ship's Cabin and Overlook's Homes Are Decorated as DFO's Was, Refined]], [[Pick - Decorating and Homes]]; the
calls Claude made are in [[Decorating and Homes as Claude Builds Them]]).

## How it works

- **The law** (`decorLaw.ts`), the same on the page and wherever a space is kept. A piece stands on the floor to the
  centimetre, turned to the degree, lifted from a metre under the floor to three over it, half its size to twice;
  never through the space's walls (a hair, 5 cm, into one at most) or its ceiling, nor where the space is kept clear
  (a home's way in, a villa home's stair with the way to its foot and the landings before its foot and past its head,
  the cabin's built furniture and stairs). Pieces may stand into each other, as the owner chooses.
  Nothing is paid at placement: an ordinary piece put anew takes one from what its owner holds and taken down gives
  it back; a unique piece found costs nothing, takes nothing and gives nothing back; moving, turning or sizing a piece
  moves nothing. A space holds one and a half pieces a square metre of its floor, never under 40: a home 72, the cabin
  96. An outpost keeps its own cap by its hall and its own quarter-metre, fifteen-degree law ([[Outposts]]), and still
  prices each piece placed as the Cabinetmaker does.
- **Prices** (`decorPrice`, `gear::furniture::furniture_price`): a piece costs 50 Aurem a metre of its reach at its
  own size (half its footprint's diagonal), 25 at least and 500 at most.
- **The catalogue** (`content/decor/catalogue.json`): 45 pieces under ids of their own, each its name, how fine a find
  it is (plain, fine or grand) and its size. 25 are the forged furniture dungeons' rooms and walk-in buildings are
  furnished with (beds, wardrobes, cupboards, tables, chairs, hearths, shelves, a lectern, a counter:
  [[Forged Models]]), turned to face as a module does and drawn in the kit's timber and linen; 20 are No Shores' own
  modules ([[Modules]]): lanterns, sconces, a brazier, banners, shields and a weapon rack that hang on a wall, planters,
  stores, benches and statues. A test pins each size to its model's own.
- **A unique piece** ([[Unique Furniture as Claude Drafts It]], `content/decor/unique.json`) is a model of its own,
  built on the page as its look reads (`uniqueLooks.ts`): a few dozen boxes, frustums, tapered runs and balls
  (`builtModule.ts`, as a boss ring's pylon is built) in the props' own materials, its foot's middle at its origin and
  its front toward +y as a module's, all within the size its list gives. It is drawn as the page-made module
  `decor-<id>`, as a forged piece is, so a placed piece, the placer's ghost and a guest's view all draw it; it stands
  as its footprint in the walk as every piece does once the catalogue holds it; its lamps, where its fire lights the
  room, burn as a lantern's. `uniqueModel(id)` gives the model alone, for its picture in the Compendium (below). Each
  stands still. A test
  holds every piece of the list to a model within its size, on 0 and in surfaces the props' list knows.
- **A piece's picture** (`piecePicture.ts`), one for the Cabinetmaker's wares and the Compendium's Furniture tab, as
  Destiny 2's vendor screens and Collections show the item itself: drawn on the page from the piece's own model, a
  unique piece's by `uniqueModel(id)`, an ordinary one's by what draws it in a home (its kit module, or its forged
  model as `forgedModule` makes it), in its materials' colours as the props' shader works them (a test reads them
  there). Every piece is seen the one way, from the front, a little to its right and a little from above, lit from the
  upper left, fitted to its tile. A piece whose model has not come has an empty tile until it does, its model's reading
  begun as a home's would be.
- **The placer** (`decorPlacing.ts`, `decorPlace.ts`), DFO's refined: the piece's ghost stands a metre past its own
  reach before the player, green where it may stand and red where not; `[` and `]` turn it 15 degrees (with Shift, 1),
  PgUp and PgDn lift it 5 cm (1), `-` and `=` size it by a tenth, `;` `'` `P` `/` nudge it 5 cm (1) along the floor's
  axis nearest the way the player looks, `\` turns the quarter-metre grid off and on. Near a wall a piece is set with
  its side on it, the grid snapping along the wall only; a piece that hangs goes onto the nearest wall facing out,
  1.6 m up, or as high as it fits under the ceiling of the storey the player stands in where that is lower. E places
  it and holds another; facing a placed piece, E moves it, Backspace takes it down and Home copies it. 1 to 0 take a
  piece from the hotbar, the last ten chosen, kept on the device. Escape lets go. While a piece is held, these keys
  are the placer's alone: none of them reaches a control of the game's, so 1 does not strike.
- **The Decorate page** (the menu's, opened with E anywhere in one's own home or cabin): why Confirm would be refused,
  if it would, Confirm and Discard, the furniture the player holds (each ordinary piece held with how many are left
  to place, then each unique piece found; none held, it names the Cabinetmaker), its hover card (how fine or unique,
  its size, whether it hangs, how many are left or where a unique one is found), who may come in, and a home's sale. A
  piece chosen closes the menu and is held in the room, its ghost its live preview; one with none left to place, or a
  unique one not found, stands red and is not placed ("You hold none of it."), and a copy is placed the same way.
- **The draft** (`decorDraft.ts`). Everything placed, moved, copied or taken down in a visit changes only the draft,
  drawn as it will stand and walked through until kept. Confirm sends its difference from what the space holds as one
  batch, at most 64 changes: the host judges it whole, settles on the owner's character in the room the held pieces it
  takes and gives back and the unique pieces it places (`gear::furniture`, refused for a piece not held or not found,
  and never past 99 of a piece), keeps it, and tells everyone there; any change
  refused refuses the batch with nothing changed. Discard puts the draft back as the space stands. Each time the host
  says how the space stands (after a Confirm, another's change or a rejoin), the draft's own changes not yet kept
  stand on it; a piece it moved that the space no longer holds is dropped.
- **The Cabinetmaker** ([[Unique Furniture Is Earned Across the Game, and a Keeper in Overlook Sells the Rest]],
  drafted in [[Unique Furniture as Claude Drafts It]]). Hollis Thorne keeps a counter in Overlook's West Court
  ([[Cities]]); their screen, as the other keepers' are, lists the catalogue's ordinary pieces under Plain, Fine and
  Grand in the catalogue's order, each at its price, how many are held, and "Most held" at 99. One is bought at a
  time (ask 103), only at their counter, into what the character holds: refused short of Aurem or past 99 of a piece
  ("You hold the most of that piece.").
- **Furniture held.** A character keeps the ordinary pieces by catalogue id with how many, 99 of a piece at most,
  and the unique pieces found by id (`content/decor/unique.json`), never a count. The gear message carries both
  (`furniture`, each catalogue piece's count in its order; `uniques`, the places of those found), for the
  Cabinetmaker's screen and the Compendium; a dwelling's host tells the placer the same in its purse.
  `Character::find_unique(id)` keeps a unique piece found and answers whether it was new.
- **Where a unique piece is found** ([[Unique Furniture as Claude Drafts It]], "How each source gives"). Each
  source gives its own pieces, one not yet found, the first of them in `unique.json`'s order, and none once all are
  found (`Character::earn_unique`, rolled on `Purpose::Furniture` with the source's number added): a faction's
  package 1 in 4 ([[Factions]]); an Elite Dungeon won 1 in 8, and any dungeon won at Abyss 1 in 4 instead, once a run
  for each account as it counts toward the triumphs ([[Dungeons]]); an airship's waves beaten in Underbough's forest
  1 in 8 ([[Explore's Forest]]); a Breach's last encounter's first clear in a week 1 in 3 ([[Breaches]]); a foe of the
  Grey Tithe or the Lattice felled in the world (out of every dungeon, Breach and its Waking, off a ship's deck and
  not in a defence tried again) 1 in 500, or a Miniboss's or a Boss's 1 in 50, to each player who shares its kill, as
  the islands' emblems drop; and a hidden vault's chest always ([[Dungeons]]). The room sends the gear again at once,
  so the placer and the Compendium hold it, and the page toasts "Found: Drowned Bell" as it toasts a chapter of the
  lore (`decor/uniquesFound.ts`, heard with the lore). The Angler trades her six for fish, each held once
  ([[Fishing]]). No source gives an ordinary piece: they are bought.
- **Homes** ([[Cities]], "Homes";
  [[Houses Are Bought in Underbough as in Overlook, Each Owner Entering Their Own Behind a Shared Door]]). Each of
  Overlook's eighteen plank doors under its ranges' arcades, and the door of each of Underbough's 31 houses for sale
  ([[Explore Hubs]]), is a house's shared door: anyone may buy a home behind it, and homes never run out. An Overlook
  home is 8 m along its range and 6 m deep behind its door, one storey (5.2 m) high, plastered over a stone dado,
  boarded, beamed, its door in a stone surround and two windows at its back as the range shows them outside, lit by its
  own lantern. An Underbough home is as big as its house outside: its ground storey 2.7 m high; a two-storey house's
  upper storey 2.5 m high over a 0.25 m floor, jettied 0.5 m over its front (and its back where the house is), reached
  by an open stair up its back wall (15 rises, a metre wide): oak treads on a string either side, open beneath, a
  handrail on balusters along its open side from a newel at its foot to one at its head, the floor over it open over it
  and railed round on its other sides; plastered walls with oak in their corners, joists over each storey, a plank
  door, windows and a lantern in each storey. A home costs 250 Aurem a square
  metre of its floors, both storeys counted: 12,000 in Overlook, 14,000 to 65,000 in Underbough. One home an account, in
  either town.
- **At a door.** Signed in, E says "Loading…" until the accounts answer what the door offers, read again after a home
  is bought or sold. E enters the player's own home behind it. Where they own none, E offers one bought there for its
  price, and a second press within six seconds buys it; where they own one behind another door, E says "You own a home
  already". Where others' homes behind it let the player in, E opens the door's page, "Homes here": their own home
  first, then at most eight others', their company's first, then their friends', then their guild's, then by owner's
  name, then a buy pressed twice where they own none; a home chosen is gone
  into and the page shut. Selling a home, bare of furniture, pays 85% back. Upstairs, the placer stands a piece on the
  floor of the storey the player stands in, and faces only that storey's pieces; a house's cap counts both floors. A
  piece under the ground storey's ceiling is that storey's, one from it up the upper's, so none is lifted through a
  ceiling or sunk through a floor into the other.
- **The cabin** ([[Hulls]]). At rest (no voyage under way: docked, anchored or stopped), walking its deck, the player
  opens their ship's cabin at its companionway's doors; it is the one built cabin, drawn from its own published mesh
  (the ships' workflow publishes it, [[Hulls]]); a way into the cabin waits for it, and a failed read is read again
  at the next way in.
- **Who comes in.** A home's or a cabin's room lets in its owner and, as its owner sets it, their company, their guild
  or anyone; a home no one owns lets anyone in to buy it. Inside, E by the door leaves: a home back before its door in
  its town (the social space's room stands the player where they last stood in it), a cabin back to the sea.
- **Rooms and stores.** Each home and cabin is a room of its own (`home-<house>-<id>`, its id 16 hex digits minted by
  the page as the player goes in to buy; `cabin-<owner's account key>`): a flat floor walled in above its ceiling and
  lidded at it, so no run, jump or climb leaves it, a climb stopped under the lid; one arriving stood on its floor,
  its kept pieces standing as blocks; the camera's boom keeps inside its walls, over its floor and under its ceiling.
  It is open ground with no section, as the Test Ground's room is, but its host marks it a dwelling as it opens
  (`Room::make_dwelling`), so it keeps its players' characters as they are: it grants no gear, stands no foe a player
  asks for, and a newcomer joins as anyone starts. Its host (`server/dwellingHost.ts`) reads its pieces, who owns a
  home and who may come in from the accounts ([[Accounts]], `homes_owned` and `dwellings`). The page and the host speak
  JSON words on the room's socket, and every ask is answered, one that does not read with "That could not be read."
- **Kept as one.** An ask is settled on the asker's character in the room, then kept at the accounts in one batch with
  the character as it stands after paying: the home bought or sold, the pieces and the Aurem stand together or not at
  all, so no crash pays a take-down twice and no second tab keeps a refund whose sale did not stand. A batch refused is
  given back in the room. One the accounts never answer sends the player away unsaved: they come back as the accounts
  kept them. A player who leaves mid-ask is saved last only once it is answered.
- **Who reaches a cabin.** Its room lets a character in only from the sea or back from the cabin itself; that the ship
  is at rest and its owner by its companionway, the page alone judges. Played alone, the same law judges in the page,
  its homes, pieces and purse (70,000 Aurem, enough for the dearest house's home, a bed and two chairs, no unique
  piece) kept for the page's session.

## Limits

- The placer's keys are the keyboard's alone: no pad binds them.
- A home's interior is a room of its own, not the inside of the range behind its door.
