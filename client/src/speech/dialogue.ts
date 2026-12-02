// The dialogue box, bottom centre in the Enhanced Plus kit: the speaker's name, in their own colour, over their
// words, typed as they are heard. A speaker with no name is a voice from nowhere, its words alone in the middle of the
// screen. Drawn by the game as a layer of its interface under every other, so the HUD, the menu and every window stand
// over the words; a screen reader hears each line once it is typed whole. Once a line is typed and waits for a press, a
// small prompt to continue stands in the box, naming the key or button bound to it. A talk's last line may list the
// player's replies under it instead (`replies.ts`), which Continue picks from as the arrows move it. The pacing is the
// conversation's (conversation.ts); this file shows it, sounds it, and hands it the press that moves it on.
import { TONES } from '../plus/tones.ts';
import { announce } from '../ui/announce.ts';
import type { Child, Node, Span } from '../ui/node.ts';
import { colourOf } from '../ui/quads.ts';
import type { Stack } from '../ui/stack.ts';
import type { Interface } from '../ui/ui.ts';
import type { Cast, Line } from './cast.ts';
import { Conversation } from './conversation.ts';
import { type Reply, repliesHeard, repliesNode, replyId, replyKey } from './replies.ts';
import { speakSyllable } from './voice.ts';

/** Where speech is heard: the game's world sound, or null while sound sleeps or is silenced, when words still show. */
export type VoiceOut = () => { readonly audio: AudioContext; readonly out: AudioNode } | null;

/** The fight's vitals take the bottom left up to 354 px across, so the box keeps to the middle, clear of them on both
 *  sides, and stands over the sea bar at the screen's foot. */
const CLEAR_OF_VITALS_PX = 380;
const BOX_WIDTH_PX = 660;
const BOX_LEAST_PX = 330;
const BOX_FOOT_PX = 104;
/** A view shorter than this, CSS px (a phone held sideways), lays the box wide at its foot. */
const SHORT_PX = 480;
/** Words still to be typed: laid, so the typed words never reflow, but not seen. */
const UNSEEN = 'rgba(0,0,0,0)';

/** The words typed so far, then the rest of the line laid out unseen. */
export const typedSpans = (visible: string, hidden: string): Span[] => [
  { words: visible },
  { words: hidden, colour: UNSEEN },
];

/** The kit's header band under the speaker's name: a faint lit ground, a lit line along its top and an outline along
 *  its foot. */
const HEADER: Partial<Node> = {
  fill: 'rgba(255,255,255,0.035)',
  draw: (ui, box, scale, clip, fade) => {
    for (const [y, css] of [
      [box.y, 'rgba(255,255,255,0.05)'],
      [box.y + box.height - scale, TONES.outline],
    ] as const) {
      const [red, green, blue, alpha] = colourOf(css);
      ui.quads.add({ x: box.x, y, width: box.width, height: scale }, [red, green, blue, alpha * fade], clip);
    }
  },
};

/** The boxes shown now, which the HUD gives way to while any stands. */
const shownBoxes = new Set<DialogueBox>();

/** Whether a dialogue box holds the screen: a named speaker's words are up. */
export const speaking = (): boolean => shownBoxes.size > 0;

/** Every box on the page, any of which may hold a line waiting for a press. */
const liveBoxes = new Set<DialogueBox>();

/** Whether a line of a box is moved on by a press now: while it types or stands typed, the press is its alone. */
export const dialogueWaits = (): boolean => [...liveBoxes].some((box) => box.takesPresses);

/** The press that moves a line on: typed whole, or the next begun, in the first box whose line takes it. */
export function continueDialogue(): void {
  [...liveBoxes].find((box) => box.takesPresses)?.advance();
}

/** Whether a box lists the player's replies now, which the pointer picks among and the keys and the pad walk. */
export const dialogueChoosing = (): boolean => [...liveBoxes].some((box) => box.choosing);

/** A key heard while a box lists replies (arrows, W and S, 1 to 4): theirs, true, where it moved or picked one. */
export const chooseReplyBy = (key: string): boolean => [...liveBoxes].some((box) => box.key(key));

/** The prompt to continue under a typed line that waits: the cap of the key or button bound to it, then its word. */
const promptNode = (cap: Child): Node => ({
  gap: 8,
  alignY: 'center',
  children: [cap, { text: { words: 'Continue', colour: TONES.wordDim, edge: 'shadow', edgeColour: TONES.outline } }],
});

/** The box for `name`'s words, their name in `colour` (the kit's brass for none), or the voice from nowhere's words
 *  alone for a speaker with no name, in a view `width` wide (on a phone, its safe area's); `prompt`, the key's cap,
 *  once the line waits for it: at the right of the name's band, or under the voice from nowhere's words, as faint as
 *  they are; `below`, the player's replies (`replies.ts`), under the words; `short` on a short view. */
export function dialogueNode(
  name: string,
  words: readonly Span[],
  width: number,
  colour: string | null = null,
  prompt: Child = null,
  below: Child = null,
  short = false,
): Node {
  if (name === '')
    return {
      width: Math.min(BOX_WIDTH_PX, width - 44),
      direction: 'column',
      alignX: 'center',
      gap: 10,
      opacity: 0.7,
      float: { to: 'safe', anchor: [0.5, 0.5], at: [0.5, 0.5] },
      children: [
        {
          width: 'grow',
          text: { words, size: 2, leading: 33, colour: TONES.wordDim, edge: 'halo', align: 'center' },
        },
        below,
        prompt && promptNode(prompt),
      ],
    };
  return {
    role: 'window',
    direction: 'column',
    padding: 2,
    // On a short view (a phone held sideways) it takes the view's width and stands at its foot, so its words and
    // replies keep in sight.
    width: short
      ? Math.min(BOX_WIDTH_PX, width - 32)
      : Math.max(BOX_LEAST_PX, Math.min(BOX_WIDTH_PX, width - 2 * CLEAR_OF_VITALS_PX)),
    float: { to: 'safe', anchor: [0.5, 1], at: [0.5, 1], y: short ? -8 : -BOX_FOOT_PX },
    children: [
      {
        ...HEADER,
        width: 'grow',
        padding: [4, 22, 3, 22],
        alignY: 'center',
        children: [
          {
            width: 'grow',
            text: {
              words: name,
              size: 2,
              leading: 33,
              colour: colour ?? TONES.brassHi,
              edge: 'shadow',
              edgeColour: TONES.outline,
            },
          },
          prompt && promptNode(prompt),
        ],
      },
      {
        width: 'grow',
        padding: [11, 22, 15, 22],
        minHeight: 66,
        children: [{ width: 'grow', text: { words, size: 2, leading: 33, edge: 'shadow', edgeColour: TONES.outline } }],
      },
      below,
    ],
  };
}

export class DialogueBox {
  private readonly voiceOut: VoiceOut;
  private readonly removeLayer: () => void;
  private talk: Conversation | null = null;
  private cast: Cast | null = null;
  private shownIndex = -1;
  /** Who speaks the line shown, "" for a voice from nowhere, and the colour their name is shown in. */
  private name = '';
  private colour: string | null = null;
  private told = '';
  private onLine: ((line: Line, index: number) => void) | undefined;
  private resolve: (() => void) | null = null;
  /** The player's replies listed under the last line, the one chosen, what hears the pick, and the row the pointer
   *  was last over, so a pointer at rest leaves the keys' choice be. */
  private replies: readonly Reply[] = [];
  private focus = 0;
  private onPick: ((index: number) => void) | null = null;
  /** Whether the replies show their numbers: not on a phone, as the box was last laid. */
  private numbered = true;
  private pointerWas: string | undefined = undefined;
  /** The cap of the key or button that moves a line on, as the player last played, for the prompt. */
  private readonly promptCap: () => Child;

  constructor(stack: Stack, voiceOut: VoiceOut, promptCap: () => Child = () => null) {
    this.voiceOut = voiceOut;
    this.promptCap = promptCap;
    // Under every layer, so all the game's interface laid before or after the story's stands over the words.
    this.removeLayer = stack.under((ui) => this.node(ui));
    liveBoxes.add(this);
  }

  /** Whether its line is moved on by a press, which is then its alone (`dialogueWaits`). */
  get takesPresses(): boolean {
    return this.talk?.takesPresses ?? false;
  }

  /** Plays the lines in turn; resolves once the last has been read. `auto` advances by itself after each line has
   *  been typed and held (under Auto, and in a fight: `pace.ts`); otherwise `advance()` moves on, and a typed line
   *  shows the prompt to continue. A speaker whose name is "" is a voice from nowhere: no box, the words alone,
   *  centred, faint. */
  play(
    lines: readonly Line[],
    cast: Cast,
    options: { auto?: boolean; onLine?: (line: Line, index: number) => void } = {},
  ): Promise<void> {
    return this.start(lines, cast, options, [], null);
  }

  /** Plays the lines as `play` does, then lists `replies` under the last once it is typed, as it waits under either
   *  pace; resolves with the reply the player picks, or null if the box was skipped first. */
  choose(
    lines: readonly Line[],
    cast: Cast,
    replies: readonly Reply[],
    options: { auto?: boolean; onLine?: (line: Line, index: number) => void } = {},
  ): Promise<number | null> {
    let picked: number | null = null;
    return this.start(lines, cast, options, replies, (index) => (picked = index)).then(() => picked);
  }

  private start(
    lines: readonly Line[],
    cast: Cast,
    options: { auto?: boolean; onLine?: (line: Line, index: number) => void },
    replies: readonly Reply[],
    onPick: ((index: number) => void) | null,
  ): Promise<void> {
    this.skip();
    this.talk = new Conversation(lines, cast, options.auto ?? false, replies.length > 0);
    this.cast = cast;
    this.onLine = options.onLine;
    this.shownIndex = -1;
    this.replies = replies;
    this.focus = Math.max(
      0,
      replies.findIndex((reply) => !reply.asked),
    );
    this.onPick = onPick;
    const done = new Promise<void>((resolve) => (this.resolve = resolve));
    this.show();
    return done;
  }

  /** Whether the player's replies are listed now, waiting for a pick. */
  get choosing(): boolean {
    return this.talk?.choosing ?? false;
  }

  /** A key while the replies are listed: the arrows or W and S move the choice, a number picks; true where it was
   *  theirs. */
  key(key: string): boolean {
    const does = this.choosing ? replyKey(key, this.replies.length) : null;
    if (!does) return false;
    if ('pick' in does) this.pick(does.pick);
    else {
      this.focus = Math.min(this.replies.length - 1, Math.max(0, this.focus + does.move));
      announce(this.replies[this.focus]?.say ?? '');
    }
    return true;
  }

  /** The player picks reply `index`: the box ends, its promise answering it. */
  private pick(index: number): void {
    const onPick = this.onPick;
    this.onPick = null;
    onPick?.(index);
    this.skip();
  }

  /** A fight begun while its lines are said: from now they move on by themselves and take no press, but for replies
   *  listed, which wait for their pick. */
  fightBegins(): void {
    this.talk?.fightBegins();
    this.show();
  }

  /** A press: finishes the typing, or moves to the next line. */
  advance(): void {
    if (this.choosing) return this.pick(this.focus);
    this.talk?.advance();
    this.show();
  }

  /** Ends at once, the promise resolved. */
  skip(): void {
    this.talk = null;
    this.told = '';
    this.replies = [];
    this.onPick = null;
    this.pointerWas = undefined;
    shownBoxes.delete(this);
    const resolve = this.resolve;
    this.resolve = null;
    resolve?.();
  }

  /** Ends at once and takes the box and the voice from nowhere away. */
  remove(): void {
    this.skip();
    this.removeLayer();
    liveBoxes.delete(this);
  }

  /** The typewriter and its voice. */
  frame(seconds: number): void {
    const talk = this.talk;
    if (!talk) return;
    if (talk.step(seconds) && talk.voice) {
      const sound = this.voiceOut();
      if (sound) speakSyllable(sound.audio, sound.out, talk.voice, { emphasis: talk.emphasis });
    }
    this.show();
  }

  /** The box this frame, or nothing between lines. */
  node(ui: Interface): Child {
    const talk = this.talk;
    if (!talk?.line) return null;
    const choosing = talk.choosing;
    // Only a pointer that moves chooses, so one at rest leaves the choice on the first not yet asked.
    const where = ui.pointerAt;
    const pointer = where ? `${where.x},${where.y}` : '';
    const moved = this.pointerWas !== undefined && pointer !== this.pointerWas;
    this.pointerWas = pointer;
    if (choosing) {
      const over = this.replies.findIndex((_reply, index) => ui.hovered(replyId(index)));
      if (over >= 0 && moved) this.focus = over;
      const clicked = this.replies.findIndex((_reply, index) => ui.clicked(replyId(index)));
      if (clicked >= 0) {
        this.pick(clicked);
        return null;
      }
    }
    const words = typedSpans(talk.typing.visible, talk.typing.hidden);
    const prompt = talk.waits && !choosing ? this.promptCap() : null;
    this.numbered = ui.thumbs === 0;
    const below = choosing && repliesNode(this.replies, this.focus, this.numbered);
    // Laid inside a phone's safe area (`Float.to: 'safe'`), as wide as it lets.
    const width = ui.size.width - ui.safe.left - ui.safe.right;
    const box = dialogueNode(this.name, words, width, this.colour, prompt, below, ui.size.height < SHORT_PX);
    // Listing replies, the box takes the pointer, so a click on it never falls through to the world.
    return { width: 'grow', height: 'grow', through: !choosing, children: [box] };
  }

  /** Brings the box up to the conversation: a new line's speaker, the line told once typed whole, or the end. */
  private show(): void {
    const talk = this.talk;
    if (!talk || !this.cast) return;
    const line = talk.line;
    if (!line) {
      this.skip();
      return;
    }
    if (talk.index !== this.shownIndex) {
      this.shownIndex = talk.index;
      ({ name: this.name, colour: this.colour } = this.cast.speakers[line.who]);
      if (this.name === '') shownBoxes.delete(this);
      else shownBoxes.add(this);
      this.onLine?.(line, talk.index);
      // The caller may have played or skipped from inside onLine: the box is then theirs, not this line's.
      if (this.talk !== talk) return;
    }
    // Read aloud whole, not letter by letter as the words type.
    const said = talk.typing.done ? `${this.name === '' ? '' : `${this.name}: `}${talk.typing.text}` : '';
    const whole = said && talk.choosing ? `${said} ${repliesHeard(this.replies, this.numbered)}` : said;
    if (whole !== this.told) {
      this.told = whole;
      if (whole) announce(whole);
    }
  }
}
