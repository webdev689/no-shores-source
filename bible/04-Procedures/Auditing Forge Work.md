---
type: procedure
---
# Auditing Forge Work

Before a forge item's full render, it is drawn, checked and shown to the owner on one private page
([[Forge Work Is Audited on a Page of Pictures Before Its Render]]). Every render here is a scratch one: it writes
outside `tools/forge` and outside git, at low samples (16 for figures, 32 for first person).

1. **Draw it where the player sees it**, beside the set or metal it replaces, from all five views:
   - worn, in rest and a run;
   - held, in its own moves: rest, a run, each kind of stroke, its pair's strokes, death;
   - armour on both adult bodies in the hardest moves: overhead strokes, the staff's, climbing, the roll, riding;
   - in first person, every record, beside the replaced metal's rest and one stroke.
2. **Look at each piece from six sides** (front, back, left, right, above, below), large and flat-lit, and count its
   open edges: a gap between two closed parts shows only from the side it opens on.
3. **Measure against the forge's own**: each piece's size beside the replaced metal's, built by the figure's own
   builders; armour's show-through with the forge's clip counter (`clips.py`) beside the replaced set's in the same
   moves.
4. **Fix what is plainly wrong** against the item's own decision and the forge's sizes, and draw it again.
5. **Publish the page**: what was checked, what was fixed (before and after), what needs the owner's call (a picture
   and one question each), what was measured and found in line, smaller things with no change proposed, and what was
   not covered. Pictures go beside the page as WebP files.
6. **Ask the owner** each question on the page, record the answers in the item's decision, and only then ask for the
   full render.

Links: [[Sprite Forge]], [[Toolkit]].
