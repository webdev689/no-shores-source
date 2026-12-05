---
type: system
status: live
code:
  - client/src/plus/emblems.ts#emblemSvg
  - client/src/plus/emblemArt.ts#emblemPixels
  - client/src/plus/emblemSign.ts
  - client/src/plus/emblemIcons.ts
  - client/src/plus/emblemLandmarks.ts
  - client/src/plus/emblemSmall.ts
  - client/src/plus/emblemGround.ts
  - client/src/plus/emblemScenes.ts
  - client/src/game/gearNodes.ts#emblemNode
  - content/gear/emblems.json
  - content/gear/triumphs.json
---
# Emblems

How an emblem is drawn: a sign and the nameplate it heads, shown wherever a player is named. Which emblems there are,
and how each is had and worn, is [[Gear]]'s ("Emblems").

## How it works

An emblem is a sign and the nameplate it heads, whose left square is the sign's own ground, as Destiny's are
([[Cosmetics Follow Destiny, Shown in Many Places]]). Each is drawn in the page, never from a picture, at two sizes from
the same art ([[The Emblems Are Gone Through One by One]]): the fine, a sign 48 cells square and a nameplate 240 by 48,
wherever it stands 48 px high or more in whole multiples of 48, and the small, a sign 24 square and a nameplate 120 by
24, everywhere else; each is shown only at whole multiples of its cells, so a sign asked for at another size stands at
the most whole size it holds (`emblemNode`). Its art (`emblems.json`, a seal's in `triumphs.json`) is its two ground
colours, its ink and accent, a texture, an icon, and a scene where it has one:

- **The sign** (`emblemSign.ts`): its icon is pixel art 32 cells square (`emblemIcons.ts`, `emblemLandmarks.ts`):
  the plain sail, the Founder's laurel and star, crossed oars, a ship's bell, a spyglass, a wheel, a star, a crown,
  each island's landmark ([[Cities]]), the Steward's spire for the Breach's two, a broken wax seal, the deep's
  maelstrom, the three houses' marks (a thunderhead and its bolt, a ship's lantern, the veiled moon) and the Tailor's
  six (a kraken, a barbed trident, a red sun, a moon on its wake, crossed cutlasses, a skull and crossbones), and the
  Angler's fish leaping at the hook. The small sign folds it two cells to one, keeping every line and glint, except
  where a fold would thin a line to a cell: the spyglass, the oars, the cutlasses, Cairnwatch's aqueduct and the
  Angler's fish each have a small drawing of their own, 16
  cells square, every stroke two cells wide (`emblemSmall.ts`). Lit from the upper left: an outline, a rim of warm
  light along its edges toward the light and a cool shade along those away from it, its body falling through three
  tones from a warm light to a cool shade, a shadow cast down and right, and a soft light behind it in dithered steps.
- **The ground** (`emblemGround.ts`): its two colours fall through five bands whose edges are dithered, darkening
  in dithered steps toward the nameplate's end; over it a fine texture (waves, stars, grain, weave, planks, stone,
  scales, rays, mist, stripes or chevrons), each lit and shaded in more than one tone, its lights leaning toward the
  accent and its shades cool. Every cell of the ground is kept dark enough that the game's light words over it read
  at 4.5 to 1 or better.
- **The scene** (`emblemScenes.ts`): across the right side of every nameplate and banner, faint behind the words, a
  scene of its own for each emblem and seal, tied to its icon and where it is had: the plain sail far out on a calm
  sea; the Founder's harbour at first light; the level emblems a ship's deck, rigged grander from Deckhand to First
  Mate; the ship's from Captain to Admiral a fleet growing on the horizon; each island its landmark and coast;
  Stewardfall the Drowned Vale's spires under still water, Forged in the Vale the same burning; Sealbreaker an Elite
  Dungeon's sealed doors; Lightless a lightless deep; the houses' storm, lamps on a quay and hanging veils; the
  Tailor's six a kraken rising round a ship, curling waves, red clouds at dusk, a moonlit wake, a fighting deck and a
  black flag; the Angler's Mark a quay at dawn, a rod out over the water; the three seals' fathoms, the Vale's drained
  bed and Saltmere's watch fires, and the Angler's seal, Every Water, a school's broken water far out, fish leaping. It
  never draws a sun or moon of its own. Its marks only shade the ground toward a cool dark or light it faintly; its few
  bright ones (a lamp, a beam, a fire) are bright only clear of the words (`clearOfWords`: past the name, title and
  level by the sign, 72 cells and a margin, and short of the Aurem at the end, 52 and a margin), and faint everywhere
  else. It comes in from the left through a dithered edge. A sign and a band have none.
- **The frame**: a cell wide, a second finer one inside it in the fine drawing, lit along its top and left, shaded
  along its foot and right.
- **The Hard Breach's emblem moves** (Forged in the Vale): red embers rise from its foot and drift right across its
  banner, a loop of twelve frames at eight a second, kept off its icon and clear of the words, in the room between
  them and in the strips above and below them (`emberRoom`); each frame is its own picture, laid in the atlas once
  and kept, and with reduced motion it stands on its first.

Behind a row or a header, its band runs the nameplate on, unframed, its texture and darkening ending short of its end,
so the colour it ends in fills on past it with no seam; the menu's banner carries its texture the whole way, as Destiny
2's heads its character screen, 96 px high in its fine drawing. It shows in the menu ([[Menu]]): its banner, the
Roster's rows, another player's details, the Appearance button's corner and screen, the Compendium's Emblems and Titles
tabs, quest cards and the Arts page; over the game ([[Interface]]): Inspect's banner, character select's slots (72 px,
the chosen 96), the company on the heads-up display, toasts and overhead marks (the sign's middle, cell for cell); at
the keepers ([[Counters]]): their crests (48 or 72 px) and bounty posters; and on a ship's flag (the small sign, a texel
a cell across and two down) and the Tailor's wares.
