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

## What it settles

- Every brazier, fire pit and candle, wherever it stands, burns the game's own fire at each of its flames, in place of
  a solid glowing shape.
- Inside an interior (a dungeon, a home, the cabin, under a roof), a fire draws no smoke at all.

Builds on [[A Player's Feedback as Claude Acts On It]] ("Candles, braziers in pairs, a glow beside glass"), which kept
these glowing shapes, and on [[Lights as Claude Builds Them]].

## Claude's calls

| Call | What it does | Why |
| --- | --- | --- |
| A flame is found in the mesh | Each piece of a module's or placed piece's glow (triangles joined by a corner) taller than wide by a quarter, round rather than flat, and rising to a point is a flame; pieces whose boxes meet (a brazier's three tongues) are one | Every glowing module was checked: candles, braziers, fire pits, sconces, a wall brazier, a statue's lamp and the Lamplighters' great lamp pass; lantern glass (a box), coals, a crucible's bed, a banner's painted flame and the Stormcallers' glowing core do not |
| A flame's fire is as tall as its glowing shape, 0.2 m at the least | A brazier's 0.78 m, the Lamplighters' great lamp's 1.6 m; a candle's (some 0.07 m to 0.17 m as modelled) is drawn 0.2 m (`FIRE_LEAST_M`, the fire drawer's, so every fire anywhere) | The fire's pixels are fixed in metres: under some ten of them (0.2 m) it shows only its red rim, a speck, and reads less than the glowing drop it replaces |
| Its light stays grouped | A module's lamps stay one at each lit cell 3 m across, a fire's lamp seeded as the flame nearest it; each fire casts no light of its own | A chapel's rows of candles must not each add a light |
| A Breach's glowing candle sticks stay | The Choir's candles are glowing columns with flat tops, not flames over wax, and keep their glow | They have no flame to burn at |
| The forged hearths have no fire | The catalogue's Hearth and Great Hearth are forged models with no glowing part, so nothing burns in them | No flame is drawn in them to replace |
| A piece burns no fire while it rises | A prop still rising (an event's) or put out burns none | A fire would hang in the air over a piece not yet stood |
| Which of a dungeon piece's glow is a flame | A run of its glow taller than wide that rises to a point; tongues whose boxes meet are one fire; glass (as wide at its top), coals and an open mouth's far plane keep their glow | The pieces are published meshes; their shape says which glow is a flame without building them again |
| A dungeon piece's fire's size and seed | As tall as its tallest tongue, its base at its foot's middle; seeded by where it stands | "Sized to it"; no light of the layout's stands for it |
| A dungeon piece's fire's light | None past its own glow: the dungeon's lights stay its layout's | A room's many candles would each crowd out a light |
| Where a fire is inside | A solid straight over it within 60 m (a ceiling, a roof, a cave's roof); under ground, a Breach's run, a home and the cabin have no wind at all | The place's solids on foot already hold its smoke short of walls |
| What a fire inside draws | Its embers and its tongues rise straight, as in a calm | The owner's "No smoke at all" settles the smoke |
