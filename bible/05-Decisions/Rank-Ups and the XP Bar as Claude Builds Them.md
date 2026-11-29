---
type: claude-calls
date: 2026-11-29
status: in force
---
# Rank-Ups and the XP Bar as Claude Builds Them

The owner asked for rank-up notices and an XP bar after Destiny's, and to "take autonomy and design this to 100%"
([[Characters and Ships Rank Up as Destiny Shows It, Over a Thin Gold Bar]]). Everything below is Claude's, and the
owner may change any of it. How it works: [[Interface]].

## The notice

| Call | Chosen | Why |
|---|---|---|
| When | The character's level, or the ship's, rises in a gear message the room sends; never on the first one after loading, a character chosen or a reconnect | The game sends only the level, so a rise is read by comparing; a first message is no rise |
| Where | Centred across, its emblem's middle at 38% of the screen's height from the top | Destiny's place, kept clear of the crosshair |
| The emblem | Our own, never Destiny's: the character's two rank chevrons pointing up inside a thin diamond; the ship's a ship's wheel of eight spokes behind one chevron. Pale gold, a third opaque, with a soft glow | The reference's large pale mark, as a rank and a ship's own |
| The words | "LEVEL UP" (the ship's "SHIP LEVEL UP") in wide-spaced capitals across the emblem, the new level in a small framed box under it, then one line in smaller spaced capitals | The reference's three lines |
| The last line | What the level opens, from the rules: a sea, a playlist, a dungeon or a Breach that opens at it, else an emblem earned at it; for a ship, a hull the shipyard sells from it; else "ATTACK AND DEFENCE RISE" or "SHIP POWER RISES" | Destiny's line names what the level gave; this game has no upgrade points, so it names what is true |
| Its motion | The emblem fades in growing from 1.12 to its size over 0.35 s, a thin light sweeps across it once, the words follow 0.2 s after, their spacing closing in; it holds 3 s and fades over 0.7 s. Under reduced motion it only fades | The reference's arrival, quick and quiet |
| Its sound | Each its own cue, played as it appears: `ui.rankup` for a character, `ui.rankup.ship` for a ship, the owner's picks on the sound sheet | The owner's "their own sounds (freesound)" |
| Several at once | Levels gained together show once, at the last level, its line the highest thing opened; a character's and a ship's together show one after the other | One notice a moment, never a stack |
| Held | While a menu, the map, a cutscene, the dialogue or a loading screen is up, it waits and shows when the play view returns | Never lost under a window |
| Input | It takes none and stops nothing | A notice, not a window |

## The bar

| Call | Chosen | Why |
|---|---|---|
| Size and place | 3 px tall at 1080p, as the interface scales (never under 2 px), the whole width of the screen at its very foot | The owner's very thin bar spanning the bottom |
| Its detail | A near-black track a little seen through; the fill a gold running from brass to pale gold along it, a lighter line along its top, faint notches at each tenth, a soft bright point at its leading edge, and a slow light passing along the fill every 8 s (still under reduced motion) | The owner's "detailed filling bar", with no text and no figures |
| A gain | The fill eases to its new share over 0.6 s; the stretch just gained glows a whiter gold and fades over 1 s | The gain is seen without a number |
| A level | The fill runs to its end, flashes, and starts again from the new share | The level is seen on the bar as well as told |
| Whose | On land, under the ground and in the social spaces, the character's; at sea aboard, the ship's, in the same gold | One bar at a time, the one being earned |
| What it fills toward | The character's next level to 20; past 20, where levels come from Prestige, the next Fruit of Dagon (every 20,000 XP). The ship's next level from its XP; past its XP levels, full and still | Past 20 XP buys a Fruit, as Destiny's bar runs on past its cap; a ship's XP past its levels buys no level |
| Hidden | With the interface: menus, the map, cutscenes, the loading screens | Part of the play view |

## As built

Where a row above left a choice open, the build made these.

| Call | Chosen | Why |
|---|---|---|
| A rise, read | Between two gear messages of the room the player plays in; a room's first message, and the messages while it reconnects and its first after, only set where the levels stand | A character chosen loads the page again, so a room's first message covers loading, a choice and a reconnect alike |
| The last line's order | At the highest level risen: a sea, then a playlist, then the week's Elite or Abyss Dungeon, then a Breach's tier, then the emblem earned there; the gates' own words, their level left off ("ELITE SEAS OPEN", "THE ELITE PLAYLIST OPENS"), the week's dungeons named as their entrances name them ("THE ELITE DUNGEON OF THE WEEK OPENS"), a Breach's tier as its gate says it ("A BREACH AT NORMAL OPENS"), an emblem as "BOATSWAIN EMBLEM EARNED", a hull as "THE SHIPYARD SELLS THE SCHOONER" | The words the rules already show the player, each opened thing named once |
| The light's sweep | A soft pale band crossing the emblem's square once, 0.8 s, after it has come | One pass across, as the reference's sheen |
| The words | "LEVEL UP" three steps of the face tall in a view 900 px or taller (two below), the level and the line two steps (one below), each on a dark halo; their spacing closes from 16 to 8 22nds of their size | Large and wide as the reference's, the line quiet under it |
| Held | A notice waiting under a window keeps its place in time: one standing as a window opens stops, hidden, and goes on as the view returns; its sound plays once, as it first shows | Never lost, never heard twice |
| The bar under reduced motion | The passing light holds; the gain's ease and glow and the level's flash still play | They tell the gain; the passing light is only ornament |
| The bar's leading point | A soft light rising from the bar's foot at its leading edge, all of it on the screen, not shown once the bar stands full | A light half under the screen's edge reads as cut off; a full bar has no edge to lead |
| The emblem and the words | The character's chevrons stand in the diamond's upper half, the ship's one chevron over its wheel's hub, both above "LEVEL UP"; the emblem is cleared, soft-edged, across each row of the words, so no line of it crosses a letter; a soft gold glow stands behind it, quiet over a bright sky | The reference's words read clear over its emblem |
| The rule | A hairline of gold at the height of "LEVEL UP", running out from both sides of the words well past the emblem and fading to nothing at its ends, drawn outward from the words as they come; under reduced motion it fades in whole | The reference's line through its title |
| The bar's notches | A little stronger over the fill and the track both | Readable but quiet |

