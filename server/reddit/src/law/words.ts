// What the subreddit is made of: its rules, removal reasons, flairs and the sidebar's Play widget. The colours are
// the website's, so a flair reads as the game's: lantern gold for news, sea blue for patch notes, brass for ideas.

export const SITE = 'https://noshores.online/';
export const PLAY = 'https://noshores.online/play/';
export const WORLD = 'https://noshores.online/world/';
export const DISCORD = 'https://discord.gg/RdDURveYus';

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
  flair('added', 'Added', SEA, 'dark', true),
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

/** The states a moderator marks a bug report (Known Issue, Fixed) or an idea (Planned, Added, Declined) with. */
export const STATES = ['knownIssue', 'fixed', 'planned', 'added', 'declined'] as const;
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
