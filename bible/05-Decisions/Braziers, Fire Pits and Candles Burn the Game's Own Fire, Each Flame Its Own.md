---
type: decision
date: 2026-12-01
status: in force
---
# Braziers, Fire Pits and Candles Burn the Game's Own Fire, Each Flame Its Own

Said of the 3D light fixtures:

> "Can you please do a comprehensive pass on the 3d light fixtures. Like the braziers. Theres so many objects that are
> just a solid object when they shouldnt be"

> Asked where they had seen light fixtures drawn as solid glowing lumps: "Everywhere".

> Asked which kinds of fixture look wrong: "Braziers and fire pits" and "Candles".

> Asked what a brazier's or candle's fire should look like, among the game's own pixel fire (the flickering fire that
> already burns on wall sconces, one at each flame, sized to it), a modelled 3D flame, or another game's version:
> "Own fire, no wind smoke inside interiors".

> Asked, once it was built, what a fire's smoke should do indoors (dungeons, homes, the cabin, under a roof), between
> no smoke at all and smoke rising straight, never leaning with the wind: "No smoke at all", the option that read: "As
> built now: a fire indoors shows its flames and embers, no smoke."

> Told after the pass merged that "The braizers in the town are STILL a 3d object", and asked whether they meant "the
> four big ones in the plaza, two either side of the obelisk": "Yes, the plaza's four". Asked what should show under the
> fire in those braziers' bowls instead of the solid glowing lump of coals: "Only the fire", the option that read: "The
> glowing lump goes; the game's fire burns down into the bowl, filling it."

## What it settles

- Every brazier, fire pit and candle, wherever it stands, burns the game's own fire at each of its flames, in place of
  a solid glowing shape.
- Inside an interior (a dungeon, a home, the cabin, under a roof), a fire draws no smoke at all.
- A brazier's coals are not drawn: the fire fills its bowl.

Builds on [[A Player's Feedback as Claude Acts On It]] ("Candles, braziers in pairs, a glow beside glass"), which kept
these glowing shapes, and on [[Lights as Claude Builds Them]].

## Claude's calls

| Call | What it does | Why |
| --- | --- | --- |
| A flame is found in the mesh | Each piece of a module's or placed piece's glow (triangles joined by a corner) taller than wide by a quarter, round rather than flat, and rising to a point is a flame; pieces whose boxes meet (a brazier's three tongues), or whose feet stand nearer than half the taller's height (the sanctum's ritual circle's three thin tongues), are one; one finder serves the city's modules, the placed pieces and the dungeons' pieces | Every glowing module was checked: candles, braziers, fire pits, sconces, a wall brazier, a statue's lamp and the Lamplighters' great lamp pass; lantern glass (a box), coals, a crucible's bed, a banner's painted flame and the Stormcallers' glowing core do not |
| A flame's fire is as tall as its glowing shape, 0.2 m at the least | A brazier's 0.78 m, the Lamplighters' great lamp's 1.6 m; a candle's (some 0.07 m to 0.17 m as modelled) is drawn 0.2 m (`FIRE_LEAST_M`, the fire drawer's, so every fire anywhere) | The fire's pixels are fixed in metres: under some ten of them (0.2 m) it shows only its red rim, a speck, and reads less than the glowing drop it replaces |
| Its light stays grouped | A module's lamps stay one at each lit cell 3 m across, its lanterns' glass (no flame, as wide at its top as anywhere) lit apart from its flames and coals: the glass's a lantern's lamp, the rest a fire's seeded as the flame nearest it (34 of Overlook's 124 module lamps flickered as fire, 32 of its 131 now); each fire casts no light of its own | A chapel's rows of candles must not each add a light |
| A Breach's glowing candle sticks stay | The Choir's candles are glowing columns with flat tops, not flames over wax, and keep their glow | They have no flame to burn at |
| The forged hearths have no fire | The catalogue's Hearth and Great Hearth are forged models with no glowing part, so nothing burns in them | No flame is drawn in them to replace |
| A piece burns no fire while it rises | A prop still rising (an event's) or put out burns none | A fire would hang in the air over a piece not yet stood |
| A piece held to be placed burns no fire | The placing ghost shows its candles' wax and no flame, washed in its tint | A ghost is not yet lit; twelve full fires put out and lit again at each grid step read as the piece placed |
| Which of a dungeon piece's glow is a flame | The modules' own finder, on its glow: a run taller than wide that rises to a point; tongues whose boxes meet, or whose feet stand close, are one fire; glass (as wide at its top), coals and an open mouth's far plane keep their glow | The pieces are published meshes; their shape says which glow is a flame without building them again |
| A dungeon piece's fire's size and seed | As tall as its tallest tongue, its base at its foot's middle; seeded by where it stands | "Sized to it"; no light of the layout's stands for it |
| A dungeon piece's fire's light | None past its own glow: the dungeon's lights stay its layout's | A room's many candles would each crowd out a light |
| Where a fire is inside | A solid straight over it within 60 m (a ceiling, a roof, a cave's roof); under ground, a Breach's run, a home and the cabin have no wind at all, their pieces' fires burned by their own scene apart from the land's | The place's solids on foot already hold its smoke short of walls |
| Which fires the roof test counts indoors | A solid within 60 m straight over a fire's middle, or the fire standing inside one solid (a building stored as one box), keeps it indoors; an eave, an awning or a bridge over a fire does too, as "under a roof". Checked on Overlook's own solids: 62 of its 84 fires stand under one (its hall's 13 m roof, a candle stall's awning 2 m up, the Beacon's eight under its crown 24 m up); none stands inside a box. An island's solids were not checked | The owner's words name "under a roof" among the interiors; a ray from inside a solid never meets it, so the test looks down from the roof's reach |
| What a fire inside draws | Its embers and its tongues rise straight, as in a calm | The owner's "No smoke at all" settles the smoke |
| Every bed of coals as the plaza's braziers | A hoop's, a camp fire's and a watchtower's coals in a city's or a layout's plan are not drawn either, the fire filling them; an island's camp embers, drawn by its own meshes, keep theirs | "Everywhere": the owner named the plaza's four; the islands' embers are another drawer's, left for the owner to see |
