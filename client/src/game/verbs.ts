// The fighters' verbs and buffs as words name them (Crit, Expose, Charge, Haste, Linked, Veiled): bold wherever a
// perk's, an Art's or a node's words say one, with a tip saying what it does while the pointer is on it, as Destiny's
// keywords show theirs. The tips are content/arts/verbs.json's, whose numbers a Rust test holds to the room's
// (`crates/combat/tests/verb_tips.rs`).
import verbs from '../../../content/arts/verbs.json' with { type: 'json' };
import type { Span } from '../ui/node.ts';

// A whole word in one of the forms, capitalised as the game writes a status; "the Veiled" and "Veiled's" name the
// house, not the veil, as "the Exposed foe" does not.
const WORD = new RegExp(
  `\\b(?!(?<=[Tt]he )Veil)(${verbs.verbs.flatMap((verb) => verb.forms).join('|')})\\b(?!'s)`,
  'g',
);
const TIPS = new Map(verbs.verbs.flatMap((verb) => verb.forms.map((form) => [form, verb.tip] as const)));

/** `words` as spans, each verb in them bold and tipped. */
export function spansOf(words: string): readonly Span[] {
  const spans = verbSpans(words);
  return typeof spans === 'string' ? [{ words: spans }] : spans;
}

/** `words` with each verb in them bold and tipped; the words as they are with none. */
export function verbSpans(words: string): string | readonly Span[] {
  const spans: Span[] = [];
  let from = 0;
  for (const found of words.matchAll(WORD)) {
    const start = found.index;
    if (start > from) spans.push({ words: words.slice(from, start) });
    spans.push({ words: found[0], style: 'bold', tip: TIPS.get(found[0]) ?? '' });
    from = start + found[0].length;
  }
  if (spans.length === 0) return words;
  if (from < words.length) spans.push({ words: words.slice(from) });
  return spans;
}
