---
type: decision
date: 2026-11-30
status: in force
---
# A Rider Keeps the Weapon Away, Gets Down to Use, and the Horse Comes to a Whistle

> "You should not be able to have your weapon upholstered when riding a horse, and you should be able to interact
> with objects while on a horse (dismounts you)
>
> Horses should stay in the world when dismounted and be able to be recounted by interacting with it.
>
> Please take care of everything and come back when this is 100%"

The owner's answers to the questions that followed:

> Asked whether reviving a fallen ally from the saddle gets the rider down as a use does: "Yes, the same
> (Recommended)" (holding E by a fallen ally while riding gets you down and starts the revive)
>
> Asked what the mount key does once the horse stands where its rider got down and they are away from it: "Change the
> mount action to a whistle. Calling your mount has a brief 2s action, the horse gallops to you and you auto mount"
>
> Asked what the figure does while it whistles: "Hand to mouth" (a new whistling pose drawn by the figure forge for
> every body and outfit, rendered and published before it shows)
>
> Asked whether the player can move while whistling: "Stand still (Recommended)" (like a drink: moving, dodging or
> being knocked down stops the whistle)
>
> Asked what the whistle sounds like: "Made by the game (Recommended)" (a two-note rising whistle made on the game's
> own synthesiser, heard by nearby players too)
>
> Asked where the horse gallops in from when it is not standing nearby: "Out of sight, near (Recommended)" (as Red
> Dead does: from some 40 m off, out of your view, so it arrives in a few seconds; a horse standing within 40 m runs
> from where it stands)

"Upholstered" is read as unholstered, the weapon out; "recounted" as mounted again.

## What it settles

- **A rider's weapon is never out**: riding puts it away, and nothing draws it from the saddle ([[Player]]).
- **E from the saddle gets the rider down and uses what is there**, whatever E offers on foot, a revive among them.
- **The horse stays in the world** where its rider got down, and using it (E) rides it again.
- **The mount key on foot is a whistle**: a 2 s action, the hand at the mouth, standing still; moving, dodging
  or being knocked down stops it. Then the horse gallops to the player, who is mounted as it reaches them.
- **Where it comes from**: where it stands, when that is within 40 m; else from about 40 m off, out of the player's
  view.
- **The whistle's sound** is two rising notes made on the game's own synthesiser, heard by players nearby too.
- **The pose** is the forge's, drawn for every body and outfit.

Replaces in part [[Material Nodes Stand Where They Are Dressed, Worked by Holding E]] (a node not offered on
horseback) and [[Chests and Searchable Containers as Claude Builds Them]] ("Not on horseback"), and changes in part
[[The Player's Sword and Shield Are Holstered]] (never drawn in the saddle). How it is built: [[Player]], [[Game]],
[[Server]], [[Sprite Forge]].

## Claude's calls

| Call | Chosen | Why |
|---|---|---|
| Where the horse stands as its rider gets down | 0.9 m to their right on the ground there, facing as they faced; where they stood if that is blocked | Beside them, not under them |
| Who sees it and rides it | Everyone in the room sees it; its rider alone rides it, from within 4 m (E offers it within 2.5 m) | It is their gear |
| Leaving the place | It goes with its rider; a player who comes riding rides on | A room keeps no one who left |
| "Out of view" | Behind the bearing the player last looked along, then 30, 60 and 90 degrees to either side, never ahead; 40 m off, else 30, 20 or 12 m, on a way clear of blocks, walls, water and the section's edge | The room knows the look, not the camera |
| No clear way in | It stands at their side at once, called | The whistle always brings it |
| The gallop | Straight at the gallop's 12 m/s toward the player as they move, stopping 1.4 m off | The rider's own gallop |
| A blocked or long run | It stands where it got to after a blocked stride or 10 s; E there, or another whistle, brings it | No horse runs into a wall for ever |
| Mounted on arrival | At once while the player is on their feet, doing nothing of the fight's and not holding E, once in its 3 s wait at their side, then it stands; off their level (a bridge, another floor) it is called along their own level or stands at their side | "You auto mount", never mid-blow nor mid-use |
| What stops the whistle | Moving, leaving the ground, any action of the fight's, a cast or a fall | The owner's moving, dodging or being knocked down, and the room's one rule for all |
| The weapon as the whistle begins | Put away | The hand goes to the mouth |
| A whistle while the horse is coming, or on a ship's deck | Nothing, not even its sound | The horse is already on its way, or none is ridden there |
| Where the forge's pose is not drawn | The figure stands as it is (a dress it does not draw whole); in first person the weapon is put away and no hand is drawn | The pose is the third person's |
| The sound | 1250 to 1650 Hz over 0.3 s, then 1500 to 2400 Hz over 0.55 s with a 6 Hz warble; as loud as it is within 10 m of the eye, none past 90 m | Two rising notes, heard nearby |
| A ride the room did not take | The page gets down after 2 s | The room is the authority; 2 s outlasts a slow link's round trip |
| The words | E: "Ride your horse"; the Tack's gift: "Press {key} to whistle for it."; the controls: "Whistle; get down" | What the key now does |
| A horse taken off | Gone from the world | Nothing is worn to ride |

