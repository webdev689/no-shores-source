// A talk: a speaker's scene that ends in the player's replies, listed under its last line (`replies.ts`). Each reply
// is the player's choice, never a line, so it is never voiced; its answer is a scene of its own, after which the
// replies are listed again, the ones asked shown asked, until the player picks the one that ends the talk, carry on.
// What the player picks changes only what is said. A talk may first play a reel, the story's pictures, through the
// hook it is given. The dialogue check (crates/xtask) refuses all `talksOf` refuses.
import type { Cast, Line } from './cast.ts';
import type { DialogueBox } from './dialogue.ts';

/** What a reply asks: for details, to seek information, or to carry on, which ends the talk. */
export const REPLY_KINDS = ['details', 'seek', 'carry'] as const;
export type ReplyKind = (typeof REPLY_KINDS)[number];

/** How many replies a talk lists. */
const LEAST_REPLIES = 2;
const MOST_REPLIES = 4;

export interface TalkReply {
  readonly kind: ReplyKind;
  readonly say: string;
  /** The scene that answers it. */
  readonly scene: string;
  /** Whether it ends the talk: carry on, the last reply, and the only one. */
  readonly ends: boolean;
}

export interface Talk {
  /** The reel played before the talk, or null. */
  readonly reel: string | null;
  /** The scene whose last line the replies are listed under. */
  readonly ask: string;
  readonly replies: readonly TalkReply[];
}

/** Plays the reel named `key` and resolves once it has ended. */
export type PlayReel = (key: string, over?: readonly string[]) => Promise<void>;

/** The reel hook until the story's pictures are drawn: ends at once. */
export const noReel: PlayReel = () => Promise.resolve();

const objectOf = (value: unknown, what: string): Record<string, unknown> => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`${what} is not an object`);
  return value as Record<string, unknown>;
};

/** Whether `scenes` holds `name` with a line in it. */
const said = (scenes: Readonly<Record<string, readonly Line[]>>, name: string): boolean =>
  Object.hasOwn(scenes, name) && (scenes[name]?.length ?? 0) > 0;

function replyOf(value: unknown, where: string, scenes: Readonly<Record<string, readonly Line[]>>): TalkReply {
  const { kind, say, scene, ends } = objectOf(value, where);
  if (!REPLY_KINDS.includes(kind as ReplyKind)) throw new Error(`${where}: kind "${String(kind)}" is not known`);
  if (typeof say !== 'string' || say.trim() === '') throw new Error(`${where}: a reply needs words`);
  if (typeof scene !== 'string' || !said(scenes, scene)) throw new Error(`${where}: no scene "${String(scene)}"`);
  if ((kind === 'carry') !== (ends === true)) throw new Error(`${where}: only carry on ends the talk`);
  return { kind: kind as ReplyKind, say, scene, ends: ends === true };
}

/** The talks of a story file, `{ talks: { key: { reel?, ask, replies } } }`, their scenes checked against `scenes`;
 *  none where the file holds no talks. */
export function talksOf(json: unknown, scenes: Readonly<Record<string, readonly Line[]>>): Record<string, Talk> {
  const talks: Record<string, Talk> = {};
  const listed = objectOf(json, 'the story file').talks;
  for (const [key, value] of Object.entries(listed === undefined ? {} : objectOf(listed, 'the talks'))) {
    const { reel, ask, replies } = objectOf(value, `talk "${key}"`);
    if (reel !== undefined && typeof reel !== 'string') throw new Error(`talk "${key}": its reel is not a key`);
    if (typeof ask !== 'string' || !said(scenes, ask)) throw new Error(`talk "${key}": no scene "${String(ask)}"`);
    if (!Array.isArray(replies) || replies.length < LEAST_REPLIES || replies.length > MOST_REPLIES)
      throw new Error(`talk "${key}" lists ${LEAST_REPLIES} to ${MOST_REPLIES} replies`);
    const read = replies.map((reply, place) => replyOf(reply, `talk "${key}" reply ${place + 1}`, scenes));
    if (read.findIndex((reply) => reply.ends) !== read.length - 1)
      throw new Error(`talk "${key}": carry on is listed last, and only there`);
    talks[key] = { reel: reel ?? null, ask, replies: read };
  }
  return talks;
}

/** Plays `talk` in `box`: its reel through `playReel`, its asking scene, then the replies under its last line, each
 *  answer's scene with the replies again under its last, until carry on, whose scene ends it. Resolves once it has
 *  ended, or as soon as the box is taken for something else while the replies wait; the box is the talk's while the
 *  reel plays. */
export async function playTalk(
  talk: Talk,
  box: DialogueBox,
  cast: Cast,
  scenes: Readonly<Record<string, readonly Line[]>>,
  playReel: PlayReel = noReel,
  options: { auto?: boolean } = {},
): Promise<void> {
  if (talk.reel) await playReel(talk.reel);
  const asked = new Set<number>();
  let lines = scenes[talk.ask] ?? [];
  for (;;) {
    const shown = talk.replies.map((reply, index) => ({ say: reply.say, asked: asked.has(index) }));
    const picked = await box.choose(lines, cast, shown, options);
    const reply = picked === null ? undefined : talk.replies[picked];
    if (picked === null || !reply) return;
    if (reply.ends) return box.play(scenes[reply.scene] ?? [], cast, options);
    asked.add(picked);
    lines = scenes[reply.scene] ?? [];
  }
}
