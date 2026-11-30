// The setup: it makes the subreddit's rules, removal reasons, flairs, sidebar, wiki and guide post, and the checklist
// of what only a moderator can do. Its plan runs the same code without writing, so a plan says exactly what a build
// does. Each part is made once: one a moderator deletes stays deleted, and a page a person wrote last is left as they
// wrote it.

import { automodConfig } from '../law/automod.ts';
import type { FlairSpec, Step } from '../law/words.ts';
import {
  BROWSED_FLAIRS,
  checklistPage,
  FLAIR_WIDGET,
  guidePage,
  guidePost,
  PLAY_WIDGET,
  POST_FLAIRS,
  reasonMessage,
  reasonTitle,
  RULES,
  steps,
  USER_FLAIRS,
} from '../law/words.ts';
import type { Named, Reddit, Store } from '../port.ts';

/** A build that died keeps its claim this long before another may take over. */
const CLAIM_MS = 10 * 60_000;

/** The wiki page the checklist is written to. */
export const CHECKLIST_PAGE = 'noshores/setup';

export interface Outcome {
  /** What the build did, or the plan would do, one line a kind of part. */
  readonly lines: readonly string[];
  /** The owner's steps, with which are taken. */
  readonly steps: readonly Step[];
  /** False when another build was running, so this one did nothing. */
  readonly ran: boolean;
}

/** How many parts of one kind were made, kept as found, and left out because a moderator deleted them. */
interface Tally {
  made: number;
  kept: number;
  leftOut: number;
}

class Layout {
  private readonly tallies = new Map<string, Tally>();
  private readonly notes: string[] = [];

  private readonly store: Store;
  private readonly building: boolean;

  constructor(store: Store, building: boolean) {
    this.store = store;
    this.building = building;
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
    tally[adopted ? 'kept' : 'made']++;
    if (!this.building) return adopted?.id;
    const id = adopted ? adopted.id : await make();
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

/** Runs the setup, or with `building` false only says what it would do. */
export async function runLayout(
  reddit: Reddit,
  store: Store,
  subreddit: string,
  building: boolean,
  now: number,
): Promise<Outcome> {
  if (building) {
    const claimed = Number(await store.get('layout:claim'));
    if (claimed && now - claimed < CLAIM_MS) return { lines: [], steps: [], ran: false };
    await store.set('layout:claim', String(now));
  }
  const layout = new Layout(store, building);
  try {
    await rules(layout, reddit);
    const postFlairs = await flairs(layout, reddit, 'post', POST_FLAIRS);
    const userFlairs = await flairs(layout, reddit, 'user', USER_FLAIRS);
    await founder(layout, reddit, store, userFlairs.get('founder'));
    await widgets(layout, reddit, postFlairs);
    const facts = await reddit.facts();
    if (facts.wiki) {
      await page(layout, reddit, 'index', guidePage(subreddit), true);
      await page(layout, reddit, 'config/automoderator', automodConfig(), undefined);
    } else layout.note('Wiki: off, so its pages wait.', 'Wiki: off, so its pages wait.');
    await guide(layout, reddit, store, subreddit, postFlairs.get('announcement'));
    const taken = steps(facts);
    if (facts.wiki) await page(layout, reddit, CHECKLIST_PAGE, checklistPage(subreddit, taken), false);
    return { lines: layout.lines(), steps: taken, ran: true };
  } finally {
    if (building) await store.set('layout:claim', '');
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
  layout.note(`Founder flair: give it to u/${top.name}.`, `Founder flair: given to u/${top.name}.`);
  if (!layout.isBuilding || !flairId) return;
  await reddit.setUserFlair(top.name, flairId);
  await store.set('given:founder', top.name);
}

async function widgets(layout: Layout, reddit: Reddit, postFlairs: ReadonlyMap<string, string>) {
  const existing = await reddit.widgets();
  let made = false;
  const play = await layout.part('Sidebar widgets', 'widget:play', PLAY_WIDGET.name, existing, () => {
    made = true;
    return reddit.addWidget({ type: 'button', ...PLAY_WIDGET });
  });
  const order = BROWSED_FLAIRS.flatMap((key) => postFlairs.get(key) ?? []);
  const browse = await layout.part('Sidebar widgets', 'widget:flairs', FLAIR_WIDGET.name, existing, () => {
    made = true;
    return reddit.addWidget({ type: 'post-flair', name: FLAIR_WIDGET.name, order });
  });
  if (!made) return;
  const ours = [play, browse].flatMap((id) => id ?? []);
  await reddit.orderWidgets([...ours, ...existing.map((each) => each.id).filter((id) => !ours.includes(id))]);
}

/** A wiki page, made when missing and rewritten only while the app wrote it last. */
async function page(layout: Layout, reddit: Reddit, name: string, content: string, listed: boolean | undefined) {
  const found = await reddit.wikiPage(name);
  if (found && !found.byApp) {
    layout.note(`Wiki ${name}: left, a person wrote it last.`, `Wiki ${name}: left, a person wrote it last.`);
    return;
  }
  if (found?.content === content) return;
  layout.note(`Wiki ${name}: ${found ? 'rewrite' : 'write'} it.`, `Wiki ${name}: ${found ? 'rewritten' : 'written'}.`);
  if (layout.isBuilding) await reddit.writeWikiPage(name, content, !found, listed);
}

/** The guide post, pinned first and locked; a later build updates its words in place. */
async function guide(layout: Layout, reddit: Reddit, store: Store, subreddit: string, flairId: string | undefined) {
  const written = guidePost(subreddit);
  const recorded = await store.get('part:guidePost');
  if (recorded) {
    const found = await reddit.item(recorded);
    if (!found || found.gone) return layout.note('Guide post: left out, deleted by hand.', 'Guide post: left out.');
    if (found.text === written.text) return;
    layout.note('Guide post: update its words.', 'Guide post: words updated.');
    if (layout.isBuilding) await reddit.editPost(recorded, written.text);
    return;
  }
  layout.note('Guide post: post it and pin it first.', 'Guide post: posted and pinned first.');
  if (!layout.isBuilding) return;
  const id = await reddit.post(written, { flairId, pin: 1, lock: true });
  await store.set('part:guidePost', id);
}
