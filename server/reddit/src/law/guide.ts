// What a newcomer reads: the pinned welcome post, opening on the game's own picture, and the wiki's full guide; and
// the checklist of what only a moderator can set in Reddit itself, ticked from what the app can read.

import { BOARDS, wikiUrl } from './boards.ts';
import { ABOUT, DESCRIPTION, DISCORD, LADDER, PLAY, RULES, SITE, WORLD } from './words.ts';

/** A piece of a line: words, or words that link. */
export type Span = string | { readonly text: string; readonly url: string };

/** One block of a post: a heading, a paragraph, or a list whose items are lines. */
export type Block =
  | { readonly heading: string }
  | { readonly paragraph: readonly Span[] }
  | { readonly list: readonly (readonly Span[])[] };

/** The website's share picture, Overlook by night under the logo, at the top of the welcome post. */
export const GUIDE_PICTURE = { url: 'https://noshores.online/art/share.png', caption: 'Overlook by night' } as const;
/** The wiki page the checklist is written to. */
export const CHECKLIST_PAGE = 'noshores/setup';
const ICON = 'https://noshores.online/art/server-icon.png';
const BANNER = 'https://noshores.online/art/reddit-banner.png';

const link = (text: string, url: string): Span => ({ text, url });

/** The flairs members pick, each with what it is for. */
const FLAIR_USES: readonly (readonly [string, string])[] = [
  ['Discussion', 'talk about the game'],
  ['Question', 'ask for help'],
  ['Bug Report', 'something broke'],
  ['Suggestion', 'one idea for the game'],
  ['Screenshot or Clip', 'show your voyages'],
  ['Looking for Crew', 'find people to sail with'],
];

const links: readonly Span[] = [
  link('Play now', PLAY),
  ' | ',
  link('Website', SITE),
  ' | ',
  link('The World', WORLD),
  ' | ',
  link('Discord', DISCORD),
];

const boardLines = (subreddit: string): Span[][] => [
  [link(BOARDS.knownIssues.title, wikiUrl(subreddit, BOARDS.knownIssues.page)), ': bugs confirmed and being fixed'],
  [link(BOARDS.planned.title, wikiUrl(subreddit, BOARDS.planned.page)), ": members' ideas on their way"],
  [link(BOARDS.patchNotes.title, wikiUrl(subreddit, BOARDS.patchNotes.page)), ': every update, newest first'],
  [
    link(BOARDS.developerReplies.title, wikiUrl(subreddit, BOARDS.developerReplies.page)),
    ": the developers' latest replies",
  ],
];

export interface GuidePost {
  readonly title: string;
  readonly blocks: readonly Block[];
}

/** The pinned post a newcomer reads first; the full guide is the wiki's index. */
export function guidePost(subreddit: string): GuidePost {
  return {
    title: `Welcome to r/${subreddit}: start here`,
    blocks: [
      { paragraph: [ABOUT] },
      { paragraph: links },
      { heading: 'Find your way' },
      { paragraph: ['Every post carries a flair. Pick the one that fits:'] },
      { list: FLAIR_USES.map(([flair, use]) => [`${flair}: ${use}`]) },
      { paragraph: ['News is flaired Announcement and Patch Notes, and the newest of each is pinned at the top.'] },
      { heading: 'Stay in the loop' },
      { list: boardLines(subreddit) },
      { heading: 'Read more' },
      {
        paragraph: [
          'The ',
          link('guide', wikiUrl(subreddit, 'index')),
          ' answers the common questions, and the rules are in the sidebar.',
        ],
      },
    ],
  };
}

const markdownSpan = (span: Span) => (typeof span === 'string' ? span : `[${span.text}](${span.url})`);

/** Blocks as Markdown: the welcome post's words when Reddit cannot take its picture, and what a build compares. */
export function markdownOf(blocks: readonly Block[]): string {
  return blocks
    .map((block) => {
      if ('heading' in block) return `## ${block.heading}`;
      if ('paragraph' in block) return block.paragraph.map(markdownSpan).join('');
      return block.list.map((item) => `- ${item.map(markdownSpan).join('')}`).join('\n');
    })
    .join('\n\n');
}

const flairTable = ['| Flair | For |', '|---|---|', ...FLAIR_USES.map(([flair, use]) => `| ${flair} | ${use} |`)];

/** The wiki's index: everything a newcomer needs in one place. */
export function guidePage(subreddit: string): string {
  return [
    `# Welcome to r/${subreddit}`,
    `${ABOUT}\n\nRuns in your browser with WebGPU. Keyboard and mouse or gamepad.`,
    markdownOf([{ paragraph: links }]),
    '## Find your way',
    `Every post carries a flair. Pick the one that fits:\n\n${flairTable.join('\n')}`,
    'News is flaired Announcement and Patch Notes, and the newest of each is pinned at the top.',
    '## Stay in the loop',
    markdownOf([{ list: boardLines(subreddit) }]),
    '## Report a bug',
    `Check the [known issues](${wikiUrl(subreddit, BOARDS.knownIssues.page)}) first. Then post it with the Bug ` +
      'Report flair, one bug a post: what you did, what you expected, what happened instead, your browser and ' +
      'graphics card, and a screenshot or a clip if you can. Moderators mark a bug Known Issue once it is ' +
      'confirmed, and Fixed once the fix is out.',
    '## Suggest an idea',
    'Post it with the Suggestion flair, one idea a post, and upvote the ideas you want. Moderators mark an idea ' +
      'Planned, Added once it is in the game, or Declined.',
    '## Spoilers',
    'Mark a post about the story with the spoiler tag. In a comment, hide story details between `>!` and `!<`.',
    '## The developers',
    'The developers wear the Founder or Developer flair. When one replies in a thread, a pinned comment at its top ' +
      `links the reply, and their latest replies are gathered [here](${wikiUrl(subreddit, BOARDS.developerReplies.page)}).`,
    '## Common questions',
    '**The game says WebGPU is not available.** No Shores runs on a computer with a recent browser. Update your ' +
      'browser, make sure its hardware acceleration is on, and try again.',
    `**Where do I play?** In your browser at ${PLAY}. The website also offers a desktop app.`,
    `**How do I keep my captain?** You start as a guest straight away. Open the game at ${PLAY}, then in Settings ` +
      'open Account to add a username or link your Discord, and play the same captain on any device.',
    '## The rules',
    RULES.map((rule, index) => `${index + 1}. **${rule.name}.** ${rule.description}`).join('\n'),
    LADDER,
  ].join('\n\n');
}

/** A step of the setup only a moderator can take in Reddit itself, and whether it is taken. */
export interface Step {
  readonly done: boolean;
  readonly text: string;
}

/** What the app can read of the subreddit, to tell which steps are taken. */
export interface Facts {
  readonly wiki: boolean;
  readonly postFlairs: boolean;
  readonly membersPickFlair: boolean;
  readonly media: boolean;
  readonly spoilers: boolean;
  readonly description: boolean;
  readonly icon: boolean;
  readonly banner: boolean;
}

export function steps(facts: Facts): readonly Step[] {
  return [
    { done: facts.wiki, text: 'Turn on the wiki, so members can read the guide and the boards.' },
    { done: facts.postFlairs && facts.membersPickFlair, text: 'Turn post flair on and let members pick their own.' },
    { done: facts.media, text: 'Let members post pictures and videos, for the Screenshot or Clip flair.' },
    { done: facts.spoilers, text: 'Turn on spoiler tags, so members can hide the story.' },
    { done: facts.description, text: `Give the community its description, word for word: "${DESCRIPTION}"` },
    { done: facts.icon, text: `Give the community its icon, drawn for a round crop: ${ICON}` },
    { done: facts.banner, text: `Give the community its banner, 1920 by 576, the harbour at its middle: ${BANNER}` },
  ];
}

/** Settings the app cannot read, so the checklist names them every time. */
export const UNSEEN_STEPS: readonly string[] = [
  'Require post flair, under Posts and comments.',
  'Turn on Crowd Control, the ban evasion filter and the harassment filter, under Safety.',
  'Set the community topic to Gaming, so players looking for games find it.',
];

/** Switches for when the subreddit is busier, each one setting away. */
export const LATER_STEPS: readonly string[] = [
  "The weekly Crew Call thread, posted each Monday and pinned fourth: turn it on in the No Shores app's settings.",
];

export function checklistPage(subreddit: string, taken: readonly Step[]): string {
  const open = taken.filter((step) => !step.done);
  return [
    `# Setting up r/${subreddit}`,
    'What only a moderator can do in Reddit itself, in Mod Tools. The No Shores app rewrites this page each time ' +
      'its setup runs, ticking off what it can see is done.',
    '## To do',
    open.length ? open.map((step) => `- ${step.text}`).join('\n') : 'Nothing: the setup is finished.',
    '## Worth checking',
    'The app cannot see these, so they are always listed.',
    UNSEEN_STEPS.map((text) => `- ${text}`).join('\n'),
    '## When the subreddit is busier',
    LATER_STEPS.map((text) => `- ${text}`).join('\n'),
  ].join('\n\n');
}

/**
 * The Modmail message a finished setup sends, so the moderators see the result however long it took: what Reddit
 * refused, in Reddit's words, what is there now, and every step only they can take, with the checklist's address once
 * the wiki holds it.
 */
export function setupReport(
  subreddit: string,
  lines: readonly string[],
  taken: readonly Step[],
  wiki: boolean,
  refused: readonly string[] = [],
): string {
  const open = taken.filter((step) => !step.done);
  return [
    refused.length
      ? `**Reddit refused ${refused.length === 1 ? 'one part' : `${refused.length} parts`}, so ${refused.length === 1 ? 'it is' : 'they are'} not ` +
        'made. Run the setup again to try again; the rest is made either way.**'
      : '',
    refused.map((line) => `- ${line}`).join('\n'),
    `The No Shores setup of r/${subreddit} is done. What it holds now:`,
    lines.map((line) => `- ${line}`).join('\n'),
    open.length ? '**What only a moderator can do, in Mod Tools:**' : '**Nothing is left for you to do in Mod Tools.**',
    open.map((step) => `- ${step.text}`).join('\n'),
    '**Worth checking too:**',
    UNSEEN_STEPS.map((text) => `- ${text}`).join('\n'),
    wiki
      ? `The checklist is kept at ${wikiUrl(subreddit, CHECKLIST_PAGE)}, ticked each time the setup runs.`
      : 'Turn on the wiki, then run the setup again: the guide, the boards, AutoModerator and the checklist wait for it.',
  ]
    .filter(Boolean)
    .join('\n\n');
}
