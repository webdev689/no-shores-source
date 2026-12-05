---
type: decision
date: 2026-12-03
status: in force
---
# Houses Are Bought in Underbough as in Overlook, Each Owner Entering Their Own Behind a Shared Door

> "In the meantime, let's go ahead and make houses purchasable in the villa like they are in overlook. One house per
> ACCOUNT. We also need to figure out how we're going to handle 2 people or more having the same house in an instance"

> Asked whether an account's one house is one in all or one in each town: "One in all", which read: "An account owns a
> single house, in Overlook or in Underbough; to move, it sells the one it has first."

> Asked which game's way they pictured when two players want the same house: "Elder Scrolls Online's", which read:
> "Anyone can buy any house and houses never run out. The door outside is shared: each owner who presses it walks into
> their own home, and a visitor picks whose home to enter from the owners who let them in."

> Asked how big a villa house is inside: "As it looks outside", which read: "Its rooms match that house's own size,
> both storeys where it has two, with a stair between them; a bigger house costs more."

> Told that at Overlook's price for each square metre of floor, both storeys counted, the six biggest two-storey
> houses would cost 50,875 to 65,000 Aurem, more than the 50,000 a character may hold, and asked how a villa house
> should be priced: "Raise cap to 100k".

> Of the stair between a house's storeys: "That staircase is so poor", then "keep the current but make the staircase
> much better"; asked what it should look like instead of the solid stepped block it was: "Open stair with a rail",
> which read: "Separate wooden steps on side boards, open underneath, with a handrail on posts along the open side. It
> stays where it is now, along the back wall, so every two-storey house keeps its upper floor as it is."

## What it settles

- **Underbough's houses are bought** as Overlook's homes are ([[Decorating]], "Homes"), in the villa
  ([[Explore Hubs]]).
- **One house an account, in all**: in Overlook or in Underbough. To move, an account sells the one it has first.
- **Anyone can buy any house, and houses never run out.** A house's door outside is shared: each owner who presses it
  walks into their own home, and a visitor picks whose home to enter from the owners who let them in.
- **A villa house inside is as big as it looks outside**: its rooms match that house's own size, both storeys where it
  has two, with a stair between them. A bigger house costs more.
- **A house costs Overlook's price for each square metre of its floor, both storeys counted**: 14,000 Aurem for the
  smallest cottage to 65,000 for the biggest house.
- **A character may hold 100,000 Aurem**, not 50,000, so every house can be bought.
- **The stair is an open one with a rail**: separate wooden steps on side boards, open underneath, with a handrail on
  posts along its open side. It stays along the back wall, and every two-storey house keeps its upper floor as it is.

Built on [[The Ship's Cabin and Overlook's Homes Are Decorated as DFO's Was, Refined]], which made Overlook's
buildings with doors homes to buy, and [[Underbough as Claude Builds It]], which left what its houses do unsettled. It
replaces in part [[Ranged Picks Off and Melee Kills, After Vermintide]] (the most Aurem held),
[[Decorating and Homes as Claude Builds Them]] (one home to a door) and
[[Explore Sets Out From Each Region's Hub Town, Its Wilderness Changing Each Week]] (what a player does with a house,
left waiting). Its rules are in [[Decorating]] ("Homes"), [[Accounts]] ("Homes"), [[Explore Hubs]] and [[Gear]]
("Limits").

## Claude's calls

| Call | What Claude chose | Why |
|---|---|---|
| Which houses are for sale | Every house of Underbough's but the Hall, the Bough and the Post House: 31, `villa-1` to `villa-31` in the order the town lays them | Those three are the town's own buildings, a keeper or the mail before them |
| The door's page | E at a door where others' homes let the player in opens a page, "Homes here", listing the player's own home first, then others' as the next row orders them, then a buy pressed twice where the player owns none; a home chosen is gone into and the page shut. With no other's to choose, E enters one's own, buys, or says "You own a home already" as before | ESO's door asks whose home; the gear window is where the game's other choices are made |
| Who is listed | An open home, one let to its company where the player is of its owner's company, one let to its guild where they share a guild; a private home is never listed, not even by name | A door names only what the player may do there |
| How many are listed, and which first | Eight others' at most: the player's company's first, then their friends', then their guild's, then the rest by owner's name | Those the player plays with are the ones they come to visit; with the player's own home or the buy beside them, nine presses stay one short column. The owner, asked: "your choice" |
| A home's room | `home-<house>-<id>`, its id 16 hex digits minted by the page as the player goes in to buy; the id, not the account, names it | One room a home, any number behind one door; no account's id shows in a room's name |
| The homes already bought | Each kept, with its pieces, behind its own door under an id of its own; a sold home's empty room let go | Owners lose nothing as the door becomes shared |
| A villa house inside | Its ground storey as wide and deep as the house outside, 2.7 m high; a two-storey house's upper storey 2.5 m high over a 0.25 m floor, jettied 0.5 m over its front (and its back where it is outside); plastered walls with oak in their corners, joists across each ceiling, a boarded floor, its plank door, dark windows in its front (and back where no stair is), a lantern hung in each storey | The house's own measures and look outside (`houses.rs`) |
| The stair | Straight up the back wall from 1.2 m in from its west side: 15 rises of under 20 cm, treads 28 cm, a metre wide; the upper floor open over it, with a landing 0.8 m beyond its head, and the way along its back to its foot with a landing 0.8 m before it, kept clear of furniture | A walkable stair within the movement's step, along a wall so it splits no room, which no piece closes |
| The open stair's parts | Oak treads 5 cm thick housed in a string 5 cm thick either side, 29 cm deep under the nosings; a handrail 0.9 m over the nosings on two balusters a tread, from a newel at the foot to one at the head; the same rail 0.9 m over the floor round the well upstairs on each side but the head's, behind it too where the floor runs on there, kept clear of furniture. One walks under its high end, where 1.8 m clears it, and neither steps off its open side nor walks into its well | The owner's open stair with a rail; 0.9 m is a stair rail's height; the rail round the well keeps one upstairs from walking into it |
| Coming in | A player comes in on the ground floor by the door, under any storey over it | The door is downstairs |
| Furnishing upstairs | A piece is placed on the floor of the storey the player stands in, its lift from that floor; only that storey's pieces are faced to move; a piece under the ground storey's ceiling is that storey's and one from it up the upper's, so none is lifted or sunk into the other; a house's cap counts both storeys' floors | The placer works as it does downstairs |
| How its price is worked out | Overlook's price a metre, 250 Aurem (12,000 for a 48 m² home), times both storeys' floors, rounded to the Aurem | A price the owner's answer kept, the same everywhere for the same floor |
