---
type: decision
date: 2026-12-05
status: in force
---
# Verbs and Buffs Are Bold, Each With a Tip Over the Word, as in Destiny

The owner wrote:

> "Verbs like Crit, Expose, etc need to be bolded and have a hover tip when hovering over the text. Like in destiny"

Told that a perk's or an Art's words show only on the card beside an item, which went once the pointer left the item,
and asked where a verb's tip should open, the owner chose "Over the word itself": pointing at the bold word opens its
tip, the item's card staying open while the pointer moves onto it, and on a phone a tap on the word. Asked which words,
the owner chose "Also the buffs": Crit, Expose and Charge, and Haste, Linked and Veiled. Told that the card kept
open covered the items beside it, so they could not be hovered or clicked until the pointer left it, and asked how the
card should behave, the owner answered "Not on the hover card".

## What it settles

- **Crit, Expose, Charge, Haste, Linked and Veiled are bold** in the words that name them.
- **Each has a tip over the word**: pointing at it opens a small card saying what it does; on a phone, a tap.
- **No tip on the hover card**: it closes as before, as the pointer leaves the item; its words show bold.

Links: [[Interface]], [[Gear]], [[Arts]], [[Combat]], [[Arts and Loadouts as Claude Shapes Them]].

## Claude's calls

| Call | Chosen | Why |
|---|---|---|
| Where | A perk's words, short and whole; an Art's and a core's words; a node's words | Where the verbs are named; dialogue, quests and lore are left |
| Which forms | As the game writes a status, capitalised: Crit, Expose(s, d, ing), Charge(s, d), Haste(d), Links, Linked, Veils, Veiled | A lower-case crit is a critical hit, "charges" a drink's; "the Veiled" and "Veiled's" name the house |
| The tips' words | `content/arts/verbs.json`, from the room's numbers; `crates/combat/tests/verb_tips.rs` holds them to `status.rs` | A number changed in the rules fails the test until the tip says it |
| The tip | A small panel under the word, kept on the screen; a screen reader hears it as it opens | As a keyword's tip; the pointer passes through it, so the word stays pointed at |
| The pad | Its cursor points at a word as the mouse does; the cross, moving focus, opens no tip | The cross moves among presses, and a word is none |
