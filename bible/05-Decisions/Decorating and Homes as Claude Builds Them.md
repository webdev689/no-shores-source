---
type: claude-calls
date: 2026-11-29
status: in force
---
# Decorating and Homes as Claude Builds Them

> "I want you to build everything to 100% and take autonomy to make everything detailed and the best that it can be."

The owner decided that the ship's cabin and Overlook's homes are decorated as DFO's were, refined
([[The Ship's Cabin and Overlook's Homes Are Decorated as DFO's Was, Refined]]). These are the calls Claude made
building it ([[Decorating]]); each is the owner's to change.

## What it settles

- **One law, one placer, one catalogue** for homes, the cabin and the outposts. The law is TypeScript, judged on the
  page and by the space's keeper, as the outposts' law already was; what it pays and gives back moves on the character
  in Rust, all or none (`gear::furniture`). The outposts keep their own store in the accounts, their caps by the hall,
  their quarter-metre grid and fifteen-degree turns, as their plot keeps them; they share the law's prices and the one
  placer. Homes and cabins keep their pieces at the accounts, in the `dwellings` table by their room's name.
- **DFO's refinements in the placer**: turn by 15° or 1°, lift by 5 cm or 1 cm from a metre under the floor to three
  over it, nudge by 5 cm or 1 cm, size from half to twice by a tenth, a quarter-metre grid on or off snapping along a
  wall, a piece that hangs set on the nearest wall facing out, move, copy and take down, a ten-piece hotbar of the
  last chosen, and a draft per visit sent by Confirm as one batch of at most 64 changes. Its keys: `[` `]` turn, PgUp
  PgDn lift, `-` `=` size, `;` `'` `P` `/` nudge, Shift fine, `\` the grid, Backspace take down, Home copy, 1 to 0 the
  hotbar, E place, Escape let go. The ghost stands before the player, its live preview, in place of DFO's free camera.
- **Prices** are the outposts' (50 Aurem a metre of reach at the piece's size, 25 to 500, half back); **caps** one and a
  half pieces a square metre of floor, never under 40 (a home 72, the cabin 96).
- **The catalogue**: 45 pieces under ids of their own, 25 forged furniture pieces and 20 of No Shores' modules, each
  plain, fine or grand for finds; the forged pieces drawn in the kit's timber and linen.
- **Furniture owned**: kept on the character, 99 of a piece at most; placed at no cost, back to its owner when taken
  down; a copy is bought. No chest gives an ordinary piece; the unique pieces are found as
  [[Unique Furniture as Claude Drafts It]] has them.
- **Homes are the eighteen plank doors under the hub's two ranges' arcades** (`west-1` to `east-9`), the walked hub's
  only buildings with doors (the city's buildings stand 12 m below the platform, grown by World 2.0 along the city's
  ground). Each is 8 m along its range and 6 m deep, one storey of 5.2 m, its range's share behind its door: plastered
  over a stone dado, boarded, beamed, two windows at its back, lit by its own lantern.
- **A home costs 12,000 Aurem** (250 a square metre), within the 50,000 a character holds; one home an account; bought
  by a second press of its door within six seconds; sold back at 85% (10,200) only once bare of furniture, so a sale
  never overflows a purse with pieces' refunds; sold, its room holds nothing. A home no one owns lets anyone in, to buy
  it.

  Replaced in part by
  [[Houses Are Bought in Underbough as in Overlook, Each Owner Entering Their Own Behind a Shared Door]]: anyone may buy
  a home behind any house's door, each owner entering their own; one home an account, in Overlook or in Underbough; a
  character holds 100,000 Aurem.
- **Who comes in** is one of: only its owner (the first), their company, their guild, anyone; a cabin keeps the same.
- **The cabin** opens only at rest, no voyage under way: docked, anchored, or stopped at sea; within 1.2 m of
  its companionway's doors (the Sloop's spot set on its main deck before its hatch, 3.5 m aft of its middle). Its
  leaving stands the player on its deck at those doors, facing out. The game draws the cabin by its published mesh
  (`export_cabin.py`), a way in waiting for it. The server lets a character into its cabin only from
  the sea or back from the cabin; the ship at rest and the player by its doors the page alone judges, as the sea's
  room keeps neither on the character.
- **A change the accounts never answer** sends its asker away unsaved, "Something went wrong. Try again.": they come
  back as the accounts kept them, the change with its payment or neither.
- **Played alone** (offline), the home's and cabin's keeper runs in the page with the same law, the player holding
  70,000 Aurem (enough for the dearest house's home, 65,000), a bed and two chairs for the page's session.
