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

## What it settles

- Every brazier, fire pit and candle, wherever it stands, burns the game's own fire at each of its flames, in place of
  a solid glowing shape.
- Inside an interior, a fire's smoke is not blown by the wind.

Builds on [[A Player's Feedback as Claude Acts On It]] ("Candles, braziers in pairs, a glow beside glass"), which kept
these glowing shapes, and on [[Lights as Claude Builds Them]].

## Claude's calls

| Call | What it does | Why |
| --- | --- | --- |
| A flame is found in the mesh | Each piece of a module's or placed piece's glow (triangles joined by a corner) taller than wide by a quarter, round rather than flat, and rising to a point is a flame; pieces whose boxes meet (a brazier's three tongues) are one | Every glowing module was checked: candles, braziers, fire pits, sconces, a wall brazier, a statue's lamp and the Lamplighters' great lamp pass; lantern glass (a box), coals, a crucible's bed, a banner's painted flame and the Stormcallers' glowing core do not |
| A flame's fire is as tall as its glowing shape | A candle's fire is some 0.07 m to 0.17 m, a brazier's 0.78 m, the Lamplighters' great lamp's 1.6 m | "sized to it" |
| Its light stays grouped | A module's lamps stay one at each lit cell 3 m across, a fire's lamp seeded as the flame nearest it; each fire casts no light of its own | A chapel's rows of candles must not each add a light |
| A Breach's glowing candle sticks stay | The Choir's candles are glowing columns with flat tops, not flames over wax, and keep their glow | They have no flame to burn at |
| The forged hearths have no fire | The catalogue's Hearth and Great Hearth are forged models with no glowing part, so nothing burns in them | No flame is drawn in them to replace |
| A piece burns no fire while it rises | A prop still rising (an event's) or put out burns none | A fire would hang in the air over a piece not yet stood |
