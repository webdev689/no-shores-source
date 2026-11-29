// Plays a reel full screen: the black and its "loading" while the plates are drawn, then the plates under the
// cinema's bars, the teller's lines typed as captions low in the view in the dialogue's own type and voiced in the
// teller's voice, each plate's own sounds under it and the story's song; held Space (or a held touch) skips. The talk's
// reel hook (`PlayReel`, speech/talk.ts) is `playReel`. The game hands it each frame (`frame`), draws `after` over its
// finished picture while it plays, and hands the music director `hearing()`.
import { Ambience } from '../../cinema/ambience.ts';
import { HoldToSkip } from '../../cinema/cues.ts';
import { PICTURES } from '../../cinema/plates/pictures/pictures.ts';
import { drawPlates, PlateView } from '../../cinema/plates/plateView.ts';
import { type Reel, ReelClock, timeReel } from '../../cinema/plates/reel.ts';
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
import type { Interface } from '../../ui/ui.ts';
import type { Hearing } from '../audio/music/directorLaw.ts';
import { sung } from '../prologue/music.ts';

const QUIET = { waves: 0, wind: 0, gulls: 0, creak: 0, rain: 0, fire: 0, deep: 0 };
/** How long the game's view takes to come back from the black once a reel has ended. */
const BACK_S = 1.2;
const CAPTION_WIDTH_PX = 900;

export interface ReelParts {
  readonly gpu: Gpu;
  readonly stack: Stack;
  readonly screen: Screen;
  readonly cast: Cast;
  readonly reels: Readonly<Record<string, Reel>>;
  /** Where the teller's voice and the sea are heard; null while sound sleeps. */
  readonly soundOut: VoiceOut;
  /** The view's size now, pixels. */
  readonly viewSize: () => { width: number; height: number };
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

/** A reel being played: its clock, its plates once drawn, the line being typed, and how it ends. */
interface Playing {
  readonly reel: Reel;
  readonly clock: ReelClock;
  view: PlateView | null;
  typing: Typing | null;
  /** When the line typed began, and whether a screen reader has been told it. */
  typedStart: number;
  told: boolean;
  /** The plate whose sound is heard under it now. */
  heard: number;
  readonly done: () => void;
}

export class ReelPlayer {
  private readonly parts: ReelParts;
  private readonly skipping = new HoldToSkip(1);
  private readonly ambience: Ambience;
  private playing: Playing | null = null;
  private seconds = 0;
  private readonly removeLayer: () => void;

  constructor(parts: ReelParts) {
    this.parts = parts;
    this.ambience = new Ambience(parts.soundOut);
    this.removeLayer = parts.stack.add((ui) => this.captionNode(ui));
  }

  /** Plays the reel `key`, resolving once it has ended or been skipped; a key no story holds ends at once. */
  readonly playReel = (key: string): Promise<void> => {
    const reel = this.parts.reels[key];
    if (!reel || this.playing) return Promise.resolve();
    const { screen } = this.parts;
    screen.fade(1, 0.6);
    screen.showLoading(true);
    return new Promise<void>((done) => {
      const playing: Playing = {
        reel,
        clock: new ReelClock(timeReel(reel, typedSeconds)),
        view: null,
        typing: null,
        typedStart: -1,
        told: false,
        heard: -1,
        done,
      };
      this.playing = playing;
      const { width, height } = this.parts.viewSize();
      void drawPlates(reel, width, height)
        .then((plates) => {
          // Ended while they were drawn: the plates are let go unshown.
          if (this.playing !== playing)
            return plates.forEach((plate) => plate.layers?.forEach((layer) => layer.close()));
          playing.view = new PlateView(this.parts.gpu, reel, plates);
          screen.showLoading(false);
          // The reel rises from its own black, so the screen's gives way at once.
          screen.fade(0, 0);
          screen.bars(true);
        })
        .catch((error: unknown) => {
          // A plate that cannot be drawn leaves the reel out rather than the player under the black.
          console.error('the reel could not be drawn', error);
          screen.showLoading(false);
          if (this.playing === playing) this.end(playing);
        });
    });
  };

  /** Whether a reel holds the view. */
  get shown(): boolean {
    return this.playing !== null;
  }

  /** What the music director hears while a reel plays: the story's theme, quietly. */
  hearing(): Hearing | null {
    return this.playing ? sung('theme', 'tension') : null;
  }

  /** Steps the reel by a frame: skipped once Space or a touch is held for a second, its lines typed and voiced. */
  frame(seconds: number, skipHeld: boolean): void {
    this.ambience.frame(seconds);
    const playing = this.playing;
    if (!playing) return;
    if (this.skipping.step(seconds, skipHeld)) {
      // Skipped while its plates are still being drawn, it ends there.
      if (!playing.view) return this.end(playing);
      playing.clock.skip();
    }
    this.parts.screen.showSkip(this.skipping.share);
    if (!playing.view) return;
    this.seconds += seconds;
    playing.clock.step(seconds);
    const { line, plate } = playing.clock.now;
    // Each plate's own sounds glide in under it as it comes.
    if (plate !== playing.heard) {
      playing.heard = plate;
      const picture = PICTURES[playing.reel.plates[plate]?.picture ?? ''];
      this.ambience.set({ ...QUIET, ...picture?.life.sound }, 2.5);
    }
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
      if (sound && voice) speakSyllable(sound.audio, sound.out, voice);
    }
    if (typing?.done && !playing.told) {
      playing.told = true;
      announce(typing.text);
    }
    if (playing.clock.done) this.end(playing);
  }

  /** Draws the reel over the finished picture, while one plays; else nothing. */
  get after():
    ((encoder: GPUCommandEncoder, view: GPUTextureView, size: { width: number; height: number }) => void) | undefined {
    const playing = this.playing;
    const view = playing?.view;
    if (!playing || !view) return undefined;
    return (encoder, target, size) =>
      view.draw(encoder, target, size, playing.clock.now, this.seconds, motionReduced());
  }

  private voice(reel: Reel) {
    const speaker = this.parts.cast.speakers[reel.who];
    return speaker ? this.parts.cast.voices[speaker.voice] : undefined;
  }

  /** Ends the reel at its black: the black held, the plates let go, the bars out, and the game's view back. */
  private end(playing: Playing): void {
    const { screen } = this.parts;
    screen.fade(1, 0);
    screen.fade(0, BACK_S);
    screen.bars(false);
    screen.showSkip(null);
    screen.showLoading(false);
    this.ambience.set(QUIET, BACK_S);
    playing.view?.destroy();
    this.playing = null;
    this.seconds = 0;
    playing.done();
  }

  /** The line being typed, in the middle of the bottom bar. */
  private captionNode(ui: Interface): Child {
    const typing = this.playing?.view ? this.playing.typing : null;
    if (!typing) return null;
    const { width, height } = ui.size;
    return {
      width: Math.min(CAPTION_WIDTH_PX, width - 80),
      float: { to: 'screen', anchor: [0.5, 0.5], at: [0.5, 1], y: -Math.round(height * 0.055), z: SCREEN_Z + 1 },
      children: [
        {
          width: 'grow',
          text: {
            words: typedSpans(typing.visible, typing.hidden),
            size: 2,
            leading: 33,
            edge: 'shadow',
            edgeColour: TONES.outline,
            align: 'center',
          },
        },
      ],
    };
  }

  /** Ends any reel at once and takes the captions away. */
  remove(): void {
    if (this.playing) this.end(this.playing);
    this.ambience.stop();
    this.removeLayer();
  }
}
