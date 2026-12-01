// A reel's music and sounds as they play: its own score (reelScore.ts) on a song player of its own into the music's
// bus under a soft ceiling, and each plate's soundscape (reelScapes.ts) into the world's, beds looped and calls placed
// left and right, every level as reelSoundPlan.ts says at the scene's time. While it plays the world's own ambience
// is drawn back, so the town the reel is told in is not heard under the harbour or the fire. A recording not yet come
// is silent and asked for again.

import { ceilingOn, type MusicOut } from '../audio/music/director.ts';
import { reelScore } from '../audio/music/reelScore.ts';
import type { Song } from '../audio/music/score.ts';
import { START_LEAD_S, SongPlayer } from '../audio/music/songPlayer.ts';
import { notesOf } from '../audio/music/vale.ts';
import { warmNote } from '../audio/music/synth.ts';
import { VOICES } from '../audio/music/voices.ts';
import { between, seeded } from '../audio/ambience/dsp.ts';
import { bedPlayOf } from '../audio/ambience/player.ts';
import type { SoundOut } from '../../cinema/ambience.ts';
import { playSample, prefetchSamples, releaseSamples } from '../../soundSamples.ts';
import { REEL_SCAPES, type ScapeSound, type ScapeVoice, scapeCues } from './reelScapes.ts';
import { type SoundPlan, musicLevelAt, plateLevelAt, scapeLevelAt, shapeAt } from './reelSoundPlan.ts';

/** A bed at gain 1 stands at this share of its levelled loudness, a call at this: a bed at -34 dBFS, a call's
 *  loudest 0.4 s at -36, at the full world volume. */
export const SCAPE_BED_SHARE = 0.2;
export const SCAPE_CALL_SHARE = 0.25;
/** How far the world's own ambience is drawn back while a reel plays. */
export const WORLD_UNDER_REEL = 0.15;
/** Every bed's top, and a call of noise's: its noise (water, a fire's roar, wind, a room's air, sand, a gust, a crash)
 *  cut above this, hertz, gently, so its body stays and its hiss, heard over the whole film otherwise, is gone.
 *  Other calls (a bell, a gull, ice, the crystal) keep their whole range. */
export const BED_TOP_HZ = 3500;
/** A recording levelled as a bed, to this loudness over its whole, and as a call, to this over its loudest 0.4 s with
 *  its peak held under 0.5 (`like` in soundSamples.ts). */
export const BED_LOUD = 0.1;
const BED_LIKE = { measured: { peak: Infinity, loud: BED_LOUD }, windowS: Infinity, most: Infinity };
const CALL_LIKE = { measured: { peak: 0.5, loud: 0.063 }, windowS: 0.4 };
/** A recorded bed's plays: each 14 to 30 s from a point drawn anew, fading into the next over BED_FADE_S. */
const BED_STRETCH_S: readonly [number, number] = [14, 30];
const BED_FADE_S = 3;
/** A gain written to the audio clock eases to it over this, so no level change clicks. */
const EASE_S = 0.05;
/** How long `stop` takes to fall silent. */
const STOP_S = 0.1;
/** The reel's sound falls quiet this long after its time last moved, so frames that stop (a hidden tab) leave it
 *  falling; and how far the score may drift from the reel's time before it is begun again where the reel stands. */
const STILL_S = 0.4;
const OUT_OF_STEP_S = 0.3;
/** How far a slow device's creeping lag may carry the score from the reel's time before it is begun again. */
const CREEP_S = 2;
/** How far ahead the reel's score is scheduled: it never changes its layers, so a long window costs nothing, and a
 *  worker's long frame (Overlook still building as the reel starts) never leaves its notes late. */
const SCORE_AHEAD_S = 1.5;
/** The plates' sounds held under this, dBFS, about the loudest call's peak: a recording's pop or click (the burning
 *  wreck's crackle, turned up with its bed to the bed's loudness) is held there, never leaping 30 dB over the scene. */
export const SCAPE_LIMIT_DB = -18;
/** How long the score's instruments are made ahead each frame, milliseconds, from the fade into the reel on. */
const WARM_MS = 2;

export interface ReelSoundParts {
  /** Where the scapes play (the world's output) and where the score plays (the music's). */
  readonly soundOut: SoundOut;
  readonly musicOut: () => MusicOut | null;
  /** Draws the world's own ambience back to `level` over `seconds`. */
  readonly duck: (level: number, seconds: number) => void;
  readonly play?: typeof playSample;
  readonly prefetch?: typeof prefetchSamples;
  readonly release?: typeof releaseSamples;
}

interface BedPlaying {
  readonly voice: ScapeVoice;
  readonly gain: GainNode;
  play: { readonly fade: GainNode; readonly source: AudioBufferSourceNode; readonly endsAt: number } | null;
}

interface CallClock {
  readonly voice: ScapeVoice & { kind: 'call' };
  /** The scene's times it sounds next, in order: one for a call with gaps, its moments for one that has them. */
  next: number[];
}

interface PlateSound {
  readonly gain: GainNode;
  readonly beds: BedPlaying[];
  readonly calls: CallClock[];
}

interface Engine {
  readonly audio: AudioContext;
  readonly out: AudioNode;
  readonly master: GainNode;
  readonly limit: AudioNode;
  readonly plates: Map<number, PlateSound>;
}

const FADE_IN = Float32Array.from({ length: 64 }, (unused, step) => Math.sin((Math.PI / 2) * (step / 63)));
const FADE_OUT = FADE_IN.slice().reverse();

export class ReelSound {
  private readonly parts: Required<ReelSoundParts>;
  private readonly random = seeded(0x2ee1);
  private plan: SoundPlan | null = null;
  private song: Song | null = null;
  /** Whether it is falling to nothing ahead of its plan (skipped, or stopped). */
  private fell = false;
  /** The scene's seconds: below zero in the black before the plates, held at zero while they are still drawn. */
  private time = 0;
  private started = false;
  /** Seconds since it began, never held; when it has fallen silent and is let go, on that clock (null while it
   *  plays on); and when the world's ambience was last drawn back, and when that first fall ends. */
  private elapsed = 0;
  private silentAt: number | null = null;
  private duckedAt = 0;
  private duckedBy = 0;
  /** The soft ceiling over the music's bus, made once for each bus and kept. */
  private ceiling: { readonly bus: AudioNode; readonly node: AudioNode } | null = null;
  private engine: Engine | null = null;
  private music: {
    readonly audio: BaseAudioContext;
    readonly player: SongPlayer;
    readonly level: GainNode;
  } | null = null;
  private fetched: string[] = [];
  /** The score's notes still to be made ahead on the music's bus, and those made. */
  private warming: {
    readonly audio: BaseAudioContext;
    readonly notes: ReturnType<typeof notesOf>;
    readonly made: Set<string>;
  } | null = null;
  /** The music's clock at the last frame, and how far it has run ahead of the reel's time since the score began. */
  private audioAt: number | null = null;
  private drift = 0;
  /** The part of it come by jumps, not a slow device's creep: a stall, the reel held still, a clock stopped. */
  private jolted = 0;
  /** The music's clock at the last step (`step`), null before its score sounds. */
  private stepAt: number | null = null;

  constructor(parts: ReelSoundParts) {
    this.parts = {
      play: playSample,
      prefetch: prefetchSamples,
      release: releaseSamples,
      ...parts,
    };
  }

  /** The scene begins: `lead` seconds to the first plate's rise (the fade to black and the black), the world's own
   *  ambience drawn back over the fade. */
  begin(plan: SoundPlan, lead: number): void {
    this.teardown();
    [this.plan, this.song, this.time, this.elapsed] = [plan, reelScore(plan), -lead, 0];
    this.warming = null;
    this.duckedBy = Math.max(0.1, lead - plan.scene.blackIn);
    this.duckedAt = 0;
    this.parts.duck(WORLD_UNDER_REEL, this.duckedBy);
  }

  /** The plates show: the score begins, its scene's second 0 now. */
  start(): void {
    if (!this.plan || !this.song || this.started) return;
    [this.started, this.time] = [true, 0];
    this.wake();
  }

  /** The score on the music's bus, once the bus answers: begun as the plates show, or later in the plates' own time
   *  (its notes up to now passed over), so a bus asleep as the first plate shows never leaves the reel without it. */
  private wake(): void {
    const song = this.song;
    const bus = this.parts.musicOut();
    if (!song || !bus || this.fell || this.music) return;
    const level = bus.audio.createGain();
    level.gain.value = 0;
    if (this.ceiling?.bus !== bus.out) this.ceiling = { bus: bus.out, node: ceilingOn(bus.audio, bus.out) };
    level.connect(this.ceiling.node);
    const player = new SongPlayer(bus.audio, level, { ahead: SCORE_AHEAD_S });
    player.play(song, bus.audio.currentTime + START_LEAD_S - this.time, { loop: false });
    this.music = { audio: bus.audio, player, level };
    [this.audioAt, this.drift, this.jolted] = [null, 0, 0];
  }

  /** Makes ahead on the music's bus what the score's notes will want, for at most WARM_MS a frame, from the fade into
   *  the reel on, so its first notes never wait on their instruments' making. */
  private warm(): void {
    const bus = this.song && this.parts.musicOut();
    if (!bus || !this.song) return;
    if (this.warming?.audio !== bus.audio)
      this.warming = { audio: bus.audio, notes: notesOf([this.song]), made: new Set() };
    const { notes, made } = this.warming;
    const until = performance.now() + WARM_MS;
    while (performance.now() < until) {
      const next = notes.next();
      if (next.done) return;
      const { name, hz } = next.value;
      const key = `${name}:${hz}`;
      if (!name || made.has(key)) continue;
      made.add(key);
      warmNote(bus.audio, VOICES[name], hz);
    }
  }

  /** The score kept in step with the reel's time: once the music's clock has run apart from it (a menu held the reel,
   *  a hidden tab stopped its frames, an audio clock came late) by more than OUT_OF_STEP_S, it is begun again where
   *  the reel now stands, in the plate's own section, as soon as the reel moves. */
  private keepStep(seconds: number): void {
    const music = this.music;
    if (!music) return;
    const clock = music.audio.currentTime;
    const running = music.audio.state !== 'suspended' && music.audio.state !== 'closed';
    // Every frame's gap counted, so the sum is the clocks' whole drift since the score began: a jump (a stall, a
    // hidden tab) begins it again once past OUT_OF_STEP_S; a slow device's creep, a little lag each frame, only once
    // past CREEP_S, so its score is not begun again over and over yet never strays far from its plate.
    const gap = this.audioAt === null ? 0 : clock - this.audioAt - seconds;
    const crept = seconds > 0 && running && Math.abs(gap) < OUT_OF_STEP_S;
    this.drift += gap;
    if (!crept) this.jolted += gap;
    this.audioAt = clock;
    // Begun again only on a running clock, once, as the reel moves on.
    if (seconds <= 0 || !running) return;
    if (Math.abs(this.jolted) < OUT_OF_STEP_S && Math.abs(this.drift) < CREEP_S) return;
    this.dropMusic(STOP_S);
  }

  /** How far the reel moves this frame: as far as its score's clock has run while the score sounds and the reel
   *  moves, so a frame cut short (`FRAME_MOST_S`) never leaves the pictures behind their music for the score to be
   *  begun again; else the frame's own `seconds`, none while the reel is held. */
  step(seconds: number): number {
    const music = this.fell ? null : this.music;
    const last = this.stepAt;
    this.stepAt = music ? music.audio.currentTime : null;
    const stopped = music?.audio.state === 'suspended' || music?.audio.state === 'closed';
    if (seconds <= 0 || !music || last === null || stopped) return seconds;
    return Math.max(0, music.audio.currentTime - last);
  }

  /** Whether it still sounds. */
  get playing(): boolean {
    return this.plan !== null;
  }

  /** One frame, `seconds` on: every level written, the scapes' beds kept going and their calls sounded. `moving`: the
   *  reel's time moves this frame, as its own frame's time says, though its score's clock stood still a frame (the
   *  page's clock steps by its audio callbacks); held (a menu over it), its score and beds fall quiet. */
  frame(seconds: number, moving = seconds > 0): void {
    const plan = this.plan;
    if (!plan) return;
    this.time = this.started ? this.time + seconds : Math.min(0, this.time + seconds);
    this.elapsed += seconds;
    if (this.silentAt !== null && this.elapsed >= this.silentAt) return this.teardown();
    // The music director writes the same duck as it hears the reel's silence: drawn back again, so the reel's holds.
    if (!this.fell && this.silentAt === null && this.elapsed - this.duckedAt >= 0.5) {
      this.duckedAt = this.elapsed;
      this.parts.duck(WORLD_UNDER_REEL, Math.max(0.1, this.duckedBy - this.elapsed));
    }
    if (!this.fell) this.keepStep(seconds);
    this.warm();
    if (this.started && this.time < plan.end) this.wake();
    const engine = this.live();
    const now = engine?.audio.currentTime ?? 0;
    // Only while the reel's time moves are the score and the beds heard.
    if (this.music && !this.fell)
      heard(this.music.level.gain, moving ? musicLevelAt(plan, this.time) : 0, this.music.audio.currentTime);
    if (!engine) return;
    if (!this.fell) heard(engine.master.gain, moving ? scapeLevelAt(plan, this.time) : 0, now);
    plan.plates.forEach((plate, nth) => {
      const level = plateLevelAt(plan, nth, this.time);
      const built = engine.plates.get(nth);
      if (level <= 0) return built && this.time > plate.close && this.letGo(engine, nth);
      const sound = built ?? this.buildPlate(engine, nth);
      sound.gain.gain.setTargetAtTime(level, now, EASE_S);
      for (const bed of sound.beds) {
        const shape = shapeAt(bed.voice.shape ?? 'held', plan, nth, this.time);
        bed.gain.gain.setTargetAtTime(bed.voice.gain * SCAPE_BED_SHARE * shape, now, EASE_S);
        this.keepBed(engine, bed, now);
      }
      for (const call of sound.calls) this.callsDue(engine, sound, call, nth, level, now);
    });
  }

  /** The plates are gone: with `fall`, everything falls to nothing over that many seconds (a skip); without, the
   *  score and the last plate's sounds resolve into the black as planned. The world's ambience comes back over
   *  `back` seconds. */
  end(back: number, fall?: number): void {
    const plan = this.plan;
    // Already ending: a skip's fall is kept as the plates go after it.
    if (!plan || this.fell || this.silentAt !== null) return;
    this.parts.duck(1, back);
    if (fall === undefined) {
      this.silentAt = this.elapsed + Math.max(0, plan.end + plan.scene.blackOut - this.time) + 0.2;
      return;
    }
    this.falling(fall);
  }

  /** Stops at once: a tenth of a second's fall, never a cut; the world's ambience back as fast. */
  stop(): void {
    if (!this.plan) return;
    this.parts.duck(1, STOP_S);
    this.falling(STOP_S);
    this.teardown(STOP_S);
  }

  /** The reel is over: whatever still sounds falls in a tenth of a second and is let go now, never left held for
   *  frames that may not come (a hidden tab). The world's ambience is left as `end` brought it back. */
  release(): void {
    if (!this.plan) return;
    this.falling(STOP_S);
    this.teardown(STOP_S);
  }

  /** Everything falling to nothing over `seconds` from now, and let go once it is there. */
  private falling(seconds: number): void {
    const fall = Math.max(0.05, seconds);
    this.fell = true;
    for (const gain of [this.music?.level.gain, this.engine?.master.gain]) {
      if (!gain) continue;
      const now =
        gain === this.engine?.master.gain ? this.engine.audio.currentTime : (this.music?.audio.currentTime ?? 0);
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
      gain.linearRampToValueAtTime(0, now + fall);
    }
    this.silentAt = this.elapsed + fall + 0.05;
  }

  /** The engine on the world's output as it answers now; null while there is no sound. */
  private live(): Engine | null {
    const output = this.parts.soundOut();
    if (!output) return null;
    if (this.engine?.audio === output.audio && this.engine.out === output.out) return this.engine;
    this.dropScapes();
    const master = output.audio.createGain();
    master.gain.value = 0;
    // A soft ceiling, not a compressor: the browser's compressor would raise the whole scene by its make-up gain.
    const limit = ceilingOn(output.audio, output.out, SCAPE_LIMIT_DB);
    master.connect(limit);
    this.engine = { audio: output.audio, out: output.out, master, limit, plates: new Map() };
    const { plan } = this;
    const cues = plan ? scapeCues(plan.plates.map((plate) => plate.picture)) : [];
    this.fetched = cues;
    this.parts.prefetch(output.audio, this.fetched);
    return this.engine;
  }

  private buildPlate(engine: Engine, nth: number): PlateSound {
    const plan = this.plan;
    const plate = plan?.plates[nth];
    const gain = engine.audio.createGain();
    gain.gain.value = 0;
    gain.connect(engine.master);
    const voices = REEL_SCAPES[plate?.picture ?? ''] ?? [];
    const beds: BedPlaying[] = [];
    const calls: CallClock[] = [];
    for (const voice of voices) {
      if (voice.kind === 'bed') {
        const level = engine.audio.createGain();
        level.gain.value = 0;
        level.connect(cutTop(engine.audio)).connect(pannerAt(engine.audio, voice.pan)).connect(gain);
        beds.push({ voice, gain: level, play: null });
      } else if (plate) {
        const span = plate.close - plate.open;
        const next = voice.at
          ? voice.at.map((share) => plate.open + share * span).filter((when) => when >= this.time)
          : [Math.max(plate.open, this.time) + between(this.random, voice.every ?? [4, 8]) * this.random()];
        calls.push({ voice: voice as CallClock['voice'], next });
      }
    }
    const sound = { gain, beds, calls };
    engine.plates.set(nth, sound);
    return sound;
  }

  /** A bed's sound kept going: a stretch of its recording from a point drawn anew, each fading into the next at equal
   *  power. */
  private keepBed(engine: Engine, bed: BedPlaying, now: number): void {
    const playing = bed.play;
    if (playing && now < playing.endsAt - BED_FADE_S) return;
    const { audio } = engine;
    const fade = audio.createGain();
    const share = this.random();
    const stretch = between(this.random, BED_STRETCH_S);
    const source = this.parts.play(audio, fade, bed.voice.sound.cue, 1, {
      when: now,
      like: BED_LIKE,
      from: (seconds) => bedPlayOf(seconds, 1, now, share, stretch).from,
    });
    const buffer = source?.buffer;
    if (!source || !buffer) return;
    const shape = bedPlayOf(buffer.duration, 1, now, share, stretch);
    if (shape.loop) source.loop = true;
    fade.connect(bed.gain);
    fade.gain.setValueCurveAtTime(FADE_IN, now, BED_FADE_S);
    if (playing) {
      playing.fade.gain.cancelScheduledValues(now);
      playing.fade.gain.setValueCurveAtTime(FADE_OUT, now, BED_FADE_S);
      playing.source.stop(now + BED_FADE_S + 0.05);
    }
    source.addEventListener('ended', () => fade.disconnect());
    bed.play = { fade, source, endsAt: shape.endsAt };
  }

  /** A call's sounding now, where it is due and its plate is heard: placed anew within its span, at its level. */
  private callsDue(engine: Engine, sound: PlateSound, call: CallClock, nth: number, level: number, now: number): void {
    const plan = this.plan;
    const due = call.next[0];
    if (!plan || due === undefined || this.time < due) return;
    call.next.shift();
    if (call.voice.every) call.next.push(due + between(this.random, call.voice.every));
    // A call due while its plate is barely heard is let pass.
    if (level < 0.2) return;
    const { audio } = engine;
    const gain = audio.createGain();
    gain.gain.value = call.voice.gain * SCAPE_CALL_SHARE * shapeAt(call.voice.shape ?? 'held', plan, nth, this.time);
    (call.voice.noise ? gain.connect(cutTop(audio)) : gain)
      .connect(pannerAt(audio, between(this.random, call.voice.pan)))
      .connect(sound.gain);
    const source = this.callSource(audio, gain, call.voice.sound, now);
    if (source) source.addEventListener('ended', () => gain.disconnect());
    else gain.disconnect();
  }

  private callSource(audio: AudioContext, into: GainNode, sound: ScapeSound, now: number) {
    return this.parts.play(audio, into, sound.cue, 1, { when: now, like: CALL_LIKE });
  }

  /** A plate gone: its sounds stopped and let go. */
  private letGo(engine: Engine, nth: number): void {
    const sound = engine.plates.get(nth);
    engine.plates.delete(nth);
    if (!sound) return;
    const end = engine.audio.currentTime + 0.05;
    for (const bed of sound.beds) bed.play?.source.stop(end);
    sound.gain.disconnect();
  }

  /** The scapes let go `after` seconds from now, once their fall is done. */
  private dropScapes(after = 0): void {
    const engine = this.engine;
    this.engine = null;
    if (!engine) return;
    const end = engine.audio.currentTime + after;
    for (const sound of engine.plates.values()) for (const bed of sound.beds) bed.play?.source.stop(end + 0.05);
    const nodes: AudioNode[] = [engine.master, engine.limit, ...[...engine.plates.values()].map((sound) => sound.gain)];
    letGoAt(engine.audio, end, nodes);
    if (this.fetched.length > 0) this.parts.release(this.fetched);
    this.fetched = [];
  }

  /** The score let go `after` seconds from now, faded there. */
  private dropMusic(after = 0): void {
    const music = this.music;
    this.music = null;
    if (!music) return;
    const { audio } = music;
    if (after > 0) music.player.fade(0, audio.currentTime, after);
    else music.player.stop();
    letGoAt(audio, audio.currentTime + after + 0.1, [music.level]);
  }

  /** Everything let go `after` seconds from now, once it is silent. */
  private teardown(after = 0): void {
    this.dropScapes(after);
    this.dropMusic(after);
    [this.plan, this.song, this.started, this.silentAt, this.fell] = [null, null, false, null, false];
  }
}

/** `param` eased to `level` now, and falling to nothing STILL_S on unless the next frame sets it again. */
function heard(param: AudioParam, level: number, now: number): void {
  param.cancelScheduledValues(now);
  param.setTargetAtTime(0, now + STILL_S, EASE_S * 2);
  param.setTargetAtTime(level, now, EASE_S);
}

/** A gentle lowpass at BED_TOP_HZ, cutting a noise's hiss. */
function cutTop(audio: BaseAudioContext): BiquadFilterNode {
  const top = audio.createBiquadFilter();
  [top.type, top.frequency.value, top.Q.value] = ['lowpass', BED_TOP_HZ, 0.5];
  return top;
}

/** A stereo panner standing at `pan`, -1 left to 1 right. */
function pannerAt(audio: BaseAudioContext, pan: number): StereoPannerNode {
  const panner = audio.createStereoPanner();
  panner.pan.value = Math.min(1, Math.max(-1, pan));
  return panner;
}

/** Disconnects `nodes` at `when` on the audio clock, as a silent source ends there. */
function letGoAt(audio: BaseAudioContext, when: number, nodes: readonly AudioNode[]): void {
  const marker = audio.createConstantSource();
  marker.offset.value = 0;
  marker.addEventListener('ended', () => [marker, ...nodes].forEach((node) => node.disconnect()));
  marker.start(when);
  marker.stop(when);
}
