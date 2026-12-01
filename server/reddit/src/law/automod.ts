// The subreddit's AutoModerator rules, written to its config page. Reddit runs them on every post and comment, so the
// filters the Discord bot's auto-mod keeps by hand cost the app nothing here. Moderators are left alone.

import { DISCORD } from './words.ts';

/** Sites a link post may point to: the game's own, YouTube, Twitch, and Reddit's own pictures and videos. */
export const ALLOWED_SITES = ['noshores.online', 'youtube.com', 'youtu.be', 'twitch.tv', 'reddit.com', 'redd.it'];

/** The invite code of the game's own Discord, the one invite never removed. */
const OWN_INVITE = DISCORD.slice(DISCORD.lastIndexOf('/') + 1);

/** An invite to any other Discord server. AutoModerator's regular expressions are Python's, read the same here. */
export const INVITE_PATTERN = `discord(app)?\\.(gg|com/invite)/(?!${OWN_INVITE})`;

/**
 * A title with no small letters and at least ten capitals, matched against the whole title. Each capital is reached
 * past signs and spaces only, so the match never backtracks far, and it needs no lookahead.
 */
export const CAPS_PATTERN = '([^a-zA-Z]*[A-Z]){10}[^a-z]*';

/** One rule: its checks and what it does, each value a string, a list, a block of text or checks of its own. */
type Rule = readonly (readonly [string, Value])[];
type Value = string | readonly string[] | Block | Nested;

/** Text written as YAML's literal block, for messages of more than a line. */
interface Block {
  readonly block: string;
}

/** Checks on the author, written under their key. */
interface Nested {
  readonly nested: readonly (readonly [string, string])[];
}

const block = (text: string): Block => ({ block: text });

/** A string as YAML reads it back unchanged: single-quoted, its own quotes doubled. */
export function quoted(text: string): string {
  return `'${text.replaceAll("'", "''")}'`;
}

function line(key: string, value: Value): string {
  if (typeof value === 'string') return `${key}: ${quoted(value)}`;
  if ('block' in value) return `${key}: |\n${value.block.replace(/^/gm, '    ')}`;
  if ('nested' in value)
    return [`${key}:`, ...value.nested.map(([inner, text]) => `    ${line(inner, text)}`)].join('\n');
  return `${key}: [${value.map(quoted).join(', ')}]`;
}

const RULES: readonly (readonly [string, Rule])[] = [
  [
    'Links outside the allowed sites are removed (rule 3).',
    [
      ['type', 'link submission'],
      ['~domain', ALLOWED_SITES],
      ['action', 'remove'],
      ['action_reason', 'No Shores: link outside the allowed sites'],
      [
        'comment',
        block(
          'Links to other sites are removed here (rule 3, No spam or advertising). Share videos and streams from ' +
            'YouTube or Twitch, or upload pictures and clips straight to Reddit.',
        ),
      ],
    ],
  ],
  [
    "Invites to other communities' Discord servers are removed (rule 3).",
    [
      ['type', 'any'],
      ['body+title (regex, includes)', INVITE_PATTERN],
      ['action', 'remove'],
      ['action_reason', 'No Shores: invite to another Discord'],
      ['comment', block('Invites to other communities are removed here (rule 3, No spam or advertising).')],
    ],
  ],
  [
    'Titles written in capitals are removed.',
    [
      ['type', 'submission'],
      ['title (case-sensitive, regex, full-exact)', CAPS_PATTERN],
      ['action', 'remove'],
      ['action_reason', 'No Shores: title in capitals'],
      ['comment', block('Titles written in capitals are removed. Post again in normal case.')],
    ],
  ],
  [
    'Accounts under a day old are reported, never removed.',
    [
      ['type', 'any'],
      ['author', { nested: [['account_age', '< 1 days']] }],
      ['action', 'report'],
      ['action_reason', 'No Shores: account under a day old'],
    ],
  ],
  [
    'Anything reported three times waits for a moderator.',
    [
      ['reports', '3'],
      ['action', 'filter'],
      ['action_reason', 'No Shores: reported three times'],
    ],
  ],
  [
    'A bug report is told what helps fix it.',
    [
      ['type', 'submission'],
      ['flair_text', 'Bug Report'],
      [
        'comment',
        block(
          'Thanks for the report. If the post does not say them yet, add what you did, what you expected, what ' +
            'happened instead, and your browser and graphics card. A screenshot or a clip helps too.',
        ),
      ],
      ['comment_stickied', 'true'],
    ],
  ],
  [
    'An idea is told how ideas are weighed.',
    [
      ['type', 'submission'],
      ['flair_text', 'Suggestion'],
      [
        'comment',
        block(
          'Thanks for the idea. Members upvote the ideas they want, and the moderators mark each Planned, Added once ' +
            'it is in the game, or Declined. One idea a post keeps the votes clear.',
        ),
      ],
      ['comment_stickied', 'true'],
    ],
  ],
  [
    'A crew call is told what helps others answer it.',
    [
      ['type', 'submission'],
      ['flair_text', 'Looking for Crew'],
      [
        'comment',
        block(
          'Good luck finding a crew. If the post does not say them yet, add your region or time zone, when you ' +
            'usually play, and what you would like to do together.',
        ),
      ],
      ['comment_stickied', 'true'],
    ],
  ],
];

/** Values AutoModerator reads as numbers or yes and no, written bare. */
const BARE = new Set(['reports', 'comment_stickied']);

/** One rule as a document of the config page, under a comment saying what it keeps. */
export interface AutomodRule {
  readonly what: string;
  readonly text: string;
}

export function automodRules(): AutomodRule[] {
  return RULES.map(([what, rule]) => ({
    what,
    text: [
      `# ${what}`,
      ...rule.map(([key, value]) =>
        BARE.has(key) && typeof value === 'string' ? `${key}: ${value}` : line(key, value),
      ),
    ].join('\n'),
  }));
}

/** The config page: every rule, or those given, one document each. */
export function automodConfig(rules: readonly AutomodRule[] = automodRules()): string {
  const header =
    '# Written by the No Shores app. Each time its setup runs, it rewrites this page while the app wrote it last;\n' +
    '# once a moderator edits it, the app leaves it alone.';
  return `${header}\n\n${rules.map((rule) => rule.text).join('\n\n---\n\n')}\n`;
}
