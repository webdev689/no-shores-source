// The setup as a chain of steps in the background: Build starts it, each step runs the layout for under Reddit's 30
// seconds and asks for the next, and the last sends the moderators a Modmail message with the result and the
// checklist, so a long first setup never depends on the screen that started it.

import type { Pace } from './layout/build.ts';
import { claimSetup, releaseSetup, runLayout, setupRunning } from './layout/build.ts';
import { CHECKLIST_PAGE, setupReport } from './law/guide.ts';
import type { Reddit, Store } from './port.ts';

/**
 * How long a step writes before it stops: well under Reddit's 30 seconds, so the step's last write, even the welcome
 * post's picture fetched by Reddit, ends before Reddit cuts the request off.
 */
export const STEP_MS = 12_000;

/** A chain still unfinished after this many steps is stopped, and the moderators told. */
export const MOST_STEPS = 20;

export interface StepAsk {
  readonly subreddit: string;
  readonly chain: string;
  readonly step: number;
  readonly now: number;
  readonly clock: () => number;
}

export type StepOutcome = 'busy' | 'paused' | 'done' | 'stopped';

/** One step of a setup chain; `next` asks for the step after it. */
export async function setupStep(
  reddit: Reddit,
  store: Store,
  ask: StepAsk,
  next: () => Promise<void>,
): Promise<StepOutcome> {
  return (await step(reddit, store, ask, next)).state;
}

/** A step, and how many parts Reddit refused once it finished the setup. */
async function step(
  reddit: Reddit,
  store: Store,
  ask: StepAsk,
  next: () => Promise<void>,
): Promise<{ state: StepOutcome; refused: number }> {
  if (ask.step > MOST_STEPS) {
    await releaseSetup(store);
    await reddit.notify(
      'The No Shores setup stopped',
      `The setup of r/${ask.subreddit} was still unfinished after ${MOST_STEPS} steps, so it stopped. Run it again ` +
        'from the moderator menu: it carries on from where it stopped.',
    );
    return { state: 'stopped', refused: 0 };
  }
  const pace: Pace = { chain: ask.chain, stopAt: ask.now + STEP_MS, clock: ask.clock };
  const outcome = await runLayout(reddit, store, ask.subreddit, true, ask.now, pace);
  if (!outcome.ran) return { state: 'busy', refused: 0 };
  if (!outcome.finished) {
    try {
      await next();
    } catch (error) {
      await releaseSetup(store);
      throw error;
    }
    return { state: 'paused', refused: 0 };
  }
  const checklist = (await reddit.wikiPage(CHECKLIST_PAGE)) !== undefined;
  const founder = await store.get('given:founder');
  // A part this run made has its line already; one made by an earlier run is named here.
  const named = (part: string) => outcome.held.some((line) => line.startsWith(`${part}:`));
  const held = [
    ...outcome.held,
    ...(!named('Welcome post') && (await store.get('part:guidePost')) ? ['Welcome post: pinned first.'] : []),
    ...(!named('Founder flair') && founder ? [`Founder flair: worn by u/${founder}.`] : []),
  ];
  const refused = outcome.refused.length;
  const subject = refused
    ? `No Shores: the setup is done, but Reddit refused ${refused}`
    : 'No Shores: the setup is done';
  await reddit.notify(subject, setupReport(ask.subreddit, held, outcome.steps, checklist, outcome.refused));
  return { state: 'done', refused };
}

export interface StartAsk {
  readonly subreddit: string;
  readonly chain: string;
  readonly now: number;
  readonly clock: () => number;
}

/**
 * What Build does: claims the setup, makes its first part at once while the moderator waits, and asks for the next
 * step in the background. Reddit runs a scheduled step about once a minute, and may not run it at all; Build itself
 * always carries on from where the last run stopped, so pressing it again finishes the setup whatever the schedule
 * does. Answers the line the moderator is shown.
 */
export async function startSetup(
  reddit: Reddit,
  store: Store,
  ask: StartAsk,
  schedule: (step: number) => Promise<void>,
): Promise<string> {
  if (await setupRunning(store, ask.now)) {
    return 'A setup is running already. Its Modmail message comes when it is done; if none comes, run it again.';
  }
  await claimSetup(store, ask.chain, ask.now);
  let scheduled = true;
  const { state, refused } = await step(reddit, store, { ...ask, step: 1 }, async () => {
    try {
      await schedule(2);
    } catch (error) {
      console.error('No Shores: the next setup step could not be scheduled', error);
      scheduled = false;
      await releaseSetup(store);
    }
  });
  if (state === 'done' && refused) {
    const parts = refused === 1 ? 'one part' : `${refused} parts`;
    return `Set up, but Reddit refused ${parts}: your Modmail says which, in Reddit's words. Run it again to retry.`;
  }
  if (state === 'done') return 'Set up. Your Modmail has the result and the checklist.';
  if (!scheduled) return 'Made the first part of the setup. Run it again to carry on: each run makes the next part.';
  return (
    'Made the first part of the setup; the rest builds in the background, about a minute a part. A Modmail ' +
    'message brings the checklist when it is done. Running it again also carries on.'
  );
}
