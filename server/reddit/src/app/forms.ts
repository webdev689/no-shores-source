// The forms a moderator fills from the app's menu items, each named as `devvit.json` maps it to its endpoint.

import type { Form } from '@devvit/web/shared';

import { flairText, RULES, STATES } from '../law/words.ts';

export function setupForm(subreddit: string, plan: readonly string[]): Form {
  return {
    title: `Set up r/${subreddit} for No Shores`,
    description: 'Nothing changes until you press Build. Parts already there are kept, never changed.',
    acceptLabel: 'Build',
    fields: [
      {
        type: 'paragraph',
        name: 'plan',
        label: 'What the setup does',
        defaultValue: plan.join('\n') || 'Nothing: every part is already there.',
        disabled: true,
      },
    ],
  };
}

export const strikeForm: Form = {
  title: 'Remove for a rule',
  description: 'Its author is told the rule and gets a strike. A third in 30 days bans for a day, a fifth for a week.',
  acceptLabel: 'Remove',
  fields: [
    {
      type: 'select',
      name: 'rule',
      label: 'The rule it breaks',
      required: true,
      options: RULES.map((rule, index) => ({ label: `${index + 1}. ${rule.name}`, value: String(index) })),
    },
    { type: 'paragraph', name: 'note', label: 'A note for its author (optional)' },
  ],
};

export const stateForm: Form = {
  title: 'Mark its state',
  description: 'Sets its flair and the card pinned at its top. Known issues and planned ideas join their boards.',
  acceptLabel: 'Mark',
  fields: [
    {
      type: 'select',
      name: 'state',
      label: 'State',
      required: true,
      options: STATES.map((state) => ({ label: flairText(state), value: state })),
    },
    { type: 'paragraph', name: 'note', label: 'A note, such as when the fix arrives (optional)' },
  ],
};

export const patchNotesForm: Form = {
  title: 'Post patch notes',
  description: 'Posted as the moderators, flaired Patch Notes and pinned in place of the last patch notes.',
  acceptLabel: 'Post',
  fields: [
    { type: 'string', name: 'title', label: 'Title, such as the update and its name', required: true },
    { type: 'paragraph', name: 'summary', label: 'One line on what the update is about' },
    { type: 'paragraph', name: 'added', label: 'New, one a line' },
    { type: 'paragraph', name: 'changed', label: 'Changed, one a line' },
    { type: 'paragraph', name: 'fixed', label: 'Fixed, one a line' },
    { type: 'paragraph', name: 'known', label: 'Known issues, one a line' },
  ],
};

export const announcementForm: Form = {
  title: 'Post an announcement',
  description: 'Posted as the moderators, flaired Announcement and pinned in place of the last announcement.',
  acceptLabel: 'Post',
  fields: [
    { type: 'string', name: 'title', label: 'Headline', required: true },
    { type: 'paragraph', name: 'text', label: 'Two or three sentences', required: true },
  ],
};
