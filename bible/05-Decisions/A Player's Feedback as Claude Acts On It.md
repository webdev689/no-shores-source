---
type: claude-calls
date: 2026-11-30
status: in force
---
# A Player's Feedback as Claude Acts On It

Every call Claude made acting on [[A Player's Feedback Is Claude's to Act On, in Full]], on the owner's "Make the best
and most detailed decisions". Each is the owner's to change.

## The first lessons

| Call | Chosen | Why |
|---|---|---|
| The ride to the Harbourmaster | Coming up to his stall counts walked up as well as ridden (within 8 m of his counter); the step keeps its words, "Ride to the Harbourmaster's stall" | The step before it is "Get down": a new player who did so and walked on was held there; nothing else in the lesson needs the saddle at the stall. Changes in part [[The Welcome's Gifts, the Hordes, the Ride and the Lessons as Claude Builds Them]] ("The marked point") |
| The bow's step | "Equip it from the Ranged slot", as the sword's step names the Melee slot | The player was not told where the bow goes |
| A sign the arms were taken | As the sword and shield, and then the bow, go into the pack, a notice at the foot: "In your pack. Press I to equip it from the Melee slot" (the Ranged slot for the bow), its key as bound, opening the Character page | The feed at the right showed the item, but nothing said it was in the pack or where it is equipped; the notice is the one the keepers' gifts already use |
| Changing shot in a sea fight | Every sea fight's task, the prologue's first, adds "Change shot" with its keys as bound (the wheel, or the pad's D-pad left and right), and under it what the shot in the guns does: "Round shot: holes their hull", "Grapeshot: cuts down their crew", "Chain shot: tears their sails, slowing them", "Heated shot: sets them alight" | Under "No need to sink them", a player who never played Black Flag learns the way to beat a crew; the words follow the rules' own weights (crates/naval/src/guns.rs: grape four times a ball's harm to men, chain four times to canvas, heated sets fires) |

## At sea

| Call | Chosen | Why |
|---|---|---|
| The speed | Whole knots, "12 kn", 10 px past the compass's right end, at sea and in fights, hidden with the compass while the held map is up | The compass already stands at the top's middle in both, and a ship's way is read with its heading |
| What it reads | On a voyage its way at the world's own time (a Sloop under full canvas 23 knots, its class's way and the canvas it keeps), never the voyage's pace, which hurries the world's time; at rest 0; in a fight, measured off where the fight lays the ship each frame, eased over a third of a second | The pace is how fast the world's time runs, not how fast the ship sails; the fight sails in the world's own time |

## The fires

| Call | Chosen | Why |
|---|---|---|
| Smoke at a wall | On foot, a fire's smoke and embers lean downwind only as far as the column runs before it meets a solid of the place, half the fire's height short of it, then rise straight up its face | Smoke stopped by a wall rises up it; the wind it leans with is the weather's, which the ships' sails take too, so the smoke and the sea agree already |
| A wall light's flame | The sconce's and the wall brazier's glowing flame shapes are not drawn; the game's own fire, already burning where they stood, is the flame seen; the Beacon's keeper's statue's raised lamp burns the game's fire too, 0.58 m tall, in place of its glowing ball | The game's fire is drawn in its pixel look, flickering in frames as a sprite does: the flame drawn as 2D that the player asked for, without a new render |
| Candles, braziers in pairs, a glow beside glass | Keep their glowing shapes: the chapels' and the chandler's candles, the war tables' and gates' braziers, the outposts' fire pits and braziers, the stalls' candles beside their lanterns | A module's glows are gathered into lights 3 m across, so one drawn fire would burn for a whole row of candles or two braziers, between them; and an outpost's brazier's flame and coals are one glow, whose fire would stand in its bowl unseen. Each wants its flames marked apart in its module, which a module's next bake can do |
