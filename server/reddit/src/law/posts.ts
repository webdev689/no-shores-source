// The posts and comments the app writes, each in the same shape every time: patch notes as a line, then New, Changed,
// Fixed and Known issues; an announcement as a headline and a few sentences; and the comments that tell a member why.

import type { State } from './words.ts';
import { flairText, LADDER, PLAY, RULES, SITE } from './words.ts';
import type { Step } from './strikes.ts';

/** Reddit's longest title. */
const TITLE_MAX = 300;

const footer = `**[Play now](${PLAY})** | [Website](${SITE})`;

/** A paragraph a moderator typed, one item a line, with any bullet they typed taken off. */
export function items(paragraph: string | undefined): string[] {
  return (paragraph ?? '')
    .split('\n')
    .map((each) => each.trim().replace(/^[-*•]\s*/, ''))
    .filter(Boolean);
}

export interface Written {
  readonly title: string;
  readonly text: string;
}

/** A title the form gave, or why it cannot be used. */
export function titleOf(given: string | undefined): string | { readonly error: string } {
  const title = (given ?? '').trim();
  if (!title) return { error: 'A title is needed.' };
  if (title.length > TITLE_MAX) return { error: `A title is ${TITLE_MAX} characters at most.` };
  return title;
}

export interface PatchNotesForm {
  readonly title: string;
  readonly summary?: string;
  readonly added?: string;
  readonly changed?: string;
  readonly fixed?: string;
  readonly known?: string;
}

/** One post an update: its line, then each part that has anything in it. */
export function patchNotes(form: PatchNotesForm, title: string): Written {
  const parts: [string, string | undefined][] = [
    ['New', form.added],
    ['Changed', form.changed],
    ['Fixed', form.fixed],
    ['Known issues', form.known],
  ];
  const sections = parts
    .map(([heading, typed]) => [heading, items(typed)] as const)
    .filter(([, list]) => list.length)
    .map(([heading, list]) => `## ${heading}\n\n${list.map((item) => `- ${item}`).join('\n')}`);
  const summary = (form.summary ?? '').trim();
  return { title, text: [summary, ...sections, footer].filter(Boolean).join('\n\n') };
}

/** An announcement: the headline is its title, then its few sentences. */
export function announcement(text: string | undefined, title: string): Written {
  return { title, text: [(text ?? '').trim(), footer].filter(Boolean).join('\n\n') };
}

/** The comment that marks a bug report's or a suggestion's state, with the moderator's note when there is one. */
export function stateComment(state: State, note: string | undefined): string {
  const said = (note ?? '').trim();
  return [`**Marked ${flairText(state)}** by the moderators.`, said].filter(Boolean).join('\n\n');
}

/** What a member is told on their removed post or comment: the rule, the moderator's note, and where they stand. */
export function removalComment(ruleIndex: number, note: string | undefined, step: Step, count: number): string {
  const rule = RULES[ruleIndex]!;
  const said = (note ?? '').trim();
  const standing =
    step.kind === 'ban'
      ? `This is strike ${count} in 30 days, which brings a ban of ${days(step.days)}.`
      : `This is strike ${count} in 30 days.`;
  return [
    `Removed for breaking rule ${ruleIndex + 1}, **${rule.name}**: ${rule.description}`,
    said,
    `${standing} ${LADDER}`,
    'To ask about this, message the moderators.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** The message Reddit sends with a ban the ladder brought. */
export function banMessage(ruleIndex: number, banDays: number): string {
  return (
    `You are banned for ${days(banDays)}: a strike for rule ${ruleIndex + 1}, ${RULES[ruleIndex]!.name}, was your ` +
    `${banDays === 1 ? 'third' : 'fifth'} in 30 days. ${LADDER}`
  );
}

const days = (count: number) => (count === 1 ? 'a day' : count === 7 ? 'a week' : `${count} days`);
