---
type: system
status: live
code:
  - client/src/game/rankLayer.ts#rankLayer
  - client/src/game/rankUps.ts#RankWatch
  - client/src/game/rankNotice.ts#rankNoticeNode
  - client/src/game/xpBar.ts#XpBar
  - content/gear/emblems.json
  - content/gear/shipyard.json
---
# Rank-Ups

A notice as a character's or a ship's level rises, and a thin gold bar of the XP toward the next, drawn by the
[[Interface]].

## How it works

A character's level rising, or their ship's, shows a notice after Destiny 2's level-up
([[Characters and Ships Rank Up as Destiny Shows It, Over a Thin Gold Bar]], built as
[[Rank-Ups and the XP Bar as Claude Builds Them]]):

- **The notice** (`rankNotice.ts`): a large pale gold emblem (its lines a third opaque, a ship's wheel about a fifth),
  sized with the words by the HUD's step and zoom so the notice keeps one proportion at every view, its middle 30%
  down the view where there is room and always under the compass's column and above the crosshair (smaller on a
  phone), a soft glow behind it (a dark amber under a gold, so it reads over a bright sky and a dark ground alike): for
  a character a thin diamond with two rank chevrons pointing up in its upper half, for a ship a ship's wheel of eight
  spokes behind one chevron. Across its middle "LEVEL UP" ("SHIP LEVEL UP") in wide-spaced capitals, a hairline gold
  rule running out from both sides of it well past the emblem and fading to nothing; the new level in a small framed box
  under it, and one line in smaller spaced capitals naming what the level opens. The emblem is cleared across each row
  of the words, so none of its lines crosses a letter. The emblem grows in from a little larger as it fades in and a
  thin light sweeps across it once; the words follow, their spacing closing in; it holds three seconds and fades. The
  rule draws outward from the words as they come. Under reduced motion it only fades. Each plays its own sound as it
  appears, the owner's picks: a character's "Level Up" (`ui.rankup`), a ship's "Ship Bell Two Chimes"
  (`ui.rankup.ship`).
- **The last line** (`rankUps.ts`) names only what this character can now enter, from the rules: a sea or the week's
  dungeon the gates opened at the level (the room module's `room_gates`, at the character's prologue), a Breach's
  first tier that opens there once the prologue is played (its plan), else the emblem earned at it
  (`content/gear/emblems.json`); for a ship, the hull the shipyard sells from it (`content/gear/shipyard.json`), else
  the ship's emblem earned at it; else
  "ATTACK AND DEFENCE RISE" or "SHIP POWER RISES". The playlists open with the seas, which are named first; a
  Breach's Hard needs its Normal won, which the page is not told, so neither is ever named. In a narrow view the words
  shrink to stand 16 px clear of the edges.
- **When** (`RankWatch`): the level is read from two gear messages of one room, so none shows for a room's first
  message, after a reconnect, on loading (a character chosen loads the page again), or for the player's own
  character's first word after the stand-in a land room joins with; and only for a level above the highest heard
  since the page loaded, as levels past 20 come and go with the armour and modules worn. A level the story's room
  gives on the wreck shows once the play view returns. Levels gained before a notice shows show once, at the last; a
  character's and a ship's in one message show the character's first. Under the menu, the map, a cutscene, the
  dialogue, the controls' sheet or a loading screen (a fast travel's veil among them) it waits, and shows when the play
  view returns; a hidden page holds it. It takes no input.
- **The bar** (`xpBar.ts`): very thin (3 px at 1080 pixels of view, never under 2), the whole width at the view's very
  foot, with no words. A near-black track a little seen through; a gold fill from brass to pale gold, a lighter line
  along its top, quiet notches at each tenth, a soft light rising from its foot at its leading edge and a light passing
  along it every 8 s (held under reduced motion); no point while it stands empty or full. A gain eases on over 0.6 s,
  its stretch glowing whiter and fading over a second; a level by XP runs the fill to its end, flashes it there across
  the whole bar and starts it again from the new share, and past 20 a Fruit of Dagon grown does the same, a level from
  the armour moving it not at all. On land it is the character's, toward the next level to 20 and past it toward the
  next Fruit; at sea the ship's, aboard the player's own, toward its next level, and past its XP levels full and still.
  It hides with the rest of the play view, its run waiting with the notice.
- A development page playing alone stages the gear both read with `__qaRank` ([[Browser QA]]).
