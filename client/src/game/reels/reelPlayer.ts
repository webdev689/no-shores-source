// Plays a reel full screen as a scene: the view fades to black, the black holds as the reel's sound comes in while its
// plates are drawn ("loading" if they are slow), the plates show under the cinema's bars, the teller's lines typed as
// captions low in the view in the dialogue's own type and voiced in the teller's voice, each plate's own sounds under
// it and the story's song; then black again and the view fading back. Held Continue (or a held touch) skips, keeping
// the fades; a hold carried in from before the reel counts only once let go. The talk's reel hook (`PlayReel`,
// speech/talk.ts) is `playReel`. The game hands it each frame (`frame`), draws `after` over its finished picture while
// the plates show, and hands the music director `hearing()`.
import { HoldToSkip } from '../../cinema/cues.ts';
import { drawPlates, type PlateSource, PlateView } from '../../cinema/plates/plateView.ts';
import { LINE_GAP_S, type Reel, ReelClock, timeReel } from '../../cinema/plates/reel.ts';
import { type Screen, SCREEN_Z } from '../../cinema/screen.ts';
import type { Gpu } from '../../gpu.ts';
import { motionReduced } from '../../plus/kit.ts';
import { TONES } from '../../plus/tones.ts';
import type { Cast } from '../../speech/cast.ts';
import { typedSpans, type VoiceOut } from '../../speech/dialogue.ts';
import { Typing } from '../../speech/typing.ts';
import { speakSyllable } from '../../speech/voice.ts';
import { announce } from '../../ui/announce.ts';
import type { Child } from '../../ui/node.ts';
import type { Stack } from '../../ui/stack.ts';
import { wrapped } from '../../ui/text.ts';
import type { Interface } from '../../ui/ui.ts';
import type { MusicOut } from '../audio/music/director.ts';
import type { Hearing } from '../audio/music/directorLaw.ts';
import { hushed } from '../prologue/music.ts';
import { duckAmbience, musicOutput } from '../uiSounds.ts';
import { ReelSound, type ReelSoundParts } from './reelSound.ts';
import { soundPlan } from './reelSoundPlan.ts';

const CAPTION_WIDTH_PX = 900;
/** The least column a caption keeps between the skip hint and its mirror before it stands above the hint, and the
 *  room it keeps from the hint and the view's sides. */
const CAPTION_LEAST_PX = 420;
const CAPTION_GAP_PX = 16;
/** The captions' type: its size and the height of a line of it. */
const CAPTION_SIZE = 2;
const CAPTION_LEADING_PX = 33;
/** The scene round a reel, seconds, so it is entered and left as a film is, never cut to: the view fades to black
 *  (`INTO_S`), the black holds as the reel's sound comes in (`BLACK_IN_S`), and the first plate rises out of it, its
 *  pan already moving (`RISE_S`); after its last line the last plate holds (`LAST_HOLD_S`), still drifting, falls to
 *  black, the black holds (`BLACK_OUT_S`), and the view fades back in (`BACK_IN_S`). A skip keeps every fade, each
 *  `SKIP_FADE_S` long, never a cut. */
export const INTO_S = 1.2;
export const BLACK_IN_S = 0.6;
export const RISE_S = 2.5;
export const LAST_HOLD_S = 2;
export const BLACK_OUT_S = 0.8;
export const BACK_IN_S = 1.5;
export const SKIP_FADE_S = 0.6;

/** The view that draws a reel's plates on the GPU. */
type View = Pick<PlateView, 'draw' | 'destroy'>;

export interface ReelParts {
  readonly gpu: Gpu;
  readonly stack: Stack;
  readonly screen: Pick<Screen, 'fade' | 'bars' | 'showLoading' | 'showSkip' | 'skipClear' | 'holdTouches'>;
  readonly cast: Cast;
  readonly reels: Readonly<Record<string, Reel>>;
  /** Where the teller's voice and the sea are heard; null while sound sleeps. */
  readonly soundOut: VoiceOut;
  /** The view's size now, pixels. */
  readonly viewSize: () => { width: number; height: number };
  /** How the plates are drawn and shown: `drawPlates` and a `PlateView` unless a test's own. */
  readonly draw?: (reel: Reel, width: number, height: number) => PlateSource;
  readonly view?: (gpu: Gpu, reel: Reel, plates: PlateSource) => View;
  /** Where the reel's score plays, and how the world's own ambience is drawn back under it: the music's bus and
   *  the ambience's duck unless a test's own. */
  readonly musicOut?: () => MusicOut | null;
  readonly duck?: (level: number, seconds: number) => void;
  /** How a picked recording plays: playSample unless a test's own. */
  readonly play?: ReelSoundParts['play'];
  /** Where a touch held anywhere on the view is heard: the window unless a test's own. */
  readonly touches?: EventTarget;
  /** The key or the pad's button the skip is held on, as the hint names it: Space unless said. */
  readonly skipKey?: () => string;
}

/** How long the dialogue's typewriter takes over `text`, its stops held, seconds: how long a reel's line is typed. */
export function typedSeconds(text: string): number {
  const typing = new Typing(text, 1);
  const step = 1 / 240;
  let seconds = 0;
  while (!typing.done) {
    typing.step(step);
    seconds += step;
  }
  return seconds;
}

/** The teller's voice in a reel stands this far down from a talk's (about 8 dB), so the music and the plates' sounds
 *  are heard under it rather than drowned by the narration. */
export const REEL_VOICE = 0.4;
const voiceOuts = new WeakMap<AudioNode, GainNode>();
/** The node a reel's voice goes into over `out`, kept for each output. */
function voiceOut(audio: AudioContext, out: AudioNode): GainNode {
  const kept = voiceOuts.get(out);
  if (kept) return kept;
  const made = audio.createGain();
  made.gain.value = REEL_VOICE;
  made.connect(out);
  voiceOuts.set(out, made);
  return made;
}

/** Where a reel's scene stands: the view fading to black, the black, the plates, the black after, the view back. */
export type ReelStage = 'into' | 'black' | 'reel' | 'out' | 'back';

/** A reel being played: its clock, its plates once drawn, the line being typed, where its scene stands, and how it
 *  ends. */
interface Playing {
  readonly reel: Reel;
  readonly clock: ReelClock;
  plates: PlateSource | null;
  view: View | null;
  typing: Typing | null;
  /** When the line typed began, and whether a screen reader has been told it. */
  typedStart: number;
  told: boolean;
  stage: ReelStage;
  /** Seconds in the stage, and the reel's own time. */
  inStage: number;
  time: number;
  /** Whether it is skipped, and how much of the skip's fade to black is left while the plates still show. */
  skipped: boolean;
  fading: number | null;
  readonly done: () => void;
}

/** The players whose reel holds the view now, from the fade into it until the view is back. */
const holdingView = new Set<ReelPlayer>();

/** Whether a reel holds the view: no menu opens under its black, where it would be unseen and freeze the reel. */
export const reelHoldsView = (): boolean => holdingView.size > 0;

export class ReelPlayer {
  private readonly parts: ReelParts;
  private skipping = new HoldToSkip(1);
  private readonly sound: ReelSound;
  private playing: Playing | null = null;
  private seconds = 0;
  private readonly removeLayer: () => void;
  /** Whether a touch is held on the view, which skips as held Continue does. */
  private touching = false;
  /** The reel's time a held plate owes its pictures, taken up once the plate is drawn. */
  private owed = 0;
  private readonly unlisten: () => void;

  constructor(parts: ReelParts) {
    this.parts = parts;
    const { soundOut, musicOut = musicOutput, duck = duckAmbience, play } = parts;
    this.sound = new ReelSound({ soundOut, musicOut, duck, ...(play && { play }) });
    this.removeLayer = parts.stack.add((ui) => this.captionNode(ui));
    // A touch held anywhere skips, so it is heard from the window, as the story's own cutscenes hear it.
    const touches = parts.touches ?? globalThis;
    const touched = (held: boolean) => (event: Event) => {
      if ((event as PointerEvent).pointerType === 'touch') this.touching = held;
    };
    const kinds = [
      ['pointerdown', touched(true)],
      ['pointerup', touched(false)],
      ['pointercancel', touched(false)],
    ] as const;
    for (const [kind, heard] of kinds) touches.addEventListener?.(kind, heard);
    this.unlisten = () => kinds.forEach(([kind, heard]) => touches.removeEventListener?.(kind, heard));
  }

  /** Plays the reel `key` as a scene, resolving once the view is back from it (or it was skipped, or could not be
   *  drawn); a key no story holds ends at once. Its plates are drawn as the view fades to black. Lines given `over` it
   *  are typed and heard under its first plate, in place of the plate's own. */
  readonly playReel = (key: string, over?: readonly string[]): Promise<void> => {
    const kept = this.parts.reels[key];
    if (!kept || this.playing) return Promise.resolve();
    // A scene said over the reel: its lines typed and heard under the first plate, in place of the plate's own.
    const [first, ...rest] = kept.plates;
    const reel = over && first ? { ...kept, plates: [{ ...first, lines: over }, ...rest] } : kept;
    // After its last line the last plate holds, its drift going on, then falls.
    const hold = reel.plates.at(-1)?.lines.length ? Math.max(0, LAST_HOLD_S - LINE_GAP_S) : 0;
    const timed = timeReel(reel, typedSeconds, hold);
    const scene = { blackIn: BLACK_IN_S, rise: RISE_S, blackOut: BLACK_OUT_S };
    this.sound.begin(soundPlan(reel, timed, scene), INTO_S + BLACK_IN_S);
    this.parts.screen.fade(1, INTO_S);
    // The view's touches the reel's while it plays, so a held touch skips it; given back as it ends.
    this.parts.screen.holdTouches(true);
    // Each reel's skip is its own: a hold that skipped the last, held on, skips nothing of this one.
    this.skipping = new HoldToSkip(1, true);
    return new Promise<void>((done) => {
      const playing: Playing = {
        ...{ reel, clock: new ReelClock(timed), plates: null, view: null, typing: null, typedStart: -1, told: false },
        ...{ stage: 'into', inStage: 0, time: 0, skipped: false, fading: null, done },
      };
      this.playing = playing;
      holdingView.add(this);
      const { width, height } = this.parts.viewSize();
      const { gpu } = this.parts;
      const view =
        this.parts.view ?? ((device: Gpu, shown: Reel, plates: PlateSource) => new PlateView(device, shown, plates));
      // Only a reel not yet on its way out goes out for plates that could not be drawn or shown.
      const waiting = () => this.playing === playing && (playing.stage === 'into' || playing.stage === 'black');
      try {
        const plates = (this.parts.draw ?? drawPlates)(reel, width, height);
        playing.plates = plates;
        plates.ready
          .then(() => {
            // Ended or skipped while the first were drawn: the plates were let go on the way out.
            if (!waiting()) return;
            // A view that cannot be made goes out as a plate that cannot be drawn, its plates let go on the way.
            playing.view = view(gpu, reel, plates);
          })
          .catch((error: unknown) => this.undrawn(playing, waiting(), error));
      } catch (error) {
        this.undrawn(playing, waiting(), error);
      }
    });
  };

  /** A plate that cannot be drawn leaves the reel out rather than the player under the black, while it still waits on
   *  its plates. */
  private undrawn(playing: Playing, waiting: boolean, error: unknown): void {
    console.error('the reel could not be drawn', error);
    if (waiting) this.toOut(playing, true);
  }

  /** Whether a reel holds the view. */
  get shown(): boolean {
    return this.playing !== null;
  }

  /** What the music director hears while a reel plays: its silence, what it played let ring out, as the reel plays
   *  its own score. */
  hearing(): Hearing | null {
    return this.playing ? hushed(false, true) : null;
  }

  /** Where the reel's scene stands, null while none plays. */
  get stage(): ReelStage | null {
    return this.playing?.stage ?? null;
  }

  /** Steps the scene by a frame: the fades and blacks round the reel, and the reel itself, its lines typed and voiced;
   *  held Continue (`skipHeld`) or a touch for a second skips it, keeping every fade. */
  frame(seconds: number, skipHeld: boolean): void {
    const playing = this.playing;
    // The reel moves as its score's clock does (`ReelSound.step`). A plate not drawn yet as the reel comes to it (a
    // slow device) holds the pictures, which catch up once it is there; the sound never waits on one.
    const step = this.sound.step(seconds);
    const owed = this.owed + step;
    const held = playing?.stage === 'reel' && !this.drawnFor(playing, owed);
    this.owed = held ? owed : 0;
    const moving = held ? 0 : owed;
    this.sound.frame(step, seconds > 0);
    if (!playing) return;
    const { screen } = this.parts;
    // Only the way in and the plates are skipped: the black after and the view coming back are already the way out.
    const skippable = !playing.skipped && playing.stage !== 'out' && playing.stage !== 'back';
    if (skippable && this.skipping.step(seconds, skipHeld || this.touching)) this.skip(playing);
    screen.showSkip(skippable && !playing.skipped ? this.skipping.share : null, this.parts.skipKey?.());
    playing.inStage += seconds;
    const fade = (whole: number) => (playing.skipped ? SKIP_FADE_S : whole);
    switch (playing.stage) {
      case 'into':
        // Black: the first plate's sounds come in under it (reelSound.ts), its score as the plate rises.
        if (playing.inStage < fade(INTO_S)) return;
        return this.enter(playing, 'black');
      case 'black':
        if (playing.inStage < BLACK_IN_S) return;
        if (!playing.view) return screen.showLoading(true);
        screen.showLoading(false);
        // The first plate rises out of the black, the reel's own and the screen's over it lifting together.
        screen.fade(1, 0);
        screen.fade(0, RISE_S);
        screen.bars(true);
        this.sound.start();
        return this.enter(playing, 'reel');
      case 'reel':
        // A later plate that could not be drawn ends the reel at once, into the black.
        if (playing.plates?.failed) return this.toOut(playing, true);
        this.reelFrame(playing, moving);
        if (playing.fading !== null) playing.fading -= seconds;
        if (playing.clock.done || (playing.fading !== null && playing.fading <= 0)) this.toOut(playing);
        return;
      case 'out':
        if (playing.inStage < fade(BLACK_OUT_S)) return;
        screen.fade(0, fade(BACK_IN_S));
        return this.enter(playing, 'back');
      case 'back':
        if (playing.inStage >= fade(BACK_IN_S)) this.finish(playing);
    }
  }

  /** Whether the plates the reel shows `seconds` on are drawn. */
  private drawnFor(playing: Playing, seconds: number): boolean {
    const { plate, next } = playing.clock.ahead(seconds);
    const plates = playing.plates;
    return !plates || (plates.has(plate) && (next === null || plates.has(next)));
  }

  /** The reel's own time, seconds since its plates rose; 0 while none plays. */
  get reelTime(): number {
    return this.playing?.time ?? 0;
  }

  private enter(playing: Playing, stage: ReelStage): void {
    [playing.stage, playing.inStage] = [stage, 0];
  }

  /** Skipped: before the plates show, the view goes on to black; while they show, the screen fades to black over them
   *  and the reel ends there. */
  private skip(playing: Playing): void {
    playing.skipped = true;
    this.parts.screen.fade(1, SKIP_FADE_S);
    // The music and the sounds fall through the fade to black and the black after it, never cut.
    this.sound.end(3 * SKIP_FADE_S, 2 * SKIP_FADE_S);
    if (playing.stage === 'reel') playing.fading = SKIP_FADE_S;
    else if (playing.stage === 'into' || playing.stage === 'black') this.toOut(playing);
  }

  /** A frame of the plates: the reel's clock stepped, each plate's sound under it, its lines typed and voiced. */
  private reelFrame(playing: Playing, seconds: number): void {
    this.seconds += seconds;
    playing.clock.step(seconds);
    playing.time += seconds;
    const { line } = playing.clock.now;
    // A line is known by when it begins, so the same words said twice are typed and heard twice.
    if ((line?.start ?? -1) !== playing.typedStart) {
      const voice = this.voice(playing.reel);
      playing.typedStart = line?.start ?? -1;
      playing.typing = line ? new Typing(line.text, voice?.syllableS ?? 0.1) : null;
      playing.told = false;
    }
    const typing = playing.typing;
    if (typing && typing.step(seconds)) {
      const sound = this.parts.soundOut();
      const voice = this.voice(playing.reel);
      if (sound && voice) speakSyllable(sound.audio, voiceOut(sound.audio, sound.out), voice);
    }
    if (typing?.done && !playing.told) {
      playing.told = true;
      announce(typing.text);
    }
  }

  /** Draws the reel over the finished picture while its plates show; else nothing. */
  get after():
    ((encoder: GPUCommandEncoder, view: GPUTextureView, size: { width: number; height: number }) => void) | undefined {
    const playing = this.playing;
    const view = playing?.view;
    if (!playing || !view || playing.stage !== 'reel') return undefined;
    // The frame that asked for it may end the reel before it draws: its plates let go, nothing is drawn.
    return (encoder, target, size) =>
      playing.view === view && view.draw(encoder, target, size, playing.clock.now, this.seconds, motionReduced());
  }

  private voice(reel: Reel) {
    const speaker = this.parts.cast.speakers[reel.who];
    return speaker ? this.parts.cast.voices[speaker.voice] : undefined;
  }

  /** The plates gone into the black: held black, the bars out, the plates let go, the sound falling away. `now` puts
   *  the black up at once, as a reel that could not be drawn does. */
  private toOut(playing: Playing, now = false): void {
    const { screen } = this.parts;
    if (now || playing.stage === 'reel') screen.fade(1, 0);
    screen.bars(false);
    screen.showSkip(null);
    screen.showLoading(false);
    // Played out, the score resolves into the black as it was laid; a reel that could not be drawn falls quickly.
    this.sound.end(BLACK_OUT_S + BACK_IN_S, now ? SKIP_FADE_S : undefined);
    // The plates let go, and no more drawn.
    playing.view?.destroy();
    playing.plates?.close();
    [playing.view, playing.plates, playing.typing] = [null, null, null];
    this.enter(playing, 'out');
  }

  /** The view is back: the scene over. */
  private finish(playing: Playing): void {
    this.parts.screen.showSkip(null);
    this.parts.screen.holdTouches(false);
    // The sound goes no later than the reel: its recordings and nodes are let go now.
    this.sound.release();
    this.playing = null;
    holdingView.delete(this);
    this.seconds = 0;
    playing.done();
  }

  /** The line being typed, in the middle of the bottom bar. */
  private captionNode(ui: Interface): Child {
    const typing = this.playing?.stage === 'reel' ? this.playing.typing : null;
    if (!typing) return null;
    // Laid inside a phone's safe area (`Float.to: 'safe'`), as the skip hint is.
    const { height } = ui.size;
    const width = ui.size.width - ui.safe.left - ui.safe.right;
    // Centred in the bottom bar between the skip hint and its mirror; where that leaves too narrow a column, as on a
    // phone, the caption spans the view and stands above the hint instead.
    const clear = this.parts.screen.skipClear(ui.renderer.face);
    const between = Math.min(CAPTION_WIDTH_PX, width - 2 * (clear.width + CAPTION_GAP_PX));
    const beside = between >= CAPTION_LEAST_PX;
    const column = beside ? between : Math.min(CAPTION_WIDTH_PX, width - 2 * CAPTION_GAP_PX);
    // A caption of more lines than a short view's bar holds is lifted so its last line stays in the view; counted on
    // the whole line, so it never moves while the line is typed.
    const lines = wrapped(ui.renderer.face, typing.text, CAPTION_SIZE, column).length;
    // The bar's middle is the screen's, measured here from the safe area's foot.
    const middle = Math.max(
      Math.round(height * 0.055) - ui.safe.bottom,
      Math.ceil((lines * CAPTION_LEADING_PX) / 2) + CAPTION_GAP_PX / 2,
    );
    const float = beside
      ? { anchor: [0.5, 0.5] as const, y: -middle }
      : { anchor: [0.5, 1] as const, y: -(clear.height + CAPTION_GAP_PX) };
    return {
      width: column,
      float: { to: 'safe', at: [0.5, 1], z: SCREEN_Z + 1, ...float },
      children: [
        {
          width: 'grow',
          text: {
            words: typedSpans(typing.visible, typing.hidden),
            size: CAPTION_SIZE,
            leading: CAPTION_LEADING_PX,
            edge: 'shadow',
            edgeColour: TONES.outline,
            align: 'center',
            // Lines evened, so a caption never ends on one word alone.
            balance: true,
          },
        },
      ],
    };
  }

  /** Ends any reel at once, the view given back at once: the place it played in is left. */
  stop(): void {
    const playing = this.playing;
    if (!playing) return;
    this.toOut(playing, true);
    this.sound.stop();
    this.parts.screen.fade(0, 0);
    this.finish(playing);
  }

  /** Ends any reel at once and takes the captions away. */
  remove(): void {
    this.stop();
    this.removeLayer();
    this.unlisten();
  }
}
