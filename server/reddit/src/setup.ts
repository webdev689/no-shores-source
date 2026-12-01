// The setup as a chain of steps in the background: Build starts it, each step runs the layout for under Reddit's 30
// seconds and asks for the next, and the last sends the moderators a Modmail message with the result and the
// checklist, so a long first setup never depends on the screen that started it.

import type { Pace } from './layout/build.ts';
import { releaseSetup, runLayout } from './layout/build.ts';
import { setupReport } from './law/guide.ts';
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
  if (ask.step > MOST_STEPS) {
    await releaseSetup(store);
    await reddit.notify(
      'The No Shores setup stopped',
      `The setup of r/${ask.subreddit} was still unfinished after ${MOST_STEPS} steps, so it stopped. Run it again ` +
        'from the moderator menu: it carries on from where it stopped.',
    );
    return 'stopped';
  }
  const pace: Pace = { chain: ask.chain, stopAt: ask.now + STEP_MS, clock: ask.clock };
  const outcome = await runLayout(reddit, store, ask.subreddit, true, ask.now, pace);
  if (!outcome.ran) return 'busy';
  if (!outcome.finished) {
    try {
      await next();
    } catch (error) {
      await releaseSetup(store);
      throw error;
    }
    return 'paused';
  }
  const wiki = outcome.steps[0]?.done ?? false;
  const founder = await store.get('given:founder');
  const held = [
    ...outcome.held,
    ...((await store.get('part:guidePost')) ? ['Welcome post: pinned first.'] : []),
    ...(founder ? [`Founder flair: worn by u/${founder}.`] : []),
  ];
  await reddit.notify('No Shores: the setup is done', setupReport(ask.subreddit, held, outcome.steps, wiki));
  return 'done';
}
