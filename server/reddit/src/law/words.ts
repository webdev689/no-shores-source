// What the subreddit is started with: its rules, flairs, sidebar, guide and checklist. The colours are the website's,
// so a flair reads as the game's: lantern gold for news, sea blue for patch notes, brass for ideas.

export const SITE = 'https://noshores.online/';
export const PLAY = 'https://noshores.online/play/';
export const WORLD = 'https://noshores.online/world/';
export const DISCORD = 'https://discord.gg/RdDURveYus';
const ICON = 'https://noshores.online/art/server-icon.png';
const SHARE_PICTURE = 'https://noshores.online/art/share.png';

const GOLD = '#ffd36e';
const BRASS = '#d99a36';
const RUST = '#7a4a16';
const SEA = '#4f9fc4';
const MIST = '#b4c1d6';
const TIDE = '#3d5276';
const DEPTH = '#2b3a55';
const NIGHT = '#0e1a2e';

/** What No Shores is, in the website's words. */
export const ABOUT =
  'No Shores is a pirate action RPG in a shared world. Captain your own ship, fight on land and at sea, and play it ' +
  'in your browser.';

/** The community's description, for the owner to paste where Reddit keeps it (500 characters at most). */
export const DESCRIPTION = `${ABOUT} News, patch notes, bug reports and ideas.`;

export interface RuleSpec {
  readonly name: string;
  readonly description: string;
  /** What a report for this rule says, 100 characters at most. */
  readonly violation: string;
}

/** The code of conduct, numbered so a moderator can name the rule a member broke. */
export const RULES: readonly RuleSpec[] = [
  {
    name: 'Be decent',
    description: 'No harassment, hate speech, slurs or personal attacks. Argue with ideas, not people.',
    violation: 'Harassment or personal attacks',
  },
  {
    name: 'Keep it clean',
    description: 'No sexual, violent or shocking content, in posts, comments, names or pictures.',
    violation: 'Sexual, violent or shocking content',
  },
  {
    name: 'No spam or advertising',
    description:
      "No ads, other communities' invites or unasked-for messages. Share your own videos and streams with the " +
      'Screenshot or Clip flair.',
    violation: 'Spam or advertising',
  },
  {
    name: 'Play fair',
    description:
      'No cheating, exploits or selling accounts. Found an exploit? Message the moderators privately, never in public.',
    violation: 'Cheating, exploits or selling accounts',
  },
  {
    name: 'Respect privacy',
    description: "Never share anyone's personal information.",
    violation: 'Personal information',
  },
  {
    name: 'Flair every post',
    description: 'Bugs as Bug Report, ideas as Suggestion, help as Question. Moderators may change a flair.',
    violation: 'Wrong or missing flair',
  },
  {
    name: 'English in posts and comments',
    description: 'So everyone, moderators included, can follow along.',
    violation: 'Not in English',
  },
  {
    name: "Reddit's rules apply",
    description: 'Follow the Reddit Rules.',
    violation: "Breaks Reddit's rules",
  },
];

/** What happens when a rule is broken, as the strikes keep it. */
export const LADDER =
  'A post or comment that breaks a rule is removed, and its author is told which rule. A third strike in 30 days ' +
  'brings a ban of a day, a fifth a ban of a week. Serious breaches go straight to a ban.';

/** The removal reason a moderator picks for a rule, named by its number. */
export function reasonTitle(index: number): string {
  return `${index + 1}. ${RULES[index]!.name}`;
}

export function reasonMessage(index: number): string {
  const rule = RULES[index]!;
  return (
    `Removed for breaking rule ${index + 1}, ${rule.name}: ${rule.description}\n\n` +
    'The rules are in the sidebar. To ask about this, message the moderators.'
  );
}

export interface FlairSpec {
  readonly key: string;
  readonly text: string;
  readonly background: string;
  readonly textColor: 'light' | 'dark';
  /** Only moderators may give it. */
  readonly modOnly: boolean;
}

const flair = (key: string, text: string, background: string, textColor: 'light' | 'dark', modOnly = false) =>
  ({ key, text, background, textColor, modOnly }) as const;

/** Post flairs: what members pick from, the news only moderators post, and the states moderators mark. */
export const POST_FLAIRS: readonly FlairSpec[] = [
  flair('announcement', 'Announcement', GOLD, 'dark', true),
  flair('patchNotes', 'Patch Notes', SEA, 'dark', true),
  flair('discussion', 'Discussion', TIDE, 'light'),
  flair('question', 'Question', MIST, 'dark'),
  flair('bugReport', 'Bug Report', RUST, 'light'),
  flair('suggestion', 'Suggestion', BRASS, 'dark'),
  flair('screenshot', 'Screenshot or Clip', DEPTH, 'light'),
  flair('lookingForCrew', 'Looking for Crew', NIGHT, 'light'),
  flair('knownIssue', 'Known Issue', RUST, 'light', true),
  flair('fixed', 'Fixed', SEA, 'dark', true),
  flair('planned', 'Planned', GOLD, 'dark', true),
  flair('declined', 'Declined', MIST, 'dark', true),
];

/** The flairs a member browses by in the sidebar: the news and what members post, not the states. */
export const BROWSED_FLAIRS = [
  'announcement',
  'patchNotes',
  'discussion',
  'question',
  'bugReport',
  'suggestion',
  'screenshot',
  'lookingForCrew',
] as const;

/** The states a moderator marks a bug report or a suggestion with. */
export const STATES = ['knownIssue', 'fixed', 'planned', 'declined'] as const;
export type State = (typeof STATES)[number];

/** User flairs only moderators give. Moderators are marked by Reddit itself. */
export const USER_FLAIRS: readonly FlairSpec[] = [
  flair('founder', 'Founder', GOLD, 'dark', true),
  flair('developer', 'Developer', SEA, 'dark', true),
];

export function flairText(key: string): string {
  return [...POST_FLAIRS, ...USER_FLAIRS].find((spec) => spec.key === key)!.text;
}

/** The sidebar's first widget: what the game is and where to play it. */
export const PLAY_WIDGET = {
  name: 'Play No Shores',
  description: `${ABOUT}\n\nRuns in your browser with WebGPU. Keyboard and mouse or gamepad.`,
  buttons: [
    { text: 'Play now', url: PLAY },
    { text: 'Website', url: SITE },
    { text: 'Discord', url: DISCORD },
  ],
  color: GOLD,
} as const;

export const FLAIR_WIDGET = { name: 'Browse by flair' } as const;

const links = `**[Play now](${PLAY})** | [Website](${SITE}) | [The World](${WORLD}) | [Discord](${DISCORD})`;

const flairTable = [
  '| Flair | For |',
  '|---|---|',
  '| Discussion | Talk about the game |',
  '| Question | Ask for help |',
  '| Bug Report | Something broke |',
  '| Suggestion | One idea for the game |',
  '| Screenshot or Clip | Show your voyages |',
  '| Looking for Crew | Find people to sail with |',
].join('\n');

/** The pinned post a newcomer reads first; the full guide is the wiki's index. */
export function guidePost(subreddit: string): { title: string; text: string } {
  return {
    title: `Welcome to r/${subreddit}: start here`,
    text: [
      ABOUT,
      links,
      '## Find your way',
      `Every post carries a flair:\n\n${flairTable}`,
      'News is flaired Announcement and Patch Notes, and the newest of each is pinned here at the top.',
      `## Read more`,
      `The [guide](https://www.reddit.com/r/${subreddit}/wiki/index) answers the common questions, and the rules ` +
        'are in the sidebar.',
    ].join('\n\n'),
  };
}

/** The wiki's index: everything a newcomer needs in one place. */
export function guidePage(subreddit: string): string {
  return [
    `# Welcome to r/${subreddit}`,
    `${ABOUT}\n\nRuns in your browser with WebGPU. Keyboard and mouse or gamepad.`,
    links,
    '## Find your way',
    `Every post carries a flair. Pick the one that fits:\n\n${flairTable}`,
    'News is flaired Announcement and Patch Notes, and the newest of each is pinned at the top.',
    '## Report a bug',
    'Post it with the Bug Report flair, one bug a post: what you did, what you expected, what happened instead, ' +
      'your browser and graphics card, and a screenshot or a clip if you can. Moderators mark a bug Known Issue ' +
      'once it is confirmed, and Fixed once the fix is out.',
    '## Suggest an idea',
    'Post it with the Suggestion flair, one idea a post, and upvote the ideas you want. Moderators mark an idea ' +
      'Planned or Declined.',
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

/** A step of the setup only the owner can take in Reddit itself, and whether it is taken. */
export interface Step {
  readonly done: boolean;
  readonly text: string;
}

/** What the app can read of the subreddit, to tell which steps are taken. */
export interface Facts {
  readonly wiki: boolean;
  readonly postFlairs: boolean;
  readonly membersPickFlair: boolean;
  readonly description: boolean;
  readonly icon: boolean;
  readonly banner: boolean;
}

export function steps(facts: Facts): readonly Step[] {
  return [
    { done: facts.wiki, text: 'Turn on the wiki in Mod Tools, then run the setup again.' },
    {
      done: facts.postFlairs && facts.membersPickFlair,
      text: 'In Mod Tools, under Post flair, turn post flair on and let members pick their own.',
    },
    { done: facts.description, text: `Give the community its description:\n\n> ${DESCRIPTION}` },
    { done: facts.icon, text: `Give the community its icon: ${ICON}` },
    { done: facts.banner, text: `Give the community a banner, such as the website's share picture: ${SHARE_PICTURE}` },
  ];
}

/** Settings the app cannot read, so the checklist names them every time. */
export const UNSEEN_STEPS: readonly string[] = [
  'Require post flair, under Posts and comments.',
  'Turn on Crowd Control, the ban evasion filter and the harassment filter, under Safety.',
];

export function checklistPage(subreddit: string, taken: readonly Step[]): string {
  const open = taken.filter((step) => !step.done);
  return [
    `# Setting up r/${subreddit}`,
    'What only a moderator can do in Reddit itself. The No Shores app rewrites this page each time its setup runs.',
    '## To do',
    open.length ? open.map((step) => `- ${step.text}`).join('\n') : 'Nothing: the setup is finished.',
    '## Worth checking in Mod Tools',
    'The app cannot see these, so they are always listed.',
    UNSEEN_STEPS.map((text) => `- ${text}`).join('\n'),
  ].join('\n\n');
}
