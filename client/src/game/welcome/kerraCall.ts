// Kerra's call, staged as a scene: once the story asks a word with her (`callScenes.ts`) and the player stands in
// Overlook's social space with nothing else said or held, she walks out of the town toward them, seen coming, never
// placed beside them, the town's murmur drawing back and the story's theme rising softly (`hearing`); framed face to
// face as after the shore (`tour.ts`, `framing.ts`, the pair's lamp), she says her scene, which for a talk is her
// greeting, then the reel, then her ask and the player's replies (`talk.ts`); the room is asked to hear the word, and
// she turns and walks back into the town. The player's keys are held from the moment she sets off until the view is
// theirs again, so no key walks them while her replies wait. Leaving the place ends it all at once.
import castJson from '../../../../content/story/cast.json' with { type: 'json' };
import story from '../../../../content/story/actOne.json' with { type: 'json' };
import { PICTURE_KEYS } from '../../cinema/plates/pictures/pictures.ts';
import { type Reel, reelsOf } from '../../cinema/plates/reel.ts';
import { Screen } from '../../cinema/screen.ts';
import type { Gpu } from '../../gpu.ts';
import { ASKS, type GearAsk, type GearState } from '../../network/gearMessages.ts';
import type { CardAt, Cards } from '../../player/cards.ts';
import { IDLE, type InputFrame } from '../../player/input.ts';
import type { Block } from '../../rules/movementRules.ts';
import type { LampPlace } from '../../sky/lamps.ts';
import { type Cast, type Line, castOf, scenesOf } from '../../speech/cast.ts';
import { DialogueBox } from '../../speech/dialogue.ts';
import { movesOnByItself } from '../../speech/pace.ts';
import { type PlayReel, type Talk, playTalk, talksOf } from '../../speech/talk.ts';
import type { Stack } from '../../ui/stack.ts';
import type { Hearing } from '../audio/music/directorLaw.ts';
import type { Shot } from '../camera.ts';
import { askedKey } from '../controls.ts';
import { continueCap } from '../hudParts.ts';
import { endWalk, walking } from '../characters/storyWalk.ts';
import { FIRST_NODE } from '../nodes.ts';
import { type Actor, actorCards } from '../prologue/actors.ts';
import { inSight } from '../prologue/epilogue.ts';
import { hushed, sung } from '../prologue/music.ts';
import { STRANGER_DRESS, STRANGER_ID } from '../prologue/shore.ts';
import { COUNTERS } from '../quests/questBook.ts';
import { ReelPlayer } from '../reels/reelPlayer.ts';
import { worldOutput } from '../uiSounds.ts';
import { CALLER, callDue } from './callScenes.ts';
import { lineClear, pairLamp } from './framing.ts';
import { StrangerWelcome } from './tour.ts';

/** How far off she sets out toward the player, and how far before them she stops, metres. */
export const COME_M = 11;
/** The introduction's reel, played alone on a walk of the Test Room's (`storyWalk.ts`). */
export const INTRODUCTION = 'expanse';
export const SPOT_M = 2.2;
/** Her pace, as the stranger's after the shore. */
const WALK_M_S = 1.3;
/** How far her floor, and every step of her way, may stand from the player's and still be theirs, metres. */
const SAME_FLOOR_M = 1;
/** How high the line between two heads is drawn over their feet, metres. */
const HEAD_UP_M = 1.4;
/** How long she walks back before she is let go even in sight, seconds. */
const LET_GO_S = 40;
/** The ways she may come from, turned from the town's middle, radians: the middle's own first. */
const TURNS = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI];

/** What she speaks with: a scene said (a talk's whole, its reel and replies), resolved once said; Continue moving her
 *  words on; a frame of the reel, held Continue skipping it; the reel drawn over the finished picture while it plays;
 *  and her words hushed as the place is left. */
export interface CallVoice {
  say(scene: string): Promise<void>;
  /** Plays a reel on its own, its promise kept once it has fallen back into the view. */
  reel?(key: string): Promise<void>;
  advance(): void;
  frame(seconds: number, skip: boolean): void;
  readonly after:
    ((encoder: GPUCommandEncoder, view: GPUTextureView, size: { width: number; height: number }) => void) | undefined;
  hush(): void;
  /** Whether a reel holds the view, its fades into it and out of it included. */
  readonly reeling: boolean;
  /** Whether the view is fading back in from a reel: the town is heard again, the keys still held. */
  readonly back: boolean;
  /** Plays the reel that follows `scene`, once that scene is said, where a reel does. */
  follow(scene: string): void;
}

/** Where the player stands as she comes: the place, the floor a figure stands on, the solids the lines must clear, this
 *  room's word on the player's gear and how an ask reaches it; whether a menu is open, the ground's height (negative
 *  over water, null where unknown), the town's middle, whether anything else is said or fought (`quiet`), the lamps of
 *  the scene, and whether Space is held. */
export interface CallHere {
  readonly node: { readonly kind: string; readonly id?: string };
  readonly floor: (x: number, y: number) => number;
  readonly blocks: readonly Block[];
  readonly gear: GearState | null;
  readonly ask: (asked: GearAsk) => void;
  readonly held?: boolean;
  readonly ground?: (x: number, y: number) => number | null;
  readonly centre?: readonly [number, number];
  readonly quiet?: boolean;
  readonly light?: (lamps: readonly LampPlace[]) => void;
  readonly skip?: boolean;
}

type You = { readonly x: number; readonly y: number; readonly z: number; readonly facing: number };
type Standing = { x: number; y: number; z: number; facing: number };
type Point2 = readonly [number, number];

/** The bearing from one point to another, as a figure's facing is measured. */
const bearing = (from: Point2, to: Point2): number => Math.atan2(to[0] - from[0], from[1] - to[1]);

export class KerraCall {
  private phase: 'idle' | 'coming' | 'speaking' | 'going' = 'idle';
  /** Where she stands, and where her way runs: from where she set out to the spot before the player, and back. */
  private her: Standing | null = null;
  private way: { readonly from: Point2; readonly spot: Point2 } | null = null;
  private welcome: StrangerWelcome | null = null;
  /** The words asked heard in this page, by quest and task, so each is said once. */
  private readonly asked = new Set<string>();
  /** A word said while the room was out of reach (no gear of its word), asked of it once a frame has its gear again. */
  private owed: string | null = null;
  /** The story whose word she said on this visit: a later story's first waits for the player's next visit. */
  private saidOf: string | null = null;
  /** The bearing to turn the player to, until the frame takes it. */
  private turn: number | null = null;
  /** Seconds since she set off back into the town. */
  private going = 0;
  private walking = false;
  /** Whether the introduction alone has been played, on a walk of the Test Room's. */
  private alone = false;
  private light: ((lamps: readonly LampPlace[]) => void) | null = null;
  private lit = false;
  private you: You = { x: 0, y: 0, z: 0, facing: 0 };
  private readonly voice: CallVoice;
  private readonly cards: (actor: Actor, eye: readonly [number, number, number], clock: number) => CardAt[];

  constructor(voice: CallVoice, cards: KerraCall['cards']) {
    [this.voice, this.cards] = [voice, cards];
  }

  /** A frame on foot in `here`, `veiled` while the arrival's veil is still up: her card for the eye, nothing while she
   *  is not about. */
  frame(
    shot: Shot,
    viewport: { readonly width: number; readonly height: number },
    seconds: number,
    clock: number,
    you: You,
    veiled: boolean,
    here: CallHere,
  ): CardAt[] {
    this.you = you;
    this.pay(here);
    // A menu or map over the view holds her words and her reel where they stand.
    this.voice.frame(here.held ? 0 : seconds, !here.held && (here.skip ?? false));
    if (this.phase === 'idle' && !veiled) this.begin(you, here);
    const her = this.her;
    if (!her) return [];
    this.walking = false;
    if (this.phase === 'coming') this.come(her, seconds, here);
    else if (this.phase === 'going' && this.goOff(her, shot, viewport, seconds, here)) return [];
    const lamps = this.phase === 'speaking' ? [pairLamp(her, you)] : [];
    if (lamps.length > 0 || this.lit) here.light?.(lamps);
    [this.lit, this.light] = [lamps.length > 0, here.light ?? null];
    return this.cards(
      { id: STRANGER_ID, dress: STRANGER_DRESS, anim: this.walking ? 'walk' : 'idle', ...her },
      shot.eye,
      clock,
    );
  }

  /** She sets out toward the player once her word is due here, nothing else holding the view, from a way she can walk
   *  in their sight: the player turned to see her come. */
  private begin(you: You, here: CallHere): void {
    // The introduction alone, launched from the Test Room: its reel at once wherever the player stands, with no way
    // to Overlook first, and the walk done as it ends.
    if (walking()?.reelOnly) {
      if (!this.alone && !here.held && this.voice.reel) {
        this.alone = true;
        void this.voice.reel(INTRODUCTION).then(endWalk);
      }
      return;
    }
    const due = callDue(here.gear);
    // A reel holding the view (Thule's orders, after Hask's fall said here) is something said too.
    const quiet = here.quiet !== false && !here.held && !this.voice.reeling;
    const rested = this.saidOf === null || this.saidOf === due?.quest;
    const said = this.asked.has(due?.key ?? '') || this.owed === due?.key || !rested;
    if (!due || !quiet || said || here.node.id !== FIRST_NODE || here.node.kind !== 'social') return;
    const way = this.wayIn(you, here);
    if (!way) return;
    const z = this.standOn(way.from[0], way.from[1], here) ?? you.z;
    this.her = { x: way.from[0], y: way.from[1], z, facing: bearing(way.from, [you.x, you.y]) };
    [this.way, this.phase, this.turn] = [way, 'coming', bearing([you.x, you.y], way.from)];
    this.welcome = new StrangerWelcome(
      here.blocks,
      {
        play: (scene) => this.voice.say(scene),
        heard: () => {
          [this.owed, this.saidOf] = [due.key, due.quest];
          [this.phase, this.going] = ['going', 0];
        },
        faces: () => {
          const stood = this.her;
          if (!stood || this.phase !== 'speaking') return null;
          this.turn = bearing([this.you.x, this.you.y], [stood.x, stood.y]);
          return { stranger: [stood.x, stood.y, stood.z], player: [this.you.x, this.you.y, this.you.z] };
        },
      },
      [{ scene: due.scene }],
    );
  }

  /** Her word, once said, asked heard of the room through this frame's link to it: only while the room's word on the
   *  gear is here, as an ask sent while the socket rejoins reaches no one. */
  private pay(here: CallHere): void {
    if (this.owed === null || !here.gear) return;
    this.asked.add(this.owed);
    this.owed = null;
    here.ask({ kind: ASKS.speakWith, column: COUNTERS[CALLER] ?? 0 });
  }

  /** A step of her way to the spot before the player; there, she faces them and her words begin. */
  private come(her: Standing, seconds: number, here: CallHere): void {
    const spot = this.way?.spot;
    if (!spot) return;
    if (this.step(her, spot, seconds, here)) return;
    her.facing = bearing([her.x, her.y], [this.you.x, this.you.y]);
    // Come while something else began to be said, she waits before them until it is.
    if (here.quiet === false || here.held || this.voice.reeling) return;
    this.phase = 'speaking';
    void this.welcome?.run();
  }

  /** A step of her way back into the town; true once she is let go: out of the player's sight, or walking too long. */
  private goOff(
    her: Standing,
    shot: Shot,
    viewport: { readonly width: number; readonly height: number },
    seconds: number,
    here: CallHere,
  ): boolean {
    this.going += seconds;
    const past = this.way && here.centre ? here.centre : this.way?.from;
    if (past) this.step(her, past, seconds, here);
    // Let go only once the view is the player's again, so the flight back never loses her mid-turn.
    const flying = this.welcome?.holding ?? false;
    if (!flying && (this.going >= LET_GO_S || !inSight(shot, viewport, her))) {
      this.letGo();
      return true;
    }
    return false;
  }

  /** A step toward `to` at her pace, on dry ground of the player's floor only; false once there or stopped. */
  private step(her: Standing, to: Point2, seconds: number, here: CallHere): boolean {
    const far = Math.hypot(to[0] - her.x, to[1] - her.y);
    if (far <= 1e-6) return false;
    const share = Math.min(far, WALK_M_S * seconds) / far;
    const [x, y] = [her.x + (to[0] - her.x) * share, her.y + (to[1] - her.y) * share];
    // Ground not yet known there keeps her height: only water stops her short.
    const ground = this.standOn(x, y, here) ?? her.z;
    if (ground < 0) return false;
    Object.assign(her, { x, y, z: ground, facing: bearing([her.x, her.y], to) });
    this.walking = true;
    return true;
  }

  /** The way she comes: from `COME_M` off, the town's middle's way first, to `SPOT_M` before the player, the whole of
   *  it dry ground on the player's floor and every point of it in clear sight of them; none where no way is. */
  private wayIn(you: You, here: CallHere): { from: Point2; spot: Point2 } | null {
    const toward = here.centre ? bearing([you.x, you.y], here.centre) : you.facing;
    const clear = lineClear(here.blocks);
    const head = (x: number, y: number, z: number) => [x, y, z + HEAD_UP_M] as const;
    const eyes = head(you.x, you.y, you.z);
    for (const turn of TURNS) {
      const [east, south] = [Math.sin(toward + turn), -Math.cos(toward + turn)];
      const along = (metres: number): Point2 => [you.x + east * metres, you.y + south * metres];
      let fits = true;
      // A metre at a time from the spot, the last sample her very start.
      for (let metres = SPOT_M; fits && metres < COME_M + 1; metres += 1) {
        const [x, y] = along(Math.min(metres, COME_M));
        const ground = this.standOn(x, y, here);
        fits =
          ground !== null && ground >= 0 && Math.abs(ground - you.z) <= SAME_FLOOR_M && clear(eyes, head(x, y, ground));
      }
      if (fits) return { from: along(COME_M), spot: along(SPOT_M) };
    }
    return null;
  }

  /** The height she stands at over a point: the floor there over dry ground; water or unknown as the ground says. */
  private standOn(x: number, y: number, here: CallHere): number | null {
    const ground = here.ground ? here.ground(x, y) : 0;
    return ground === null || ground < 0 ? ground : here.floor(x, y);
  }

  private letGo(): void {
    if (this.lit) this.light?.([]);
    this.welcome?.end();
    [this.phase, this.her, this.way, this.welcome, this.lit] = ['idle', null, null, null, false];
  }

  /** The view this frame, the player's own being `own`: theirs while she comes, the pair's while she speaks, eased back
   *  as she goes. */
  shot(own: Shot, seconds: number): Shot {
    return this.phase === 'speaking' || this.phase === 'going' ? (this.welcome?.shot(own, seconds) ?? own) : own;
  }

  /** The framing's shot last shown while she speaks, for the figures to be drawn for its eye; null in the player's own
   *  view. */
  get seen(): Shot | null {
    return this.phase !== 'coming' && this.holding ? (this.welcome?.last ?? null) : null;
  }

  /** Whether the player's keys are held: from the moment she sets off until the view is theirs again, and while a
   *  reel holds the view. */
  get holding(): boolean {
    return this.phase === 'coming' || (this.welcome?.holding ?? false) || this.voice.reeling;
  }

  /** Whether the quests' scenes wait their turn: while her words or a reel hold the view, but never as she walks in,
   *  so a scene begun then is said and she waits before the player until it ends (`come`). */
  get roadsHeld(): boolean {
    return this.voice.reeling || (this.phase !== 'coming' && this.holding);
  }

  /** A scene of the quests was said where the player stands, `inRun` whether that is a story mission's run: there the
   *  reel that follows it plays, if one does (Thule's orders, as they are taken from Bailiff Hask). A scene the run was
   *  left before it was said (its queue goes with the player) brings no reel where they stand now. */
  afterScene(scene: string, inRun: boolean): void {
    if (inRun) this.voice.follow(scene);
  }

  /** The keys the player's own play hears of those pressed: none while she comes and speaks. */
  heard(controls: InputFrame): InputFrame {
    return this.holding ? IDLE : controls;
  }

  /** Continue pressed under Auto while she speaks: her words move on a line. */
  press(): void {
    if (this.holding) this.voice.advance();
  }

  /** The bearing to turn the player's own view to, once: toward her as she sets out, and as she is framed. */
  takeTurn(): number | null {
    const turn = this.turn;
    this.turn = null;
    return turn;
  }

  /** What the music hears while she comes and speaks: the story's theme, quietly, over the town's own. */
  hearing(): Hearing | null {
    const about = this.phase === 'coming' || this.phase === 'speaking' || (this.welcome?.holding ?? false);
    // The town's sound comes back as the view fades back in; a reel's silence leaves a held sting to fade.
    return this.voice.reeling && !this.voice.back ? hushed(false, true) : about ? sung('theme', 'tension') : null;
  }

  /** The town's folk heard of `folk`: all while she is not about; every other one, drawn back, while she comes and
   *  speaks; none while her reel holds the view, coming back as it gives the view back. */
  folkHeard<Folk>(folk: readonly Folk[]): readonly Folk[] {
    if (this.voice.reeling && !this.voice.back) return [];
    return this.phase === 'coming' || this.phase === 'speaking' ? folk.filter((_folk, nth) => nth % 2 === 0) : folk;
  }

  /** The reel drawn over the finished picture while one plays. */
  get after(): CallVoice['after'] {
    return this.voice.after;
  }

  /** The place is left: she goes at once, her words hushed, and a word not yet heard may be said again on return. */
  leave(): void {
    // A reel that follows a scene plays while she is not about: it goes with the place too.
    if (this.phase !== 'idle' || this.voice.reeling) this.voice.hush();
    this.letGo();
    this.asked.clear();
    [this.owed, this.saidOf] = [null, null];
  }
}

/** The reel that plays once `scene` is said, by its key; null for none. */
export const reelAfter = (reels: Readonly<Record<string, Reel>>, scene: string): string | null =>
  Object.entries(reels).find(([, reel]) => reel.after === scene)?.[0] ?? null;

/** What she says a scene with: a talk's greeting (its own scene), its reel, its ask and the replies; another scene's
 *  lines alone. Each line waits for a press, unless it moves on by itself under Auto. `stop` ends a scene being said
 *  where it stands, nothing more of it said, as the place is left. */
export function callSay(parts: {
  readonly box: Pick<DialogueBox, 'play' | 'choose'>;
  readonly cast: Cast;
  readonly scenes: Readonly<Record<string, readonly Line[]>>;
  readonly talks: Readonly<Record<string, Talk>>;
  readonly playReel: PlayReel;
  readonly auto?: () => boolean;
  /** The reels, for a scene said over one. */
  readonly reels?: Readonly<Record<string, Reel>>;
}): { readonly say: (scene: string) => Promise<void>; readonly stop: () => void } {
  const { box, cast, scenes, talks, playReel } = parts;
  let said = 0;
  const say = async (scene: string) => {
    const mine = said;
    const options = { auto: parts.auto?.() ?? movesOnByItself(false) };
    // A scene said over a reel (Kerra reading Thule's orders) is typed and heard under its plate.
    const over = Object.entries(parts.reels ?? {}).find(([, reel]) => reel.over === scene)?.[0];
    const lines = scenes[scene] ?? [];
    if (over && lines.length > 0)
      return playReel(
        over,
        lines.map((line) => line.say),
      );
    await box.play(scenes[scene] ?? [], cast, options);
    const talk = talks[scene];
    if (!talk || mine !== said) return;
    // Stopped mid-talk, its reel's end lists no replies: a pick of none ends it.
    const held = {
      play: (...args: Parameters<DialogueBox['play']>) => (mine === said ? box.play(...args) : Promise.resolve()),
      choose: (...args: Parameters<DialogueBox['choose']>) =>
        mine === said ? box.choose(...args) : Promise.resolve(null),
    };
    await playTalk(talk, held as DialogueBox, cast, scenes, playReel, options);
  };
  return { say, stop: () => void (said += 1) };
}

/** Kerra's call on the game's page: her words in a dialogue box of their own, the story's reels on the GPU over the
 *  view, her figure drawn by `forge`. */
export function callOn(parts: {
  readonly gpu: Gpu;
  readonly canvas: HTMLCanvasElement;
  readonly stack: Stack;
  readonly forge: Cards;
}): KerraCall {
  const { gpu, canvas, stack, forge } = parts;
  const cast = castOf(castJson);
  const scenes = scenesOf(story, cast);
  const box = new DialogueBox(stack, worldOutput, continueCap);
  const shown = reelsOf(story, PICTURE_KEYS);
  const reels = new ReelPlayer({
    ...{ gpu, stack, cast, soundOut: worldOutput },
    screen: new Screen(stack, canvas),
    reels: shown,
    viewSize: () => ({ width: canvas.width, height: canvas.height }),
    // The skip is held on Continue (`gameFrame.ts`): its key as bound now, or the pad's button.
    skipKey: () => askedKey('continue'),
  });
  const talks = talksOf(story, scenes);
  const { say, stop } = callSay({ box, cast, scenes, talks, playReel: reels.playReel, reels: shown });
  const voice: CallVoice = {
    say,
    advance: () => box.advance(),
    frame: (seconds, skip) => {
      box.frame(seconds);
      reels.frame(seconds, skip);
    },
    get after() {
      return reels.after;
    },
    hush: () => {
      stop();
      box.skip();
      reels.stop();
    },
    follow: (scene) => {
      const following = reelAfter(shown, scene);
      if (following) void reels.playReel(following);
    },
    reel: (key) => reels.playReel(key),
    get reeling() {
      return reels.stage !== null;
    },
    get back() {
      return reels.stage === 'back';
    },
  };
  return new KerraCall(voice, (actor, eye, clock) => actorCards([actor], forge, eye, clock));
}
