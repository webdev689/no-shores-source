// The app's server on Reddit: each menu item, form, trigger and scheduled task `devvit.json` names is a POST to one
// route here, and each answers with what the moderator sees next, a form, a toast or a page to open.

import type { IncomingMessage, ServerResponse } from 'node:http';

import type { JsonObject, MenuItemRequest, OnCommentCreateRequest, UiResponse } from '@devvit/web/shared';
import type { TaskRequest } from '@devvit/web/server';
import { context, createServer, getServerPort, scheduler, settings } from '@devvit/web/server';

import { developerReplied, markState, postCrewCall, postNews, strikeItem, topModerator } from '../actions.ts';
import type { Answer } from '../actions.ts';
import { claimSetup, releaseSetup, runLayout, setupRunning } from '../layout/build.ts';
import type { State } from '../law/words.ts';
import { STATES } from '../law/words.ts';
import { setupStep } from '../setup.ts';
import { DevvitReddit } from './devvitPort.ts';
import { sendJson } from './send.ts';
import { announcementForm, patchNotesForm, setupForm, stateForm, strikeForm } from './forms.ts';

type Route = (body: JsonObject) => Promise<UiResponse | JsonObject>;

const text = (body: JsonObject, name: string) => (typeof body[name] === 'string' ? body[name] : undefined);

/** A select field's value: the first of the list Reddit sends. */
const picked = (body: JsonObject, name: string) => {
  const value = body[name];
  return Array.isArray(value) && typeof value[0] === 'string' ? value[0] : undefined;
};

const answered = (answer: Answer): UiResponse => ({
  showToast: answer.toast,
  ...(answer.url ? { navigateTo: answer.url } : {}),
});

async function setupMenu(): Promise<UiResponse> {
  const port = new DevvitReddit();
  if (!(await topModerator(port, context.username))) {
    const [top] = await port.moderators();
    return { showToast: `Only the top moderator${top ? `, u/${top.name},` : ''} sets the subreddit up.` };
  }
  const plan = await runLayout(port, port, context.subredditName, false, Date.now());
  return { showForm: { name: 'setupForm', form: setupForm(context.subredditName, plan.lines) } };
}

/** Build starts the setup's chain of steps in the background, and the moderator is told where its result will come. */
async function setupBuild(): Promise<UiResponse> {
  const port = new DevvitReddit();
  if (!(await topModerator(port, context.username))) return { showToast: 'Only the top moderator sets it up.' };
  const now = Date.now();
  if (await setupRunning(port, now)) {
    return {
      showToast: 'A setup is running already. Its Modmail message comes when it is done; if none comes, run it again.',
    };
  }
  // the time and a random tail, so two presses in one moment are two chains and the second is turned away
  const chain = `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  await claimSetup(port, chain, now);
  try {
    await runSetupStep({ chain, step: 1 }, new Date());
  } catch (error) {
    await releaseSetup(port);
    throw error;
  }
  return { showToast: 'Building. It takes a minute or two; a Modmail message brings the checklist when it is done.' };
}

async function runSetupStep(data: { chain: string; step: number }, runAt: Date): Promise<void> {
  await scheduler.runJob({ name: 'setup-step', data, runAt });
}

async function setupStepRoute(body: JsonObject): Promise<JsonObject> {
  const data = (body as unknown as TaskRequest<{ chain: string; step: number }>).data;
  const port = new DevvitReddit();
  const ask = {
    subreddit: context.subredditName,
    chain: data.chain,
    step: data.step,
    now: Date.now(),
    clock: () => Date.now(),
  };
  try {
    await setupStep(port, port, ask, () =>
      runSetupStep({ chain: data.chain, step: data.step + 1 }, new Date(Date.now() + 1000)),
    );
  } catch (error) {
    console.error('No Shores: a setup step failed', error);
    try {
      await releaseSetup(port);
      await port.notify(
        'The No Shores setup stopped',
        `Part of the setup of r/${context.subredditName} failed, so it stopped. Run it again from the moderator ` +
          'menu: it carries on from where it stopped, and makes nothing twice.',
      );
    } catch (also) {
      console.error('No Shores: telling the moderators the setup stopped failed too', also);
    }
  }
  return {};
}

const ROUTES: Record<string, Route> = {
  '/internal/menu/setup': setupMenu,
  '/internal/form/setup': setupBuild,
  '/internal/cron/setup-step': setupStepRoute,
  '/internal/menu/strike': async (body) => ({
    showForm: { name: 'strikeForm', form: strikeForm, data: { itemId: (body as MenuItemRequest).targetId } },
  }),
  '/internal/form/strike': async (body) => {
    const port = new DevvitReddit();
    const ruleIndex = Number(picked(body, 'rule'));
    const itemId = text(body, 'itemId') ?? '';
    const ask = { moderator: context.username, itemId, ruleIndex, note: text(body, 'note'), now: Date.now() };
    return answered(await strikeItem(port, port, ask));
  },
  '/internal/menu/state': async (body) => ({
    showForm: { name: 'stateForm', form: stateForm, data: { postId: (body as MenuItemRequest).targetId } },
  }),
  '/internal/form/state': async (body) => {
    const port = new DevvitReddit();
    const state = picked(body, 'state');
    if (!STATES.includes(state as State)) return { showToast: 'Pick a state.' };
    const ask = { moderator: context.username, subreddit: context.subredditName, postId: text(body, 'postId') ?? '' };
    return answered(
      await markState(port, port, { ...ask, state: state as State, note: text(body, 'note'), now: Date.now() }),
    );
  },
  '/internal/menu/patch-notes': async () => ({ showForm: { name: 'patchNotesForm', form: patchNotesForm } }),
  '/internal/form/patch-notes': (body) => news('patchNotes', body),
  '/internal/menu/announcement': async () => ({ showForm: { name: 'announcementForm', form: announcementForm } }),
  '/internal/form/announcement': (body) => news('announcement', body),
  '/internal/triggers/install': async () => {
    await new DevvitReddit().notify(
      'No Shores is installed',
      'To set the subreddit up, open its moderator menu, the three dots beside its name, and pick **No Shores: set ' +
        'up the subreddit**. It shows everything it will make before it makes anything.',
    );
    return {};
  },
  '/internal/triggers/comment-create': async (body) => {
    const { comment, author, post } = body as unknown as OnCommentCreateRequest;
    if (!comment || !author || !post) return {};
    const port = new DevvitReddit();
    await developerReplied(port, port, {
      subreddit: context.subredditName,
      commentId: comment.id,
      author: author.name,
      flairId: author.flair?.templateId ?? '',
      postId: post.id,
      postTitle: post.title,
      url: `https://www.reddit.com${comment.permalink}`,
      now: Date.now(),
    });
    return {};
  },
  '/internal/cron/crew-call': async () => {
    if ((await settings.get<boolean>('crewCall')) !== true) return {};
    const port = new DevvitReddit();
    await postCrewCall(port, port, Date.now());
    return {};
  },
};

async function news(kind: 'patchNotes' | 'announcement', body: JsonObject): Promise<UiResponse> {
  const port = new DevvitReddit();
  const form = {
    title: text(body, 'title') ?? '',
    summary: text(body, 'summary'),
    added: text(body, 'added'),
    changed: text(body, 'changed'),
    fixed: text(body, 'fixed'),
    known: text(body, 'known'),
    text: text(body, 'text'),
  };
  const ask = { moderator: context.username, subreddit: context.subredditName, kind, form, now: Date.now() };
  return answered(await postNews(port, port, ask));
}

async function readBody(request: IncomingMessage): Promise<JsonObject> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  if (!chunks.length) return {};
  const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as JsonObject) : {};
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  const route = request.method === 'POST' ? ROUTES[(request.url ?? '').split('?')[0]!] : undefined;
  let status = 200;
  let answer: UiResponse | JsonObject;
  if (!route) {
    status = 404;
    answer = { error: 'No such route.' };
  } else {
    try {
      answer = await route(await readBody(request));
    } catch (error) {
      console.error(`No Shores: ${request.url} failed`, error);
      answer = { showToast: 'That did not work. Reddit said no or did not answer; try again in a moment.' };
    }
  }
  sendJson(response, status, answer);
}

createServer(handle).listen(getServerPort());
