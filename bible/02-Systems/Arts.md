---
type: system
status: live
code:
  - content/arts/arts.json
  - client/src/game/artsPage.ts#artsPage
  - client/src/game/artsPage.ts#ArtsState
  - client/src/game/artsRows.ts#artsRows
  - client/src/game/gearWindow.ts#startGearWindow
  - client/src/game/artsCards.ts#ArtsAsk
  - client/src/game/artsCards.ts#coreChoices
  - client/src/game/artsCards.ts#spellCard
  - client/src/player/artGlyphs.ts#abilityPictures
  - client/src/player/artGlyphs.ts#mapSvg
  - client/src/player/artGlyphs.ts#EMBLEM_FRAME
  - client/src/game/artScenes.ts#sceneOf
  - client/src/game/artScenes.ts#sceneStep
  - client/src/game/artStage.ts#artStage
  - client/src/game/artsCards.ts#rechargeWords
  - client/src/game/artFragments.ts#FRAGMENT_MAPS
  - client/src/combat/abilityBar.ts#AbilityBar
  - client/src/combat/abilityBar.ts#abilityBarOf
  - crates/gear/src/arts.rs#WornArts
  - crates/gear/src/arts.rs#ArtRefusal
  - client/src/game/artLevels.ts#levelOf
  - crates/room/src/arts.rs#Casting
  - crates/room/src/forest_waves.rs#unbounded
  - crates/room/src/arts.rs#spell_power
  - crates/room/src/spells.rs#SpellSeen
  - crates/protocol/src/gear_wire.rs#WEAR_ART
  - client/src/network/artMessages.ts#ArtState
  - client/src/network/artMessages.ts#SeenSpell
  - client/src/combat/casting.ts#CastKeys
  - client/src/combat/casting.ts#abilitiesAt
  - client/src/combat/spellEffects.ts#SpellEffects
  - client/src/combat/spellLooks.ts#SpellLooks
  - client/src/combat/spellLooks.ts#veiledIn
  - client/src/combat/spellLooks.ts#castLookOf
  - client/src/combat/spellDrawers.ts#DRAWERS
  - client/src/combat/spellLands.ts#Lands
  - client/src/combat/animaMoment.ts#AnimaMoments
  - client/src/combat/animaMoment.ts#showAnimaEdge
  - client/src/combat/spellPictures.ts#sigilSprite
  - client/src/combat/spellLines.ts#runeRing
  - client/src/combat/spellPixels.ts#billboard
  - client/src/combat/spellPixels.ts#birdSprite
  - client/src/combat/spellLines.ts#boltLine
  - client/src/combat/spellLines.ts#Tails
  - client/src/combat/casting.ts#daggersAim
  - client/src/player/cardLooks.ts#STATUS_WGSL
  - client/src/forge/compose.ts#composeFrame
  - client/src/testground/artsPanel.ts#artsNodes
  - crates/combat/src/anima.rs#aloft
  - crates/combat/src/anima.rs#lashing
  - crates/room/src/animas.rs#Aimed
  - crates/room/src/animas.rs#hand_of
  - client/src/player/animaPoses.ts#gripAt
  - client/src/combat/lashDrawers.ts#shadowLashes
  - client/src/combat/animaDrawers.ts#storm
  - client/src/combat/hover.ts#liftIn
  - client/src/player/animaShown.ts#animaMove
---
# Arts

The Arts are the game's subclasses ([[Arts Are Overlook's Subclasses]]): Storm, Divine and Shadow, each with an
Anima that roams with its caster ([[Each Anima Gets Its Own Forge Move and Roams With Its Caster]],
[[The Roaming Animas as Claude Builds Them]]), two Tenets and a Core of cores
([[Arts and Loadouts as Claude Shapes Them]], [[The Arts' Fragments Are Called Cores]]). Every name, word and number
the client shows comes from `content/arts/arts.json`, the file the rules read too, the cores' numbers with it.
An Art, its Anima and each Tenet are earned on its house's quest ([[Quests]]): a new character wears none until
then, and a character made before earns them all. This note covers what the player sees (the Art's screen in the menu,
the Art's diamond on the Character page, the ability bar on the HUD), how the rules cast each spell, how the browser
asks for a cast, and how each spell looks.

## How it works

- **The Art's diamond** is the first row under the Character page's Weapons heading, as tall as a slot's row, so the
  weapons' rows stand level with the armour's: the worn Art's emblem, "Art" and its name in its element's colour, its
  level as five small pips under the name. Its card names the Art, its spells and its words. Pressed, it opens the Art's
  screen in the Character page's place, the focus on its Anima, the footer's Back closing it as Escape does.
- **The Art's screen**, after Destiny's subclass screen: the Art's scene behind it (below), its drama in the room right
  of the rows, over a dark ground lit in the Art's colour, strongest at the right and darkened at the top and foot. At
  the top left, the worn Art's name, its element, its emblem large in a double diamond of its colours with brass at
  the points, the three Arts' diamonds, then its words, kept two lines tall so nothing moves as the Art changes. The
  others stand subdued; the worn one is ringed in brass, a focused one in white, each 2 px over a dark pixel. Pressing
  another asks the room to wear it. To the right, in rows under engraved headings tinted in the element and ticked at
  their right ends: ANIMA (one large tile) and TENETS (two tiles), each over the key bound to cast it (R, Q and G at
  first; the pad's button drawn on its cap while the pad was played last), and CORE (three slots), the Core's heading
  counting what is set and owned ("Core · 1 of 3 · 2 owned") and its rule as long as the line above. Under the
  Core, each core set is written out: its name in the element's light, what it does after it.
- **The level** ([[Factions]]): the worn Art's name carries five pips lit to its level, read aloud as "Level n". Under
  the three Arts' diamonds (each with its own small pips, so they never move) its bar fills with the XP its deeds
  earn: "3,200 of 8,000", then, full, "Ready to rise at the Stormcallers' counter", or "Highest level", in brass when
  full or at level 5, with the faction's emblem small at its end, its card naming the faction and what its counter
  does. The element's line says the share the spells hold ("Spells at 70%"). Spell and core cards give their
  numbers at the level worn, the harm and healing by its power and how long a spell and its buffs last by its lasting
  (the Sunwell's healing a second too), with what differs at level 5 muted under them; the rest as written. A core
  not owned stands dim under a padlock, its card saying how it is had ("Raise the Art at the Stormcallers' counter, or
  buy it there from their first rank."), and choosing it in a slot's flyout is refused before it is asked, with the
  refusal's sound and words. Until the room has said where the player stands, every Art shows level 1 with every
  core owned, so the screen locks nothing the room would allow.
- **Tiles** are the menu's gear tiles ([[Menu]]), their bevel and glow in the Art's element where an item's are in
  its rarity. A spell's tile is no press: it takes the focus for its card, and its key stands on a keycap centred
  under it, half over its frame, as on the bar. An empty Core slot keeps its frame whole and its mark faint.
- **Cards.** Each spell, core and Art shows a card beside its row (the Arts' diamonds, the Anima and Tenets, the
  Core's slots, a flyout) so it never covers the next tile, drawn as the gear's cards are, its band in the element:
  the name, Anima, Tenet or core, the element's glyph and name, the picture, then for a spell its recharge large
  ("Recharge": under a minute in seconds, "38 s", else minutes and seconds, "8:20") over its numbers (damage, radius,
  reach, how long it lasts and the rest), and what it does.
- **The Core.** Pressing a slot opens its flyout beside it, as a gear slot's does: the Art's six cores. The one
  set in this slot is set in brass. One set in another slot is dimmed, its slot's number in its corner, and refused
  with the refusal's sound: a core is never set twice. Choosing another asks the room to set it, and the flyout
  closes; the slot stands in brass until the room's word comes, then flares white and in the element over 0.36 s with
  a bell, as a gain chimes.
- **Asks.** The screen changes nothing itself. It asks the room `{ kind: 'wearArt', art }` or
  `{ kind: 'setCore', art, slot, fragment }`, and shows the Art and Core the room last sent.
- **Keys.** The footer lists them: Click, the arrows, Enter and Escape. The arrows move to the nearest tile that way.
  Enter chooses. Escape closes the flyout, then the screen, and the
  focus goes back to what opened it. The screen is named by the Art's name, so a screen reader reads it first.
- **Sizes.** The face keeps its grid: 11 for words, 22 for headings, words and keycaps where the menu is wide, 33 for
  the Art's name (55 where wide). The pictures stand at whole multiples of their cells: the large emblem's 24 cells
  and its 32-cell frame at 8 (7 on a short screen, 11 on a wide one, 10 where wide but under 1000 px tall), the three
  Arts' at 2 (3 wide), the Character page's at 4 everywhere, the Anima's icon at 3, and the Tenets' and cores' at
  4. The screen starts at its top, 66 px down (33 on a short screen, 88 wide, 44 wide but under 1000 px tall), so
  nothing stands on half a pixel and its words stay above the foot. Past 1440p the menu doubles, the
  screen with it.
- **Pictures** are drawn pixel by pixel in the Art's element: its outline, a deep shade, the body, its light and a
  white heat, and brass for a frame's points. The emblems are 24 cells square in a diamond: Storm a forked bolt,
  Divine a sun with wings, Shadow a crescent holding a raven's eye. An Anima's icon is 24 square, a Tenet's and a
  core's 12. Cores share three marks: a diamond broken open is Expose, a four-point spark is Crit, an arrow
  turning round the icon is a cooldown given back.
- **The scene** is made by the page, cell by cell, each cell one of the four stops of the element's glow or none, at 4
  px a cell (6 where the menu is wide). Storm is a stormy sky over a ridge, rain slanting under it, four forked bolts
  striking in turn, each flickering twice and lighting the clouds round its root and the ground it strikes. Divine is
  a sun rising over a sea, its twelve rays turning, two wings of flame flickering up from its flanks, embers drifting
  and its light broken on the water. Shadow is stars and a dusky haze round a crescent, the rest of its disc faint, a
  raven's eye in its hollow that glances about and blinks, stars lighting in crosses one after another. Its middle
  stands in the room right of the rows, and it fades out toward the left in a dither. Its still cells are worked out
  only when the Art or the screen's size changes; it steps six times a second round a loop of 48 steps, only while
  shown. With less motion asked for, it stands still.
- **Motion**, in steps: opening, the scene fades in, the emblem opens from its middle, and the rows rise in turn, all
  within 0.4 s; wearing another Art flashes the screen in its colour and opens its emblem again. The Anima's tile
  breathes. With less motion asked for, none of it plays.
- **The ability bar** stands at the bottom left, left of the weapons, after Destiny's abilities ([[Interface]], "The
  Arts and weapons"); in a sea fight the ship's abilities stand there in a bar of its build
  ([[A Ship's Abilities Stand at the Bottom Left, as the Arts Do]]). The Anima's own icon, the one the Art's screen
  shows, stands in a diamond 68 px across: unlit but for its outline, it fills with colour a row of cells at a time from
  the bottom as it charges, and full, the diamond glows in the Art's colour. Each Tenet's icon stands in a ring 44 px
  across, dimmed while it recharges, under a dark wedge that sweeps away clockwise from the top in 6-degree steps; with
  9 seconds or fewer left, the seconds stand in it, rounded up, the icon stepping back so they read. Ready, its ring is
  lit in the element. Each key stands on a keycap under its icon, and a screen reader hears it after the ability's name:
  the key bound now (R, Q and G at first), or while the pad was played last its button, drawn on the cap as the ship's
  bar draws one (`hudKeys`, `capFace`). While the player's Anima is out it glows as it does full and its rows drain
  from the top with its time left, read aloud as "out" with the share left; it drains from the release the page
  foresees for each of the three, before the room's word, and counts down on the clock its Anima is drawn by (the
  Sunwell's the room's, Tempest's and the Lashes' the page's predicted one). A spell just cast flashes its frame white
  for 0.5 s; while the player cannot
  cast (staggered, down, drinking or dead), every icon greys under a hatch. While a house's horde runs for the player
  (the room's `quest_horde`; [[Quests]], "A house's horde";
  [[Keepers Give Gifts, the House Arts Come With a Horde, Escorts Ride, and the Horse and Ship Are Taught]]), the Art is
  unbounded and the bar shows it: each ability glows in the Art's colour, stronger than a ready one and swelling slowly
  from 2 to 4 px over 4 s (still at 3 px with less motion asked for), under an infinity mark, 11 by 5 cells, standing
  above it to say it costs nothing; a screen reader hears "unbounded, ready". The glow and the marks go the frame the
  room's word no longer holds the horde, and while the player cannot cast; an ability not earned keeps its padlock
  alone. At the display's larger step (1500 by 900 and up) the diamond is 102 px and a ring 66, the keycaps at 22. The
  bar is worked out from the Art worn, the Anima's charge and each Tenet's recharge, as shares, and drawn afresh each
  frame by the game. With no Art worn it is not shown. The ship's bar in a sea fight is built of the same rings and
  keycaps (`combat/ringSlot.ts`; [[Interface]], "The sea fight's readout").

## In the rules

- **Worn and kept.** A character wears one Art, Storm from the start, and keeps for each Art a Core (three slots,
  each holding a core's place in its Art's list or nothing), a level from 1 to 5, XP toward the next and the
  cores it owns. All are saved with the character; a save without them wears Storm at level 1 with every Core
  empty, one with no cores owned listed owns what its Cores held, one without levels starts every Art at level 1
  ([[Characters Made Before the Arts' Levels Start Every Art at Level 1]]), and a broken one is made whole
  on reading ([[Gear]]).
- **An Anima out.** Each Anima goes with its caster for its time: no Anima charges while one is out, by its recharge
  or a kill's share, as a Super's bar drains in Destiny, nor is any given (the Test Ground's grant leaves it as it is,
  and the story's Storm fills it only as it ends). A caster's fall ends it, in a fight or to the section (past its
  edge, or a fall where falls kill), and the status it holds them in with it. One cast while another is out (an Art
  held unbounded) takes its place. A horde lends the Anima whole: one ending with an Anima out leaves its share empty,
  as the cast left it.
- **The hands.** Tempest and the Shadow Lashes take the hands: a guard, its parry or a draw in hand ends as either
  takes hold, and as Tempest takes hold a weapon's swing too, its blow never landing, and none begins while it is out,
  whatever the input says. Neither is released for a rider or for the Lodestone's bearer (a cast let go so costs
  nothing), no one mounts while either is out, and taking up the Lodestone lets either go, its status with it, as a
  recast's replacing does. The Sunwell leaves the hands free.
- **Levels.** Kills fill the worn Art's bar, and its faction raises it a level for a price, a core of the
  player's choice owned at each rise; the faction also sells cores ([[Factions]]). The level weighs every spell's
  harm and healing and how long it and what it gives last, at 0.6 of the numbers below at level 1 up to the numbers
  below at level 5 ([[Factions]], "Power by level"). A spell keeps its Art's shares and Core from its cast: a spell
  still out after a swap keeps the Core of the Art that cast it, and Linked heals by the share of the Sunwell that gave
  it, even after its caster leaves. The cards show each number with the worn Core folded in, and a core's words
  name its seconds at the level worn. A Test Ground player starts every Art at level 5 owning every core.
- **A room without Arts.** A room told to forbid them (`Room::forbid_arts`), as the prologue's wreck's is
  (`Room::story_wreck`), takes no cast and charges nothing, a kill's share included; no core works; a blow
  in an Art's element is no more than another; and the player's gear says Art 0, its Anima and Tenets empty.
- **The story's Storm.** On the wreck, once the wisp engulfs the player, the room gives them the Storm
  (`Room::story_storm`): its Arts work again, and the Storm is worn, its Anima (Tempest) and both Tenets (Quicken,
  Arc Lash) earned and charged full (an Anima still out runs on, and the Storm's fills only as it ends), so its bar
  shows and each is cast as anywhere ([[Prologue]], "The teaching"). The prologue's end (`Ask::FinishPrologue`) takes
  it back from a character that had not finished it, unearned and unworn
  ([[The Prologue Is Reworked With Real Armour, a Bow, the Storm and No Elites]]).
- **A house's horde.** While a house's horde runs for a player, the room holds their worn Art unbounded
  (`Room::unbounded`): its Anima and both Tenets are full every tick, a cast spending its share for that tick alone,
  and all three abilities cast, earned or not; the page lends the worn Art whole to its bar and keys while the gear
  message's `quest_horde` says it runs (`ArtState.lent`), `arts_earned` saying only what is earned. It
  holds for that player alone, and ends with the horde, as its barren block's last wave falls or the player leaves
  ([[Quests]], "A house's horde").
- **Asks.** The room answers `wearArt` and `setCore` as it does the gear's asks, in turn with the player's inputs.
  An unknown Art is refused (answer 110), a slot outside 0 to 2 (111), a core outside 0 to 5 (112), one set
  already in another slot of that Art (113), and one not owned (114). Only the worn Art's Core changes its spells.
- **Charge.** The room keeps each player's Anima and Tenets while they are in it, as shares from 0 to 1, and an
  account's for ten minutes after it leaves, as it left them: they are its again as it rejoins, or empty if it now
  wears another Art. It keeps as many as it holds players, the oldest let go first. The character keeps them too, so
  a return within ten minutes to another room finds them as left (`left.rs`,
  [[The Audit's Leftovers Are Fixed as Claude Suggested]]). A first join, or one past ten minutes, starts the Anima
  empty and the Tenets ready. Each share fills over its worn spell's recharge, a tick at a time. Each kill the player
  makes gives the Anima 2% more. Wearing another Art empties all three and lets go a cast on its way, so no recharge
  runs at another Art's pace.
- **Casting.** An input names a spell by its number: its Art's number less one, times three, plus its ability (0 the
  Anima, 1 and 2 the Tenets), plus one, so 1 Tempest to 9 Vanish. The room takes it only if it is the worn Art's,
  its share is full, no other cast is on its way, and the player is on foot and not staggered, Charged, drinking
  ([[Three Healing Charges, Refilled by Blows and Kills]]), dead or dead past a section's edge. It releases 18 ticks
  (0.3 s) after the tick that took it. If the player is staggered, Charged, drinking, dead or dead past the edge by
  then, it is lost and costs nothing; else its share empties and the spell is cast. Casting is attacking: any spell
  but Vanish ends the caster's veil as it is cast, though a spell already out, an orb or a ring, does not (a lash's
  crack is a swing, which does); and
  any spell ends the grace of one stood again ([[Server]], "The dead").
- **Power.** A spell strikes foes alone, never players, in its Art's element: a foe's shield takes three times from a
  matching element and half from another. Its damage is weighed by the power of the Melee loadout's Attack (the Ranged
  one's with no Melee worn) against the foe's level, as a weapon's blow is, then by the statuses, as any blow is
  ([[Combat]]). No weapon's perk touches it or its kill. It is never parried or guarded; a dodge passes it whole, the
  status it would give too. Its kills pay the caster as a weapon's do, to the weapon whose Attack it struck with. It
  never turns its caster's soft lock. A spell that reaches players passes by one dead past the section's edge.
- **Gives back.** A Volt kill with Recharge set takes 4% off both Tenets; a Blaze kill while Linked, with Zeal, 5%;
  a weapon's kill with the perk Spellfeed on its loadout, 3% ([[Gear]], "Verbs"). A crit landed out of Vanish's veil,
  with Hunt, gives back half of Vanish's cooldown, once a Vanish. A Cosmic kill on an Exposed foe, with Dread, keeps
  the player's Shadow Lashes 2 s longer, and the status that holds them with them, a crack's kill on their last tick
  or after it too, at most to twice their own time from the cast. With Cruelty, the player's crits on
  Exposed foes deal 1.1 times. With Overload, every foe the player Charges, by any means, is Exposed too.

The numbers are an Art's at level 5.

| Spell | What the room does | Numbers | Core |
|---|---|---|---|
| Tempest | Its caster is held aloft (the status Tempest) for its time, taking half of each enemy's hit (its weapon's blow or its shot) while it holds them, but the whole of a boss's mechanic (its roar into a phase among them) or harmful ground, its storm riding their raised right hand at the shoulder 1.2 m up. An orb leaves the hand at once and on each half second's beat after, the beat the caster's own: a recast's first orb leaves a beat after the last of the Tempest it replaces, and a beat that finds them staggered or Charged passes unused. Each tick an orb makes for the living foe nearest the line from the caster's hand along where they aim now (to the crosshair's point each input carries, if it is within 30 m of the hand and within 45 degrees of the look across the ground, else 30 m along the look, its pitch held within straight up or down), within 4 m of the line, ahead, and within 30 m of the hand, else for the point aimed at; it turns after it as it flies, and is spent on the first foe it touches that a spell strikes (flying on through a bell, a Watcher or a foe across a boss's ring), on reaching a point with no foe, or once it has flown 30 m | 8 s, an orb every 0.5 s, 30 m, 18 m/s, 6 rad/s, 20 damage | Pursuit: an orb every 0.4 s |
| Quicken | Haste on the caster and every living player within reach | 12 m, Haste's 6 s | Gale: 18 m and 9 s. Momentum: Crit on the caster as long |
| Arc Lash | Aimed while held, then cast as it is let go: each foe within 7 m in a 70-degree cone along the aim is struck, then Charged | 16 damage, Charge by rank | Conduction: Charge 1.5 times as long. Overload: Exposed |
| Sunwell | A ring riding at the caster's feet, ending with their fall. Each tick, every living player within reach is Linked, so it lingers 3 s after | 10 m, 12 s | Radiance: 13 m, 16 s |
| Mend | Heals the caster | 40 | Mercy: players within 8 m heal 20. Resolve: Crit |
| Dawnflare | A bird flies from 3 m behind the chest along the aim, burning each foe within 3 m of it once a pass | 24 m in 1.6 s, 14 damage | Wings: a second pass back. Searing: Exposes |
| Shadow Lashes | Held in both hands (the status Lashes) for their time, the weapon put away. Each swing is a crack, the hands taking turns, its blow 9 ticks in and the next crack able to start 24 ticks in (7 and 18 under Haste), run at full pace; no guard or shot. As a crack lands, every living foe within reach in a cone along the aim is struck as the spell (no guard stops it), Exposed and heals the caster half the health it took, told as one spell's heal for the crack; what breaks there breaks. A crack begun holding the lashes lands as one, with that cast's Core, though they end before its blow; a weapon's swing begun before they took hold lands as a crack too. It is shown from the fist as the blow lands, 0.24 m to its hand's side, 0.62 m ahead and 1.38 m up | 10 s, 5.5 m, 110 degrees, a crack every 0.4 s, 14 damage | Hunger: heals all it took. Dread: see above |
| Dusk Daggers | Aimed while held, then a ring where it was aimed, drawn in to the reach, always on the ground there under the caster's own height, so in a dungeon on the caster's storey. Every 0.5 s from its first tick, each foe inside is struck and Exposed | 16 m, 4 m ring, 5 s, 6 damage | Blades: 5.5 m ring, 7 s |
| Vanish | On the ground, where a dodge could start, a dodge's hop the way the body moves, or back when still, landing the roll away, blows passing through it as a dodge's do. Then Veiled; out of what a dodge cannot leave (a dodge, a flinch's first 8 ticks, the tick before a blow lands, a reload, an overreach), the veil without the hop, and what the player was doing runs on | 3 m, the veil's 4 s | Night: 6 s. Hunt: see above |

- **Seen by all.** Each spell that lasts or moves is an entity every player is sent: each Anima going with its caster
  (Tempest's storm at the raised hand, the Sunwell at the feet, the Shadow Lashes at the chest), each orb, the
  Dawnflare and the daggers' ring. Quicken, Arc Lash, Mend and Vanish each leave one for half a second, and each crack
  of the lashes one for a quarter of a second from its hand toward its reach, naming the struck foe nearest its aim, so
  every screen can show them. A spell whose caster leaves goes with them.

## On the wire

- **The input** carries `cast`, the spell's number (0 none), and `cast_aim`, a point: with Dusk Daggers while it is
  held (spell 0) and as it is let go.
- **The input** carries the crosshair's point as `mark` whenever the player is aloft in a Tempest, and the room keeps
  each player's last (`Aimed`), which their orbs follow.
- **The player's own orbs** fly on the page where it foresees them. The room steers an orb by one rule,
  `room::steer_orb`, which `room-wasm` hands the page as `fighter_orb`: each frame, the page steps each of its player's
  orbs on from the room's last word on it, a tick for each input the room has not yet taken, by the fighter predicted
  after that input and the aim it sent, among the foes as the page keeps them. So an orb turns after the crosshair on
  the next tick, not a round trip later, and stands where the room's word later puts it, the diamond over the foe it
  now makes for. A new word is eased into over a few frames, never jumped to. The page also looses them as the room
  will, before its word on them comes: on the room's beat (the first of a Tempest at once, then every 0.5 s, Pursuit's
  0.4 s, a recast keeping the last one's beat, one that finds the player staggered or Charged passing unused), each
  from the raised hand by the room's own rule for it, `room::loose_orb`. As the room's word on each comes it takes the
  foreseen one over, drawn on as one orb. One the page foresees spent as the room spends it (on reaching the point
  aimed at, on the first foe it touches, or at its life's end) ends there, bursting where it is drawn or popping at its
  life's end, and stays gone while the room's word still holds it. The hover's thrust counts from the newest of them,
  and each is heard as it leaves the raised hand; the room's word on that orb plays no second cue. Where the page
  foresees none (no door, no Tempest of its player's), both go by the room's orbs. Others' orbs glide between the room's
  words as every spell does.
- **An Anima's end is heard** only as it ends: its time run out, or its caster struck dead. Another room's, left
  behind on a rejoin, and one a recast replaces end unheard. The player's own Tempest and Lashes are heard ending as
  the page ends them, where the player stands, once the room has held them out; the room's word on that end adds
  nothing, and one the room never held (a cast it refused) ends unheard.
- **The snapshot** carries `spells`, left out when there are none: each one's number, kind (its spell's number, 10 for
  an orb, 11 for a crack), caster, Art, where it is, where it heads (the Dawnflare's end, Arc Lash's or a crack's reach
  ahead, an orb's place a second on at its speed), the foe it seeks or the struck foe nearest a crack's aim, its age
  and life in ticks, and its radius. The statuses Tempest and Lashes cross with the fighter's others, so the browser
  predicts its own player aloft or lashing.
- **The player's own gear** carries `art` (0 where none works), `cores` (three slots an Art in the Arts' order, 255 for
  none), `anima` and `tenets`, each share as the tick that sent it had it, and `recharge`, how much longer the room
  takes to recharge them (1.5 under a run's Trickle, [[Activities]]). It is sent whenever a cast releases, a kill gives
  charge or an ask changes them; between, the browser runs each share on by its recharge times `recharge`
  (`abilitiesAt`).
- **The asks** are numbered 40 (`wearArt`, the Art in `column`), 41 (`setCore`, the Art in `column`, the slot in
  `slot`, the core in `node`) and, in the Test Ground alone, 36 (the Anima full, unless one is out, and the Tenets
  ready).

## In the browser

- **Keys.** `R` casts the Anima, `Q` the first Tenet and `G` the second. A press is sent only while the bar shows its
  ability ready, the pointer held and the player on foot, not staggered, down, drinking or dead; then no other is
  sent until the room's word shows that ability spent (its share under full) or another Art worn, 2 s at most (a cast
  the room lets fall sends no word). Any other word from the room in between leaves the keys waiting. Let go stays
  on `C`, and the guard on the left button or `F`, as DFO has them. While an Anima holds the hands (aloft, or the
  lashes held) the weapon is put away and is not drawn by a click, the ready key or a loadout's key, so it is as it
  was before once the Anima ends; the swing's button cracks the lashes whatever the loadout holds; neither guards nor
  aims. The crosshair shows meanwhile, the plain one shown when no weapon sets its own, in third and first person and
  in the prologue, with no count of shots beside it. With the menu open the game takes no keys, so `F` still dismantles
  a piece there.
- **Dusk Daggers.** Pressed, `Q` aims: the input asks for the crosshair's point as it is, and a faint ring in
  Shadow's purple lies where the room will lay it: that point drawn in to 16 m, on the ground's height there, as
  wide as the ring will be. Let go, it casts there.
- **Arc Lash.** Pressed, `G` aims: while it is held, the cone it will strike lies on the ground ahead in Storm's
  colours, from the caster's feet along the look, 7 m long and 70 degrees across, turning with the look: a floor
  dithered an eighth in the element's dark, its sides dotted in its body, and its far edge a steady line in its body
  under a jagged one in its light, struck afresh 12 times a second. Holding longer changes nothing. Let go, it casts
  along the look then. On a phone the Tenet's button is held the same way, and a thumb slid off it lets the aim go
  unspent. The key strip shows "Hold to aim Arc Lash" while Storm is worn, then "Release to strike" as it is aimed.
- **The cast's look.** A cast sent plays the cast move: from outside the forge's `cast` with its `spark`, the spark
  recoloured by its brightness to the Art's element and glowing in it (the forge draws the spark as hanging free, so
  the compositor is told to count it as the weapon, and only the spark is recoloured, never a weapon in the hand);
  in first person both casting hands, under the Art's light
  (Divine fire, Storm shock, Shadow magic) recoloured the same way. An Anima's cast plays its own move instead where
  the forge draws it for the figure ([[Sprite Forge]], "The Animas"): Tempest's `hover`, the Sunwell's `suncall`,
  the Shadow Lashes' `lashr` (a crack as they uncoil); the cast's stands in until then. Another player's cast plays
  the same, in the Art of the last spell of theirs the room sent.
- **The Animas' figure.** Aloft, the figure faces the aim, as the rules hold the body, and plays the hover whatever
  the body beneath does (a climb, a hang, a fall), its thrust on each orb the room looses (an orb leaving as its first
  frame shows; a sooner one, Pursuit's, starts it again) and through a Tenet cast there, its spark recoloured as the
  cast's is, the figure, its eyes and its camera drawn up the hover's height (`hover.ts`: up over the storm's first
  0.3 s, the player's own from their predicted release, a 4 cm bob on the page's clock, sagging 0.24 m over its last
  2 s and down over its last 0.3 s or
  from wherever it hung over 0.3 s however the hover ends, and kept up through a recast's new storm; its contact shade
  on the ground beneath it, half as dark 1.2 m up, and its shadow cast from where it hangs, on every page that draws
  them (the Test Ground draws neither for any figure); no footsteps heard). Each crack of the lashes plays its hand's
  move, its four frames through the crack (thrown back, brought over, cracked out as its blow lands, followed through),
  on the move its twin, over a cast's last moments once the lashes hold; at rest the figure runs and stands as it
  would, empty-handed. Under Tempest or the Lashes the worn weapons are left off the figure, on every page, and come
  back as the Anima ends. An Anima's cast holds its pose 4 frames as it is released, then plays on to its end (drawing
  only), the Tempest's too as it plays through the hover.
  Where the forge's moves are not yet drawn, the cast's thrust stands for the hover and its
  throw for a crack, and the storm and a crack's lash then leave the left hand the cast thrusts out, its right fist
  balancing at the hip; the forge's own moves, their own hand. Another player's figure shows the move
  their page sends, lifted by their status on every page and facing their aim aloft, their weapon put away while an
  Anima holds them. Whatever is drawn on or from a hovering player is lifted with them: their plate, Quicken's bolts,
  Arc Lash, Mend, Vanish, the Dawnflare, a Linked beam and its motes, and the blows, damage words and shots that land
  on them. An Anima's moves are composed ahead from its cast's charge, in the dress it will show (bare under Tempest
  or the Lashes), and the drawn hands read off the card on the
  screen, the last whole one while the next composes. A crack is heard as the lash's own crack, never the weapon's
  swing, and draws no weapon's arc: a swing begun under the Lashes to its end, however soon after its start they go,
  told by its crack's pace (combat's `LASH_TICKS`), as the room holds it. The player's own crack is heard and felt
  as their own blow as its predicted blow lands, its hits foreseen on each foe in its cone and reach (`crackReach.ts`),
  and the room's word on it is not heard or felt again; only the room's word on a crack answers it, so another
  spell's hit on the same foe (a Dusk Dagger's) keeps its own flash and sound. No ride is offered and no called horse
  mounted
  under Tempest or the Lashes, as the room refuses one. The first person's own: [[First Person]], "Under an Anima".
- **A room joined afresh** forgets a cast still waiting to be sent, the room's word on the Arts, the keys' wait and
  any aim: nothing from the old room goes to the new one.
- **The bar** is the fight display's, in the game and the Test Ground alike, written each frame from the room's word
  on the Arts. The game layer hands the combat layer its pictures.
- **The spells' view.** Every spell in the snapshot is kept and drawn gliding between the snapshots as the figures
  do (below). The fight keeps the last spell the player cast, with the room tick it was asked at, so an Anima's sigil
  starts as it is asked.
- **The Test Ground** has an Arts panel: the Art worn, each Art's level (a grant, 42, setting it with no XP and every
  core owned, the Test Ground alone), each Core slot, and a button that fills the Anima and readies
  the Tenets, so every spell can be tried at once ([[Test Ground]]). After each ask, the room's next word sets every
  list back to what it holds, so a refused choice does not stay shown.

## How they look

- **Drawn as marks.** Every spell is drawn with the fight's marks, in its Art's element: Storm's in Volt, Divine's in
  Blaze, Shadow's in Cosmic, in the Test Ground and the Game alike. Its pictures are made cell by cell, a cell two of
  a figure's pixels across (three for the Dawnflare and the sigils), each cell one of the element's four colours with
  nothing between, stood upright and turned to the eye as a figure's card is. Its lines are flat colours too:
  lightning is a glow in the element's body under a white-hot core, struck afresh 12 times a second. What bursts or
  trails throws the fight's sparks in the element. A picture nearer the eye than 0.6 m is left out.
- **Read from afar.** A line is never drawn thinner than about a pixel and a half at 720p for its core and three for
  its glow, however far off; a line or ring on the ground is widened where it is seen aslant, up to 1 m, so a spell
  20 m away still reads.
- **Where it is drawn.** Each spell glides between the room's snapshots as the figures do, a tick behind the newest,
  and what a spell lays on a figure (a crackle, a slash, a beam, a lash, a hand's storm) is laid where that figure is
  drawn. What
  lies on the ground is drawn first, then what stands, the farthest first. With no snapshot for a quarter of a second
  (the link lost, or the player sent away), no spell is drawn.
- **Start, life and end.** Every spell shows as it starts, while it lasts and as it ends: what lasts (the Sunwell,
  Tempest's storm, the Shadow Lashes, Dusk Daggers) blinks every other four frames over its last half second, and each
  Anima winds down over its last 2 s first: the storm sputters (its arcs down to one, the ball and arcs dimming to two
  fifths), the lashes fray (at the last half as wide, 35 in 100 of their glow's pieces broken off and their licks as
  many fewer, their forks shown on fewer frames, down to three in ten), and the Sunwell's sun and pool dim to two
  fifths. The player's own storm and lashes wind down and blink by their status as
  the page predicts it, on the tick the bar's pulse begins; each
  leaves a mark the frame after the room lets it go. A burst or puff left nearer the eye than 1.2 m for each of its
  sizes is not drawn, so none fills the view in first person.
- **Tempest.** A ball of lightning crackles in the drawn figure's raised hand (the orb's own picture at three quarters
  of its cells), three arcs leaping off it struck afresh 12 times a second; the hand is read as the lashes' grips are
  (below), and where the page has no points it stands at the raised hand where the room holds it, over the figure as
  the page draws it (the player's own as predicted). A ring of static lies on the ground
  under the caster, 1.8 m across, jagged by each strike, and a spark drops to it every 0.22 s while they hang aloft;
  Volt motes fall off them. It pops in the hand as it comes, and where the ball was last drawn as it goes. Through the
  caster's own eyes (first person, never a third-person camera however near) it crackles at the first person's aimed
  hand, its arcs and its pops drawn there a quarter as long and as large and an eighth as thin (a forearm from the
  eye), a picture drawn smaller than life culled only as much nearer the eye.
  Each orb is 21 cells, a white-hot heart in Volt's steps, its rim broken and three arcs thrown off it at each strike,
  with an afterimage of itself on every other row three frames behind, trailing a line that narrows and darkens in three
  steps over a quarter of a second, and Volt motes; a diamond broken at its corners blinks clear over the plate of the
  foe the player's own orb makes for (no one else's). It pops as it leaves the ball in the hand, and eases from there
  onto the room's path over its first tenth of a second, its trail starting where it joins it; through the caster's
  own eyes it is drawn a quarter of its size by the hand, growing to its own as it flies out. An orb that ends early has
  struck, or reached where it was aimed: a nova bursts there (a star for 3 frames, a ring for 3, a broken ring for
  4, 1.2 m across) with eight forks of lightning; one spent at its time pops.
- **Quicken.** A jagged ring of lightning on the ground at the caster's feet, swelling in three steps from 0.8 m to
  2 m over its half second, three bolts climbing the caster's front from the ground to the chest for eight frames,
  and a burst of sparks. A Hasted player leaves no trail; their figure is lit round its edge while the Haste lasts
  ("Statuses", below; [[Volt's Boost Lights the Character, House Pieces Drop in Dungeons, and a Lip Hangs as Caught]]).
- **Arc Lash.** Five bolts reaching out over 0.1 s, white-hot and thick for their first two ticks, then thinning in
  three steps: one to the chest of each foe in its cone and reach, nearest first, the rest fanned through it. Each
  throws a fork off one of its middle joints, up to 1.4 m long and turned 40 degrees off its way, struck afresh with
  it. A wave of static sweeps out over the cone's ground as they reach, 0.3 m wide across the whole cone: white-hot as
  it sweeps, then light, then the element's body, gone over the last third. A flash and a burst of sparks at the
  caster's hand; as they reach, an impact star on each foe struck, a ring jolting out at its feet and a zap earthing
  from its chest to the ground, and sparks at each end; a zigzag scorch in the element's dark under each bolt, breaking
  up over 1.2 s.
- **Sunwell.** Its ring stands at its caster's feet as the page draws them (the player's own as predicted, never a
  round trip behind): twelve dashes at its radius, turning, and inside them three bands 0.2 m wide pulsing in four steps
  a second. Its sun rides 3.5 m over their feet and 1.5 m along their aim, high in their view and never over their
  head, bobbing a cell at a time, its eight rays turning; a white-hot flash as it comes, and a burst as it goes. Every
  other Linked player inside it has a beam a metre long falling onto their head (never the player's own, which would
  stand in the middle of their view), and each Linked player six motes rising off them, cooling a step as they rise.
  A warm pool of its light lies at the caster's feet while it is out: a disc 2.2 m across in its body and one 1.2 m
  across in its light, faint.
- **Mend.** Over the caster's chest and nearer the eye than their cast, a white-hot flash with a cross through it,
  then a ring swelling and cooling in four steps, 33 cells across; eight crosses of light rising off the caster; a
  burst of embers.
- **Dawnflare.** A bird of fire 1.5 m over the ground, the forge's phoenix (below), its cells a figure's own pixels,
  turned to the eye in eight directions as it flies, its wings beating in four steps ten times a second, its outline
  flickering, a trail of fire twice an orb's width behind it narrowing and darkening over a quarter of a second, and
  embers streaming off it; within 2 m of the eye, as it flies out past the camera, only its trail and embers show. It
  leaves the caster in a flare of flame and a burst of embers thrown ahead. The ground burns where it passed: a lane
  1.5 m wide, a bed of embers in square cells an eighth of a metre across, each a held step of heat, white-hot down its
  middle and cooler to its broken edges, flickering 12 times a second and cooling to char over 1.5 s; flames stand all
  along it, one on each piece laid each thirtieth of a second, half a metre to a metre tall, flickering and sinking over
  the last of its life, none within 1.2 m of the eye; and embers rise off it. A foe it burns bursts in larger tongues of
  flame with an impact star and embers; at its flight's end the bird bursts in flame and embers, a ring of fire swelling
  on the ground beneath it.
- **Shadow Lashes.** Two lashes of dusk, each from the drawn figure's own hand (`player/forgeHands.ts`): the forge's
  measured points for the move, view and frame the figure shows, mirrored with its card, the fist's middle half a
  hand (5 cm) on from the wrist along the forearm, so a crack's cocked wrist still keeps it in the fist, seen where the
  picture shows it. The forge's keys (`player/animaPoses.ts`) stand in only until the points have come, or where they
  lack the move. Through the caster's own eyes they leave the first person's fists, at the knuckles read off each
  fist's own picture. They are pixel art in held frames
  ([[The Shadow Lashes Are Cosmic Pixel-Art Wisps With a Frame Animation Feel]]): their whole look steps
  12 times a second and holds between. Each is a body of Cosmic's dusk in a see-through glow of its body colour,
  tapering in steps from the hand (the glow 5, 4 and 3 figure pixels across, the body 3, 2 and 2), the last third split
  into two prongs spreading 0.4 m, thinner still (2 and 1), each flicking aside, their far halves breaking into dots of
  light and a glint at each tip. Light a pixel across runs down the body from the hand, a run every twelve joints with a
  white-hot head, and stars stand in the dusk; the glow wavers a pixel wider or narrower stretch by stretch and licks
  of it rise off the stem; four wisps of dusk curl up off each lash, rising, risen, thinning and torn off, two frames a
  stage, with two stars twinkling over it. Within 1.2 m of the eye a lash is its body and light alone. Through the
  caster's own eyes a lash stands six tenths as wide.
  At rest each drops to the ground beneath it and trails 2.4 m behind the way its caster's figure faces, curling to its
  side and swaying; seen through the caster's own eyes it drapes from the knuckles forward and down to the ground 3 to
  4 m ahead, in view, uncoiling from the fists over 0.3 s as they are cast. A crack is posed as a figure's frames are:
  four poses winding up to its blow, the blow held until it follows through, three recoiling, each pose leaving the one
  before it as a smear of dark dusk (none through the caster's own eyes). Through a crack, its lash is flung back and up
  over the shoulder through its first two frames (through the caster's own eyes held up and out ahead, never back past
  the eye, the cracking fist thrown out no further in than its own third of the view), then rolls out onto its line as a
  wave from the hand, the tip snapping last on the blow, straight out to the struck foe nearest the aim its blow had (or
  its full reach ahead), sagging a little, white-hot until it follows through, a thin arc of dusk flashing across its
  cone at its full reach for four frames (on the ground through the caster's own eyes); then it recoils back to rest in
  an S as the crack follows through. On the caster's own screen it lands at once where their predicted crack strikes,
  the foe nearest their aim in its cone and reach among those the room's crack strikes (none its spells pass by: a
  Breach's bells and Watchers, a deck's crew who gave up, any across a boss's ring; the first by number of two alike),
  kept from its blow however the look turns, never an earlier crack's foe however long the lead; the room's word on that
  crack corrects it only where it differs. Each crack's tip flashes white-hot with dusk sparks, and an impact star where
  it struck nothing; each foe it strikes has its one star where the hit lands. Through the player's own eyes, the star
  and sparks of a crack within 6 m are drawn at four tenths of their size, and so are a Cosmic kill's stars. As they
  come, a pop and smoke rise once at each grip they are drawn from and dusk sparks burst; as they go, a pop and smoke at
  each grip they were last drawn from. The player's own come and go with the page's own Shadow Lashes, a lead before the
  room's word.
- **Dusk Daggers.** Its ring, as it is aimed and where it lies, is a rune ring: a floor dithered an eighth in the
  element's dark, a dotted circle in its body 0.35 m in, and an edge in its light, white-hot for two ticks at each
  strike. Where it lies, ten dashes turn inside it at a little over half its radius against the blades, in its body,
  light at each strike, and sixteen stars rise off its floor, cooling a step as they rise. Two rings of blades whirl
  over it, each blade turning over in sixteenth-turns, the farthest drawn first: eight at four fifths of its radius,
  0.9 m up, and four at two fifths, 0.55 m up, turning the other way and faster; each outer blade trails its afterimage
  in the element's two darker colours. It lands with its blades raining in from 4 m higher and further out over its
  first fifth of a second, a ring of dusk bursting out to its edge and a burst of sparks. At each strike a slash crosses
  each foe inside it (white-hot one frame, light two), the nearest blade lunges at the foe's chest in a streak, and
  sparks burst there. It ends in a pop and a burst of stars, its blades flying apart in streaks.
- **Vanish.** A puff of dusk where the roll began, half again as large, swelling and thinning in four steps, a burst
  of Cosmic motes, and six small puffs of smoke left round it that rise and thin over a second.
- **Landing.** A spell that lands on a foe bursts in its caster's Art's element, whatever weapon is drawn
  ([[Weapon Glow]]), with an impact star where the orbs', Arc Lash's and the daggers' slashes' own marks are not.
- **An Anima's moment.** While the player's own Anima charges (its 18 ticks), its Art's sigil lies 3 m across at their
  feet: four rings lighting from the outside in, the newest white-hot, then its figure (Storm's eight spokes, Divine's
  sun, Shadow's crescent). As it is released, on every screen: the sigil white-hot for two frames, then cooling and
  breaking up in three steps of four frames; a ring bursting out across the ground, white-hot, light, then body, 4 m to
  7.2 m across over six frames; and the Art's flourish, its shaft from the sky holding 12 frames and thinning in four
  held steps: lightning from 9 m up onto the caster; the sun called down, a
  broad shaft falling onto the caster from 14 m up (through their own eyes, ahead of them, where the sun will ride) and
  the sun's own shaft to the ground under it; or the lashes rising, their pop and smoke at the grips they are drawn
  from (none of it through the caster's own eyes, nor sparks thrown within 2 m of the eye). An Anima come upon long
  after its cast has no moment, nor its arrival's pop, smoke or burst. The caster's own screen takes a frame of the
  element round its edge, bands of 8 pixels in its light outside its body, at a quarter opacity for two frames, then a
  sixth, then a tenth, gone after six, the view pushes in 5% and eases back in held steps over 20 frames, and the look
  nods in a small shake either way, a third of a degree at first and dying over 10 frames, in third person and first;
  reduced motion keeps the view still. No flash fills the screen.
- **Statuses.** Each shows in the figure's own pixels, on the player's figure as on a foe's. Exposed edges the
  figure two pixels thick, stepping between Cosmic's body and light four times a second, with a cracked diamond of
  nine cells beside a foe's head, clear of its plate. Veiled keeps the figure's outline in Cosmic's light, an eighth
  of its inside in dusk and a band of shimmer crossing it every 0.8 s; it shows no weapon outline, throws no shadow
  and has no contact shade. Charged strikes three jagged Volt arcs inside the figure, never past its edge, 12 times a
  second, edges it on alternate strikes and shakes it a pixel either way, and a foe throws 24 Volt sparks a second.
  Hasted lights the figure's edge in Volt, its light on the outline and its blue a pixel in, held still: no flicker,
  so it asks nothing of reduced motion. A figure both Charged and Hasted shows each. Tempest and the Lashes show as the
  Animas' own looks above; each stands first in the player's buff row, a ball of lightning and two crossed lashes.
- **The bird** is drawn by the [[Sprite Forge]] in Blender (`artbirds.py`,
  [[The Arts' Birds Are Forged in Blender]]), each beat as light alone, which the
  page turns into its element's four steps, so the bird shows in whatever element its caster's Art is. It is drawn in
  the forge's five views and turned to the eye as a figure is (eight directions, three of them mirrored), by the way it
  flies; at its flight's end it keeps the way it flew. Dawnflare's is a phoenix in a frame 110 pixels square: a crest of
  flame, a white-hot body, wings swept back and a long tail of plumes curling up. Side on, it is as long as the spell's
  own bird. From ahead and behind its wings are edge on, and their twist through each stroke turns their face to the
  eye once a beat. Until all its frames have come, the spell draws its own, coarser and side on, in their place.
- **What it costs.** Each picture is made once for each of its steps (the sun's 32 turns, the blades' 16, the orb's 16
  crackles, the birds' four beats each in eight flickers) and each run of its cells worked out once, and the spells' own
  layers are written over the last frame's in place. With every spell up at once, a frame of them takes about a fifth
  of a millisecond in Node and leaves about 0.3 MB to collect. The player's own orbs are foreseen once a tick, the
  frames between only flying them on: with two out, seven foes about and 24 ticks of lag, about a quarter of a
  millisecond a frame more at four frames a tick.

## Limits

- An Art is looked at only once worn: its diamond's card names its spells.
- The scene is the same for every player of an Art; it is not the player's figure, as Destiny's is.
- A core cannot be taken out of a slot, only replaced by another.
- The bar shows the Art's abilities alone, no buffs or debuffs.
- Another player's first cast shows the forge's own spark until the room sends a spell of theirs; after they change
  Art, their next cast shows the old Art's colour until its spell comes.
- A spell's pictures stand upright, as the figures do: seen from straight above they are thin.
- The hover is drawn, not flown: the body walks the ground beneath, so it crosses no gap a walker cannot, and a foe's
  blow aimed at the ground's height still reaches it.
- The room steps an orb on a tick that takes no input (a stalled link) or takes several at once, the page once for each
  input, so under a jittery link the foresight is a tick or two out until the room's next word puts it right.
- The page matches its own foreseen orb to the room's within 2 ticks: one more than 2 out is drawn and heard a second
  time until the room's word ends the foreseen one. Past half a second of lag (30 ticks) it foresees no further, so
  the drawn orb, its cue and the thrust come that much late.
- The player's own orbs are foreseen among the foes where the room last said they stood, not stepped on as the orbs
  are: a foe crossing fast under a long lag can be foreseen struck and the orb drawn bursting, though the room's orb
  flies on past it.
- A stalled link holds the player's own figure aloft past its Tempest, as it holds the player standing, until the room
  speaks again; then the figure settles from there.
- A crack's blow lands as the rules land it; the hit's own marks are laid where each foe is drawn.
- A cast is refused on horseback only as it is asked: one taken on foot still releases if the player mounts within
  its 0.3 s, unless it is Tempest or the Shadow Lashes, which are let go.
- A hovering or lashing player strikes no Breach's bell for the Anima's time: spells pass the bells by, by design
  ([[Breaches]]), and every orb and crack is a spell.
- A spell looks through walls: an orb, a crack or an area finds a foe behind a block, and an orb flies through one.
- Another player's Anima shows no charging sigil, only its release: the room sends no cast until it is out.
- What a spell leaves as it lands is laid at a foe's figure as drawn, not as the attack feel shifts it.
