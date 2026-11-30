// The posts and comments the app writes, each in the same shape every time: patch notes as a line, then New, Changed,
// Fixed and Known issues; an announcement as a headline and a few sentences; the weekly Crew Call; the card pinned at
// a thread's top with its state and the developers' replies; and the comments that tell a member why.

import type { State } from './words.ts';
import { flairText, LADDER, PLAY, RULES, SITE, STATES } from './words.ts';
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

/** A developer's reply a thread's card links to. */
export interface Reply {
  readonly author: string;
  readonly url: string;
}

/** The card pinned at the top of a thread: the state moderators marked, and the replies the developers left. */
export interface Card {
  readonly state?: State;
  readonly note?: string;
  readonly replies: readonly Reply[];
  /** The card's comment, once posted. */
  readonly commentId?: string;
}

export function cardText(card: Card): string {
  const said = (card.note ?? '').trim();
  const marked = card.state ? [`**Marked ${flairText(card.state)}** by the moderators.`, said] : [];
  const replies = card.replies.length
    ? [
        '**Developer replies in this thread**',
        card.replies.map((reply) => `- u/${reply.author}: [read the reply](${reply.url})`).join('\n'),
      ]
    : [];
  return [...marked, ...replies].filter(Boolean).join('\n\n');
}

/** A card as the store keeps it, read back; a malformed one starts empty. */
export function readCard(saved: string | undefined): Card {
  try {
    const parsed = JSON.parse(saved ?? '') as Partial<Card>;
    const replies = Array.isArray(parsed.replies)
      ? parsed.replies.filter((each) => typeof each?.author === 'string' && typeof each.url === 'string')
      : [];
    return {
      ...(typeof parsed.state === 'string' && STATES.includes(parsed.state) ? { state: parsed.state } : {}),
      ...(typeof parsed.note === 'string' ? { note: parsed.note } : {}),
      ...(typeof parsed.commentId === 'string' ? { commentId: parsed.commentId } : {}),
      replies,
    };
  } catch {
    return { replies: [] };
  }
}

/** The weekly thread where members find people to sail with, named for the Monday it went up (UTC). */
export function crewCall(now: number): Written {
  const week = new Date(now).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  return {
    title: `Crew Call: find people to sail with, week of ${week}`,
    text: [
      'Looking for a crew this week? Leave a comment with:',
      '- your region or time zone\n- when you usually play\n- what you would like to do together',
      'Then reply to the captains you would like to sail with. A new Crew Call goes up each Monday.',
      footer,
    ].join('\n\n'),
  };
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
