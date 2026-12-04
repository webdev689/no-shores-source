// The setup: it makes the subreddit's rules, removal reasons, flairs, sidebar, wiki, boards and welcome post, and the
// checklist of what only a moderator can do. Its plan runs the same code without writing, so a plan says exactly what
// a build does. Each part is made once: one a moderator deletes stays deleted, and a page a person wrote last is left
// as they wrote it.

import { entriesOf } from '../boards.ts';
import type { AutomodRule } from '../law/automod.ts';
import { automodConfig, automodRules } from '../law/automod.ts';
import type { BoardKey } from '../law/boards.ts';
import { BOARDS, boardPage, boardWidget, SIDEBAR_BOARDS } from '../law/boards.ts';
import type { Step } from '../law/guide.ts';
import { CHECKLIST_PAGE, checklistPage, GUIDE_PICTURE, guidePage, guidePost, markdownOf, steps } from '../law/guide.ts';
import type { FlairSpec } from '../law/words.ts';
import {
  BROWSED_FLAIRS,
  FLAIR_WIDGET,
  PLAY_WIDGET,
  POST_FLAIRS,
  reasonMessage,
  reasonTitle,
  RULES,
  USER_FLAIRS,
} from '../law/words.ts';
import type { Named, Reddit, Store } from '../port.ts';

/** A build that died keeps its claim this long before another may take over. */
const CLAIM_MS = 10 * 60_000;
/** A chain renews its claim every step, seconds apart, so one that went quiet this long has died. */
const CHAIN_CLAIM_MS = 2 * 60_000;
const CLAIM = 'layout:claim';
/** What Reddit refused in the current chain, so its later steps do not ask again and its result can say so. */
const REFUSED = 'layout:refused';

/**
 * How a build in steps keeps time: it stops before a write once the clock passes `stopAt`, and the next step of the
 * same chain carries on, the parts already made kept. Reddit answers a request within 30 seconds, and a first build
 * takes longer.
 */
export interface Pace {
  readonly chain: string;
  readonly stopAt: number;
  readonly clock: () => number;
}

/** Thrown before a write once a step's time is up; never seen outside this file. */
class Paused extends Error {}

/** Whose build holds the claim, and since when; an old claim, a bare time, belongs to no chain. */
function readClaim(saved: string | undefined): { chain: string; at: number } | undefined {
  if (!saved) return undefined;
  try {
    const parsed = JSON.parse(saved) as unknown;
    if (typeof parsed === 'number') return { chain: '', at: parsed };
    const claim = parsed as { chain?: unknown; at?: unknown };
    if (typeof claim.chain === 'string' && typeof claim.at === 'number') return { chain: claim.chain, at: claim.at };
  } catch {
    return undefined;
  }
  return undefined;
}

/** Whether a claim is still live at `now`: a chain's for two minutes after its last step, a single build's for ten. */
function live(claim: { chain: string; at: number } | undefined, now: number): boolean {
  if (!claim) return false;
  const lasts = claim.chain && !claim.chain.startsWith('once:') ? CHAIN_CLAIM_MS : CLAIM_MS;
  return now - claim.at < lasts;
}

/** Whether a build holds a live claim, so a new one would be turned away. */
export async function setupRunning(store: Store, now: number): Promise<boolean> {
  return live(readClaim(await store.get(CLAIM)), now);
}

/** Claims the setup for a chain before its first step runs, so a second Build is turned away at once. */
export async function claimSetup(store: Store, chain: string, now: number): Promise<void> {
  await store.set(CLAIM, JSON.stringify({ chain, at: now }));
}

/** Gives the claim up when a chain ends unfinished, so running the setup again is never turned away. */
export async function releaseSetup(store: Store): Promise<void> {
  await store.set(CLAIM, '');
}

export interface Outcome {
  /** What the build did, or the plan would do, one line a kind of part. */
  readonly lines: readonly string[];
  /** The owner's steps, with which are taken. */
  readonly steps: readonly Step[];
  /** False when another build was running, so this one did nothing. */
  readonly ran: boolean;
  /** False when a step's time ran out first; the next step of its chain carries on. */
  readonly finished: boolean;
  /** What the subreddit holds of each kind of part, however many steps made it, and the notes of this run. */
  readonly held: readonly string[];
  /** Each part Reddit refused, with Reddit's own words; the rest of the setup went on without it. */
  readonly refused: readonly string[];
}

/** Reddit's words for a refusal, on one line. */
const saidBy = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).replace(/\s+/g, ' ').trim().slice(0, 300);

/** How many parts of one kind were made, kept as found, and left out because a moderator deleted them. */
interface Tally {
  made: number;
  kept: number;
  leftOut: number;
}

class Layout {
  private readonly tallies = new Map<string, Tally>();
  private readonly notes: string[] = [];
  /** Refusals in this chain, by part: Reddit's words. */
  readonly refusals = new Map<string, string>();

  private readonly store: Store;
  private readonly building: boolean;
  private readonly pace: Pace | undefined;

  constructor(store: Store, building: boolean, pace: Pace | undefined) {
    this.store = store;
    this.building = building;
    this.pace = pace;
  }

  /**
   * Runs one part or section. A refusal from Reddit is kept with Reddit's words and the setup goes on without it; a
   * part Reddit refused earlier in the same chain is not asked for again until the setup is run again.
   */
  async attempt<T>(what: string, run: () => Promise<T>): Promise<T | undefined> {
    if (this.refusals.has(what)) return undefined;
    try {
      return await run();
    } catch (error) {
      if (error instanceof Paused) throw error;
      console.error(`No Shores: ${what} failed`, error);
      this.refusals.set(what, saidBy(error));
      return undefined;
    }
  }

  refused(): string[] {
    return [...this.refusals].map(([what, said]) => `${what}: Reddit said "${said}"`);
  }

  /** Stops the build before its next write once its step's time is up. */
  due() {
    if (this.building && this.pace && this.pace.clock() > this.pace.stopAt) throw new Paused();
  }

  private tally(kind: string): Tally {
    let found = this.tallies.get(kind);
    if (!found) this.tallies.set(kind, (found = { made: 0, kept: 0, leftOut: 0 }));
    return found;
  }

  /**
   * One part: the id it has now, or undefined when it is still to be made (in a plan) or a moderator deleted it. A
   * part found by its name the first time the layout meets it is adopted and left as its maker set it.
   */
  async part(kind: string, key: string, name: string, existing: readonly Named[], make: () => Promise<string>) {
    const recorded = await this.store.get(`part:${key}`);
    const tally = this.tally(kind);
    if (recorded) {
      const found = existing.find((each) => each.id === recorded);
      if (found) tally.kept++;
      else tally.leftOut++;
      return found?.id;
    }
    const adopted = existing.find((each) => each.name === name);
    if (!this.building) {
      tally[adopted ? 'kept' : 'made']++;
      return adopted?.id;
    }
    this.due();
    const id = adopted ? adopted.id : await this.attempt(`${kind}, ${name}`, make);
    if (!id) return undefined;
    tally[adopted ? 'kept' : 'made']++;
    await this.store.set(`part:${key}`, id);
    return id;
  }

  /** A note line, said in the plan's tense or the build's. */
  note(planned: string, done: string) {
    this.notes.push(this.building ? done : planned);
  }

  get isBuilding() {
    return this.building;
  }

  /** Each kind of part counted whole, made now or before, as the result of a chain of steps reports it. */
  held(): string[] {
    const counted = [...this.tallies].map(([kind, tally]) => {
      const leftOut = tally.leftOut ? `, ${tally.leftOut} deleted by hand and left out` : '';
      return `${kind}: ${tally.made + tally.kept}${leftOut}.`;
    });
    return [...counted, ...this.notes];
  }

  lines(): string[] {
    const counted = [...this.tallies].map(([kind, tally]) => {
      const said = [
        tally.made ? `${this.building ? 'made' : 'make'} ${tally.made}` : '',
        tally.kept ? `${tally.kept} already there` : '',
        tally.leftOut ? `${tally.leftOut} left out, deleted by hand` : '',
      ].filter(Boolean);
      return `${kind}: ${said.join(', ')}.`;
    });
    return [...counted, ...this.notes];
  }
}

/** Runs the setup, or with `building` false only says what it would do; with a pace, as one step of a chain. */
export async function runLayout(
  reddit: Reddit,
  store: Store,
  subreddit: string,
  building: boolean,
  now: number,
  pace?: Pace,
): Promise<Outcome> {
  const chain = pace?.chain ?? `once:${now}`;
  if (building) {
    const claim = readClaim(await store.get(CLAIM));
    if (claim && claim.chain !== chain && live(claim, now)) {
      return { lines: [], steps: [], ran: false, finished: false, held: [], refused: [] };
    }
    await store.set(CLAIM, JSON.stringify({ chain, at: now }));
  }
  const layout = new Layout(store, building, pace);
  if (building) {
    const earlier = readRefused(await store.get(REFUSED), chain);
    for (const [what, said] of earlier) layout.refusals.set(what, said);
  }
  let paused = false;
  try {
    // Each section stands alone: one Reddit refuses is reported, and the sections after it are still made.
    await layout.attempt('Rules', () => rules(layout, reddit));
    const postFlairs = (await layout.attempt('Post flairs', () => flairs(layout, reddit, 'post', POST_FLAIRS))) ?? none;
    const userFlairs = (await layout.attempt('User flairs', () => flairs(layout, reddit, 'user', USER_FLAIRS))) ?? none;
    await layout.attempt('Founder flair', () => founder(layout, reddit, store, userFlairs.get('founder')));
    await layout.attempt('Sidebar', () => widgets(layout, reddit, store, subreddit, postFlairs));
    await layout.attempt('Welcome post', () => guide(layout, reddit, store, subreddit, postFlairs.get('announcement')));
    const facts = await layout.attempt("Reading the subreddit's settings", () => reddit.facts());
    const taken = facts ? steps(facts) : [];
    // Moderators may write the wiki while it is off, and its pages are written then too; members read them once it
    // is on, which the checklist says. One page refused leaves the others; with the index refused, none is tried.
    const pages: [string, string, boolean | undefined][] = [
      ['index', guidePage(subreddit), true],
      [AUTOMOD, automodConfig(), undefined],
    ];
    for (const key of Object.keys(BOARDS) as BoardKey[]) {
      pages.push([BOARDS[key].page, boardPage(key, await entriesOf(store, key)), true]);
    }
    if (facts) pages.push([CHECKLIST_PAGE, checklistPage(subreddit, taken), false]);
    for (const [name, content, listed] of pages) {
      const write =
        name === AUTOMOD ? () => automod(layout, reddit) : () => page(layout, reddit, name, content, listed);
      await layout.attempt(`Wiki ${name}`, write);
      if (name === 'index' && layout.refusals.has('Wiki index')) break;
    }
    const refused = layout.refused();
    const lines = [...layout.lines(), ...refused];
    return { lines, steps: taken, ran: true, finished: true, held: layout.held(), refused };
  } catch (error) {
    if (!(error instanceof Paused)) throw error;
    paused = true;
    return { lines: layout.lines(), steps: [], ran: true, finished: false, held: layout.held(), refused: [] };
  } finally {
    // A paused chain keeps its claim and its refusals for its next step; a finished or failed build gives both up.
    if (building) {
      const refusals = paused ? JSON.stringify({ chain, said: [...layout.refusals] }) : '';
      await store.set(REFUSED, refusals);
      await store.set(CLAIM, paused ? JSON.stringify({ chain, at: pace!.clock() }) : '');
    }
  }
}

const none: ReadonlyMap<string, string> = new Map();

/** The refusals kept by an earlier step of the same chain; another chain's are not this one's. */
function readRefused(saved: string | undefined, chain: string): [string, string][] {
  if (!saved) return [];
  try {
    const kept = JSON.parse(saved) as { chain?: unknown; said?: unknown };
    return kept.chain === chain && Array.isArray(kept.said) ? (kept.said as [string, string][]) : [];
  } catch {
    return [];
  }
}

async function rules(layout: Layout, reddit: Reddit) {
  const existing = (await reddit.rules()).map((name) => ({ id: name, name }));
  for (const [index, rule] of RULES.entries()) {
    await layout.part('Rules', `rule:${index}`, rule.name, existing, async () => {
      await reddit.addRule(rule);
      return rule.name;
    });
  }
  const reasons = await reddit.removalReasons();
  for (const index of RULES.keys()) {
    const title = reasonTitle(index);
    await layout.part('Removal reasons', `reason:${index}`, title, reasons, () =>
      reddit.addRemovalReason(title, reasonMessage(index)),
    );
  }
}

/** The flairs of one kind, by key, with the id each has now. */
async function flairs(layout: Layout, reddit: Reddit, kind: 'post' | 'user', specs: readonly FlairSpec[]) {
  const existing = await reddit.flairs(kind);
  const ids = new Map<string, string>();
  for (const spec of specs) {
    const id = await layout.part(
      kind === 'post' ? 'Post flairs' : 'User flairs',
      `${kind}Flair:${spec.key}`,
      spec.text,
      existing,
      () => reddit.addFlair(kind, spec),
    );
    if (id) ids.set(spec.key, id);
  }
  return ids;
}

/** The top moderator, who made the subreddit, is given the Founder flair once, unless they wear a flair already. */
async function founder(layout: Layout, reddit: Reddit, store: Store, flairId: string | undefined) {
  if (await store.get('given:founder')) return;
  const [top] = await reddit.moderators();
  if (!top || top.flair) return;
  if (layout.isBuilding) {
    if (!flairId) return;
    layout.due();
    await reddit.setUserFlair(top.name, flairId);
    await store.set('given:founder', top.name);
  }
  layout.note(`Founder flair: give it to u/${top.name}.`, `Founder flair: given to u/${top.name}.`);
}

async function widgets(
  layout: Layout,
  reddit: Reddit,
  store: Store,
  subreddit: string,
  postFlairs: ReadonlyMap<string, string>,
) {
  const existing = await reddit.widgets();
  let made = false;
  const kind = 'Sidebar widgets';
  const play = await layout.part(kind, 'widget:play', PLAY_WIDGET.name, existing, () => {
    made = true;
    return reddit.addWidget({ type: 'button', ...PLAY_WIDGET });
  });
  const boards = [];
  for (const key of SIDEBAR_BOARDS) {
    const name = BOARDS[key].widget!;
    const text = boardWidget(key, await entriesOf(store, key), subreddit);
    boards.push(
      await layout.part(kind, `widget:${key}`, name, existing, () => {
        made = true;
        return reddit.addWidget({ type: 'textarea', name, text });
      }),
    );
  }
  const order = BROWSED_FLAIRS.flatMap((key) => postFlairs.get(key) ?? []);
  const browse = await layout.part(kind, 'widget:flairs', FLAIR_WIDGET.name, existing, () => {
    made = true;
    return reddit.addWidget({ type: 'post-flair', name: FLAIR_WIDGET.name, order });
  });
  if (!made) return;
  layout.due();
  const ours = [play, ...boards, browse].flatMap((id) => id ?? []);
  await reddit.orderWidgets([...ours, ...existing.map((each) => each.id).filter((id) => !ours.includes(id))]);
}

/** Wiki text as Reddit may hand it back: its own escapes undone, its line ends and trailing spaces evened out. */
const evened = (text: string) =>
  text
    .replaceAll('&gt;', '>')
    .replaceAll('&lt;', '<')
    .replaceAll('&amp;', '&')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .trim();

/**
 * A wiki page, made when missing and rewritten only while the app wrote it last. A page Reddit holds empty, as it may
 * hold AutoModerator's before anyone writes it, counts as missing.
 */
async function page(layout: Layout, reddit: Reddit, name: string, content: string, listed: boolean | undefined) {
  const found = await reddit.wikiPage(name);
  const blank = !found?.content.trim();
  if (found && !blank && !found.byApp) {
    layout.note(`Wiki ${name}: left, a person wrote it last.`, `Wiki ${name}: left, a person wrote it last.`);
    return;
  }
  if (found && evened(found.content) === evened(content)) return;
  const fresh = !found || blank;
  if (layout.isBuilding) {
    layout.due();
    await reddit.writeWikiPage(name, content, !found, listed);
  }
  layout.note(`Wiki ${name}: ${fresh ? 'write' : 'rewrite'} it.`, `Wiki ${name}: ${fresh ? 'written' : 'rewritten'}.`);
}

const AUTOMOD = 'config/automoderator';
/** How a refused AutoModerator rule is named; the rules are tried one at a time once in a chain. */
const AUTOMOD_RULE = 'AutoModerator rule';

/**
 * AutoModerator's page. Reddit reads the rules when the page is written and refuses the whole page for one rule it
 * will not take. Then each rule is written in turn with those Reddit took, all within one step, so every other rule
 * still runs and each refused one is named; later steps of the same chain leave the page as that left it.
 */
async function automod(layout: Layout, reddit: Reddit) {
  if ([...layout.refusals.keys()].some((what) => what.startsWith(AUTOMOD_RULE))) return;
  let refused: unknown;
  try {
    return await page(layout, reddit, AUTOMOD, automodConfig(), undefined);
  } catch (error) {
    if (error instanceof Paused || !layout.isBuilding) throw error;
    refused = error;
  }
  layout.due();
  const rules = automodRules();
  const taken: AutomodRule[] = [];
  const refusals = new Map<string, string>();
  let made = !(await reddit.wikiPage(AUTOMOD));
  for (const rule of rules) {
    try {
      await reddit.writeWikiPage(AUTOMOD, automodConfig([...taken, rule]), made, undefined);
      taken.push(rule);
      made = false;
    } catch (error) {
      console.error(`No Shores: AutoModerator refused "${rule.what}"`, error);
      refusals.set(`${AUTOMOD_RULE} "${rule.what}"`, saidBy(error));
    }
  }
  // Every rule refused alone means Reddit refuses the page, not a rule: one refusal says so.
  if (!taken.length) throw refused;
  for (const [what, said] of refusals) layout.refusals.set(what, said);
  layout.note('', `Wiki ${AUTOMOD}: ${taken.length} of ${rules.length} rules written.`);
}

/**
 * The welcome post, opening on the game's picture, pinned first and locked. Its words are compared with those the
 * app last wrote, not with Reddit's copy, which Reddit may reshape; a later build updates them in place.
 */
async function guide(layout: Layout, reddit: Reddit, store: Store, subreddit: string, flairId: string | undefined) {
  const post = { ...guidePost(subreddit), picture: GUIDE_PICTURE };
  const words = markdownOf(post.blocks);
  const recorded = await store.get('part:guidePost');
  if (recorded) {
    const found = await reddit.item(recorded);
    if (!found || found.gone) return layout.note('Welcome post: left out, deleted by hand.', 'Welcome post: left out.');
    if ((await store.get('part:guidePost:words')) === words) return;
    if (layout.isBuilding) {
      layout.due();
      await reddit.editPost(recorded, post);
      await store.set('part:guidePost:words', words);
    }
    return layout.note('Welcome post: update its words.', 'Welcome post: words updated.');
  }
  if (layout.isBuilding) {
    layout.due();
    const id = await reddit.post(post, { flairId, pin: 1, lock: true });
    await store.set('part:guidePost', id);
    await store.set('part:guidePost:words', words);
  }
  layout.note('Welcome post: post it and pin it first.', 'Welcome post: posted and pinned first.');
}
