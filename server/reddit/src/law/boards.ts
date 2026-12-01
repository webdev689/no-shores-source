// The boards the app keeps current as the subreddit lives: the bugs confirmed and not yet fixed, the ideas planned,
// every patch note, and the developers' latest replies. Each is a wiki page, and the busiest two are also in the
// sidebar, so a member sees at a glance that the game is looked after.

export type BoardKey = 'knownIssues' | 'planned' | 'patchNotes' | 'developerReplies';

export interface Entry {
  /** The post or comment it stands for: one entry each. */
  readonly id: string;
  readonly title: string;
  readonly url: string;
  /** Who wrote it, for a developer's reply. */
  readonly author?: string;
  readonly at: number;
}

export interface Board {
  readonly page: string;
  readonly title: string;
  readonly intro: string;
  readonly empty: string;
  /** How many entries it keeps, newest first. */
  readonly keep: number;
  /** The sidebar widget's name, for a board shown there. */
  readonly widget?: string;
}

export const BOARDS: Readonly<Record<BoardKey, Board>> = {
  developerReplies: {
    page: 'developer-replies',
    title: 'From the developers',
    intro: 'The latest replies from the No Shores developers, newest first.',
    empty: 'Replies from the developers show here.',
    keep: 25,
    widget: 'From the developers',
  },
  knownIssues: {
    page: 'known-issues',
    title: 'Known issues',
    intro:
      'Bugs the developers have confirmed and are working on, newest first. Each leaves this list once it is fixed. ' +
      'Found one that is not here? Post it with the Bug Report flair.',
    empty: 'No known issues right now.',
    keep: 100,
    widget: 'Known issues',
  },
  planned: {
    page: 'planned',
    title: 'Planned ideas',
    intro:
      "Members' ideas the developers plan to add, newest first. Each leaves this list once it is added or declined. " +
      'Have one? Post it with the Suggestion flair.',
    empty: 'No planned ideas yet.',
    keep: 100,
  },
  patchNotes: {
    page: 'patch-notes',
    title: 'Patch notes',
    intro: 'Every update to No Shores, newest first.',
    empty: 'No patch notes yet.',
    keep: 500,
  },
};

/** The order the board widgets stand in the sidebar, after the Play widget. */
export const SIDEBAR_BOARDS: readonly BoardKey[] = ['developerReplies', 'knownIssues'];

/** How many entries a sidebar widget lists before its link to the whole board. */
const WIDGET_ENTRIES = 5;

/** The board with an entry put first, in place of any older one for the same item, kept to its length. */
export function withEntry(key: BoardKey, entries: readonly Entry[], entry: Entry): Entry[] {
  return [entry, ...entries.filter((each) => each.id !== entry.id)].slice(0, BOARDS[key].keep);
}

export function withoutEntry(entries: readonly Entry[], id: string): Entry[] {
  return entries.filter((each) => each.id !== id);
}

/** Square brackets in a title would end a Markdown link early, so they are dropped from what links show. */
const linked = (entry: Entry) => `[${entry.title.replace(/[[\]]/g, '')}](${entry.url})`;

const line = (key: BoardKey, entry: Entry) =>
  key === 'developerReplies' ? `- u/${entry.author ?? ''} in ${linked(entry)}` : `- ${linked(entry)}`;

export const wikiUrl = (subreddit: string, page: string) => `https://www.reddit.com/r/${subreddit}/wiki/${page}`;

export function boardPage(key: BoardKey, entries: readonly Entry[]): string {
  const board = BOARDS[key];
  return [
    `# ${board.title}`,
    board.intro,
    entries.length ? entries.map((entry) => line(key, entry)).join('\n') : board.empty,
    '*The No Shores app keeps this page. It is rewritten each time the board changes.*',
  ].join('\n\n');
}

export function boardWidget(key: BoardKey, entries: readonly Entry[], subreddit: string): string {
  const board = BOARDS[key];
  const shown = entries.slice(0, WIDGET_ENTRIES).map((entry) => line(key, entry));
  return [shown.length ? shown.join('\n') : board.empty, `[See them all](${wikiUrl(subreddit, board.page)})`].join(
    '\n\n',
  );
}

/** A board as the store keeps it, read back; anything malformed is dropped rather than trusted. */
export function readEntries(saved: string | undefined): Entry[] {
  if (!saved) return [];
  try {
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (each): each is Entry =>
        typeof each === 'object' &&
        each !== null &&
        typeof (each as Entry).id === 'string' &&
        typeof (each as Entry).title === 'string' &&
        typeof (each as Entry).url === 'string' &&
        Number.isFinite((each as Entry).at),
    );
  } catch {
    return [];
  }
}
