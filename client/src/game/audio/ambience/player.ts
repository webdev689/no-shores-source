// One ambience sounding: its beds' recordings looping under their breathing gains, wide or at their points, and its
// voices' recordings called round the listener at their spots, each on its own wandering clock. A recording not yet
// come is silent. Everything it plays passes through its own gain, which the engine (ambience.ts) fades as the player
// comes and goes.

import { playSample, type SamplePlay } from '../../../soundSamples.ts';
import { type Random, between } from './dsp.ts';
import { bedChain, callChain, roomOf, toAudio } from './graph.ts';
import {
  type AmbienceKey,
  boutTimes,
  breathOf,
  byPhase,
  gapAfter,
  gustOf,
  moodOf,
  type Phase,
  swellAt,
  walkedOn,
} from './law.ts';
import { type Lay, type Point3, cityPoint, placeCall, riverNear, shorePoints } from './places.ts';
import { BED_LOUD, SOFTER_BEDS } from './recordings.ts';
import { scapeOf } from './scapeOf.ts';
import type { BedLayer, Drive, Scape, Voice } from './scapes.ts';
import { FIGHT_NEAR_M } from './seaFight.ts';
import { type HeardWeather, SHELTERING, THUNDER_MOST, type Thunder, gustDepth, snowSoftening } from './weatherLaw.ts';

/** What the ambience hears this frame: where the ear is and faces, the frame's origin (the ship at sea, so all rides
 *  with it), the land, the phases of the hour, the drives, the weather and the share of the day's birds and insects
 *  not gone to shelter from it, a social space's walking people, and where a Breach's gate and its Spire stand. */
export interface Heard {
  readonly key: AmbienceKey;
  readonly ear: Point3;
  readonly yaw: number;
  readonly origin: readonly [number, number];
  readonly lay: Lay;
  readonly phases: Readonly<Record<Phase, number>>;
  readonly drives: Readonly<Record<Drive, number>>;
  readonly weather: HeardWeather;
  readonly shelter: number;
  readonly folk: readonly {
    readonly id: number;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly anim: string;
  }[];
  readonly gate?: { readonly at: Point3; readonly spire: Point3 } | null;
  /** In a story mission's dig, its pit's hum and the next post's picks (`dungeonHeard.ts`). */
  readonly dig?: { readonly pit: Point3 | null; readonly picks: Point3 | null } | null;
  /** A great space's waterfall, where its falling water is nearest the ear (`dungeonHeard.ts`). */
  readonly falls?: Point3 | null;
}

/** Thunder is placed this far along the way it comes from, metres, heard whole there: its level and its darkness are
 *  its distance's own (weatherLaw.ts), never the panner's. */
const THUNDER_PLACED_M = 800;
const THUNDER_LIFT_M = 150;

/** The most calls sounding at once in the whole ambience: past it, a new one waits for its next turn. */
export const MOST_CALLS = 20;
/** Thunder sounds apart from the calls, at most this many rolls at once (a near crack always comes through), so a
 *  storm's many strikes never crowd out the birds, the hull and the steps. */
export const MOST_THUNDERS = 6;
/** How often the beds' gains and points are set, seconds. */
const BEDS_EVERY_S = 0.1;
/** How fast a bed's gain follows its law, seconds. */
const BED_FOLLOW_S = 0.3;
/** A step heard every this many metres a person walks, within this far. */
const STRIDE_M = 0.75;
const STEPS_HEARD_M = 24;
/** A bed's crossfade from one play of its recording into the next, seconds. */
const BED_FADE_S = 4;
/** How long before its fade a bed's next play begins: a late tick (a worker's long frame) still finds its last play
 *  sounding through the whole fade, never cut at its recording's end mid-fade, a click. */
const BED_EARLY_S = 0.5;
/** How far a bed's play strays in speed, and so in pitch: a natural texture takes it unnoticed. */
const BED_RATE: readonly [number, number] = [0.96, 1.04];
/** How long a bed's play runs, seconds, from a point drawn anew each time, so a short recording is never heard coming
 *  round again. */
const BED_STRETCH_S: readonly [number, number] = [14, 30];
/** A bed is as loud as its recording's whole length; a thunder, as its loudest 0.4 s. */
const BED_MEASURED_S = Infinity;
const THUNDER_MEASURED_S = 0.4;
/** How far into its recording a thunder begins while another still rolls, seconds. */
const THUNDER_INTO_S: readonly [number, number] = [1, 5];
/** Each thunder's recording, and its loudest 0.4 s at a strike's whole level, as the thunder it took the place of. */
const THUNDERS = {
  'thunder.crack': { cue: 'amb.thunder.crack', loud: 0.3328 },
  'thunder.roll': { cue: 'amb.thunder.roll', loud: 0.3111 },
} as const;
/** Every bed's share of the mix under the calls: a bed of gain 1 sits at -32 dBFS. */
export const BED_LEVEL = 0.25;
/** A recording not yet come is asked for again after this long, seconds. */
const RECORDING_AGAIN_S = 5;
/** How near a standing bed is heard whole, metres: a shore, a city's crowd and a harbour are wide sources. */
const NEAR_M: Readonly<Record<BedLayer['at'], number>> = {
  wide: 1,
  shore: 40,
  harbour: 60,
  city: 90,
  river: 20,
  gate: 20,
  spire: 15,
  pit: 6,
  falls: 8,
};

interface BedPlaying {
  readonly layer: BedLayer;
  readonly seed: number;
  /** Its level and where it stands, and the play of its recording sounding and when it ends. */
  chain: {
    readonly level: GainNode;
    readonly panner: PannerNode | null;
    play: { readonly gain: GainNode; readonly source: AudioBufferSourceNode; readonly endsAt: number } | null;
  } | null;
  /** The gain made for a play whose recording has not come, kept for the next try rather than made each frame. */
  waiting: GainNode | null;
}

/** An equal-power fade in and out over a crossfade: a play and the one it fades from sum to the same loudness. */
const FADE_IN = Float32Array.from({ length: 64 }, (unused, step) => Math.sin((Math.PI / 2) * (step / 63)));
const FADE_OUT = FADE_IN.slice().reverse();

/** A point in the audio's frame, or null for none. */
const toAudioOf = (point: Point3 | undefined, heard: Heard): readonly [number, number, number] | null =>
  point ? toAudio(point, heard.origin) : null;

/** Where a call of a dig's picks sounds: a step or two about the next post's diggers, none where none is heard. */
function pickAt(heard: Heard, voice: Voice, random: Random): Point3 | null {
  const post = heard.dig?.picks;
  if (!post) return null;
  const [reach, lift, turn] = [between(random, voice.distance), between(random, voice.lift), random() * 2 * Math.PI];
  return [post[0] + Math.sin(turn) * reach, post[1] - Math.cos(turn) * reach, post[2] + lift];
}

/** Moves a panner to a point (audio's frame): at once the first time, smoothly after. */
function placePanner(panner: PannerNode, [x, y, z]: readonly [number, number, number], now: number, first: boolean) {
  for (const [param, value] of [
    [panner.positionX, x],
    [panner.positionY, y],
    [panner.positionZ, z],
  ] as const)
    if (first) param.setValueAtTime(value, now);
    else param.setTargetAtTime(value, now, 0.5);
}

/** How a bed's recording plays from `now`, `seconds` long at `rate`: one shorter than two of its fades loops whole
 *  on itself and never ends, since fading each play into the next would overlap copies of it; a longer one plays
 *  `stretch` seconds of it at most, from `share` of the way along what is left past that (`from`, seconds into the
 *  recording), and the next play fades in over its last. */
export function bedPlayOf(
  seconds: number,
  rate: number,
  now: number,
  share = 0,
  stretch = Infinity,
): { loop: boolean; from: number; endsAt: number } {
  const lasts = seconds / rate;
  if (lasts < 2 * BED_FADE_S) return { loop: true, from: 0, endsAt: Infinity };
  const heard = Math.min(lasts, Math.max(stretch, 2 * BED_FADE_S));
  // One its stretch would hear whole is begun `share` of the way along all but its fades and played to its end, so no
  // two plays begin alike, where it was heard again whole from its start every play.
  if (heard >= lasts) {
    const skipped = (lasts - 2 * BED_FADE_S) * share;
    return { loop: false, from: skipped * rate, endsAt: now + lasts - skipped };
  }
  return { loop: false, from: (lasts - heard) * share * rate, endsAt: now + heard };
}

interface VoiceClock {
  readonly voice: Voice;
  readonly seed: number;
  next: number;
  density: number;
}

/** The page's own context, where recordings play; none in a render's. */
const liveContext = (audio: BaseAudioContext): AudioContext | null =>
  typeof AudioContext !== 'undefined' && audio instanceof AudioContext ? audio : null;

export class ScapePlayer {
  readonly key: AmbienceKey;
  readonly scape: Scape;
  readonly gain: GainNode;
  /** The fade's level, 0 to 1, and where it is going. */
  level = 0;
  target = 1;
  private readonly audio: BaseAudioContext;
  private readonly random: Random;
  private readonly beds: BedPlaying[];
  private readonly clocks: VoiceClock[];
  private readonly walked = new Map<number, { x: number; y: number; since: number }>();
  private bedsAt = -Infinity;
  private calls: { count: number };
  private readonly thunders = { count: 0 };
  /** The room each call is sent a share of. */
  private readonly send: GainNode;
  /** When each recording not yet come may be asked for again. */
  private readonly missing = new Map<string, number>();

  constructor(audio: BaseAudioContext, out: AudioNode, key: AmbienceKey, random: Random, calls: { count: number }) {
    [this.audio, this.key, this.scape, this.random, this.calls] = [audio, key, scapeOf(key), random, calls];
    this.gain = audio.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(out);
    this.send = roomOf(audio, this.scape.room, random, this.gain);
    this.beds = this.scape.beds.map((layer, nth) => ({ layer, seed: nth * 7.31 + 1.7, chain: null, waiting: null }));
    this.clocks = this.scape.voices.map((voice, nth) => ({ voice, seed: nth * 3.77 + 0.9, next: NaN, density: 0 }));
  }

  /** One frame: the beds' gains and points, and, while it is the place heard (`live`), its voices' calls and its
   *  people's steps. `clock` is the ambience's own seconds. */
  frame(clock: number, heard: Heard, live: boolean): void {
    if (clock - this.bedsAt >= BEDS_EVERY_S) {
      this.bedsAt = clock;
      for (const playing of this.beds) this.bed(playing, clock, heard);
    }
    if (!live) return;
    for (const each of this.clocks) this.voiceTurn(each, clock, heard);
    if (heard.folk.length) this.steps(heard);
  }

  /** Stops everything it plays. */
  stop(): void {
    for (const playing of this.beds) playing.chain?.play?.source.stop();
    this.gain.disconnect();
  }

  private drive(drive: Drive | readonly Drive[] | undefined, heard: Heard): number {
    if (!drive) return 1;
    return typeof drive === 'string'
      ? heard.drives[drive]
      : drive.reduce((product, each) => product * heard.drives[each], 1);
  }

  /** A strike's thunder, `after` seconds from now, from the way it comes. */
  thunder(thunder: Thunder, heard: Heard, after: number): void {
    if (this.thunders.count >= MOST_THUNDERS && thunder.sound !== 'thunder.crack') return;
    const [east, south] = thunder.toward;
    const [x, y, z] = heard.ear;
    const point: Point3 = [x + east * THUNDER_PLACED_M, y + south * THUNDER_PLACED_M, z + THUNDER_LIFT_M];
    const pitch = thunder.pitch * between(this.random, [0.94, 1.04]);
    // The same in every place: a place's own level is taken back off it.
    const gain = thunder.gain / this.scape.level;
    const shape = { gain, pitch, near: THUNDER_PLACED_M, corner: thunder.corner };
    const { cue, loud } = THUNDERS[thunder.sound];
    // Its peaks may reach the thunder's ceiling and no further.
    const like = {
      measured: { peak: 1, loud },
      windowS: THUNDER_MEASURED_S,
      most: THUNDER_MOST / Math.max(1e-3, thunder.gain),
    };
    // One coming while another still rolls begins a few seconds into its recording, so the copies of the one roll
    // never line up and phase against each other; one alone is heard whole, its crack and all.
    const into = this.thunders.count > 0 ? between(this.random, THUNDER_INTO_S) : 0;
    this.recorded(cue, point, heard, shape, after, like, this.thunders, (seconds) => Math.min(into, seconds / 2));
  }

  /** A step of the player's own on wooden planks. */
  footstep(heard: Heard): void {
    const [x, y, z] = heard.ear;
    const point: Point3 = [x, y, z - 1.5];
    const shape = {
      gain: between(this.random, [0.3, 0.42]),
      pitch: between(this.random, [0.92, 1.08]),
      near: 2,
    };
    this.recorded('step.wood', point, heard, shape);
  }

  /** One of the sea fight's sounds where it happens (seaFight.ts), `gain` times as loud. */
  fight(cue: string, point: Point3, heard: Heard, gain = 1): void {
    this.recorded(cue, point, heard, { gain, pitch: between(this.random, [0.95, 1.05]), near: FIGHT_NEAR_M });
  }

  /** A bed's recording given its gain by its law, and placed where it stands: silent where there is no such place
   *  near. */
  private bed(playing: BedPlaying, clock: number, heard: Heard): void {
    const { layer } = playing;
    const points = this.pointsOf(layer, heard);
    const now = this.audio.currentTime;
    let law = layer.gain * byPhase(layer.when, heard.phases) * breathOf(clock, playing.seed, layer.breath);
    law *= this.drive(layer.drive, heard) * BED_LEVEL;
    const weatherBed = [layer.drive].flat().some((drive) => drive === 'rain' || drive === 'sand');
    if (!weatherBed) law *= snowSoftening(heard.weather);
    if (SHELTERING.has(layer.bed)) law *= heard.shelter;
    if (layer.swell) law *= 0.45 + 0.55 * swellAt(clock - (layer.drive === 'way' ? 1.7 : 0));
    if (layer.gust) {
      const depth = gustDepth(layer.gust, heard.weather);
      law *= heard.drives.wind * (1 - depth + depth * gustOf(clock, playing.seed));
    }
    if (points?.length === 0) law = 0;
    this.recordedBed(playing, now, law, toAudioOf(points?.[0], heard));
  }

  /** Where a bed stands: null for one wide about the ear, else its points (none where there is no such place near). */
  private pointsOf(layer: BedLayer, heard: Heard): Point3[] | null {
    const flat = [heard.ear[0], heard.ear[1]] as const;
    switch (layer.at) {
      case 'wide':
        return null;
      case 'shore':
        return shorePoints(flat, heard.lay.outline).map(([x, y]) => [x, y, 0.5]);
      case 'harbour':
        return heard.lay.harbour ? [[heard.lay.harbour[0], heard.lay.harbour[1], 1]] : [];
      case 'river': {
        const river = riverNear(flat, heard.lay.rivers);
        return river ? [[river[0], river[1], Math.max(0, heard.lay.heightAt(river[0], river[1])) + 0.5]] : [];
      }
      case 'city': {
        const city = cityPoint(heard.lay);
        return city ? [[city[0], city[1], Math.max(0, heard.lay.heightAt(city[0], city[1])) + 3]] : [];
      }
      case 'gate':
        return heard.gate ? [heard.gate.at] : [];
      case 'spire':
        return heard.gate ? [heard.gate.spire] : [];
      case 'pit':
        return heard.dig?.pit ? [heard.dig.pit] : [];
      case 'falls':
        return heard.falls ? [heard.falls] : [];
    }
  }

  /** A bed's recording at `law`, heard from where it stands (its first point, for a standing bed); each play fades
   *  into the next, at equal power, so it never dips. */
  private recordedBed(
    playing: BedPlaying,
    now: number,
    law: number,
    standing: readonly [number, number, number] | null,
  ): void {
    const audio = liveContext(this.audio);
    if (!audio) return;
    const bed = playing.chain;
    if (bed) {
      bed.level.gain.setTargetAtTime(law, now, BED_FOLLOW_S);
      if (bed.panner && standing) placePanner(bed.panner, standing, now, false);
    }
    if (!bed?.play || now >= bed.play.endsAt - BED_FADE_S - BED_EARLY_S) this.nextBedPlay(playing, audio, now, law);
    const placed = playing.chain;
    if (!bed && placed?.panner && standing) placePanner(placed.panner, standing, now, true);
  }

  /** The bed's recording played again, fading in over the play before it, which fades out. */
  private nextBedPlay(playing: BedPlaying, audio: AudioContext, now: number, law: number): void {
    const { layer } = playing;
    const gain = playing.waiting ?? audio.createGain();
    // A bed lies far under the mix's ceiling (BED_LEVEL), so its recording takes the bed's loudness, spiky or not.
    const loud = SOFTER_BEDS[layer.bed] ?? BED_LOUD;
    const like = { measured: { peak: 1, loud }, windowS: BED_MEASURED_S, most: Infinity };
    // Each play a little faster or slower, as well as from a point drawn anew: one recording's rain (the patter's 38 s)
    // is heard as rain, never the same take come round.
    const [rate, share, stretch] = [between(this.random, BED_RATE), this.random(), between(this.random, BED_STRETCH_S)];
    const played = (seconds: number) => bedPlayOf(seconds, rate, now, share, stretch);
    const source = playSample(audio, gain, layer.recorded, rate, { like, from: (seconds) => played(seconds).from });
    playing.waiting = source?.buffer ? null : gain;
    if (!source?.buffer) return;
    const standing = layer.at !== 'wide';
    const bed = playing.chain ?? {
      ...bedChain(audio, { standing, near: layer.near ?? NEAR_M[layer.at] }, this.gain, this.send),
      play: null,
    };
    if (!playing.chain) bed.level.gain.setValueAtTime(law, now);
    gain.gain.setValueCurveAtTime(FADE_IN, now, BED_FADE_S);
    gain.connect(bed.level);
    if (bed.play) {
      bed.play.gain.gain.cancelScheduledValues(now);
      bed.play.gain.gain.setValueCurveAtTime(FADE_OUT, now, BED_FADE_S);
      bed.play.source.stop(now + BED_FADE_S);
    }
    source.addEventListener('ended', () => gain.disconnect());
    const { loop, endsAt } = played(source.buffer.duration);
    source.loop = loop;
    bed.play = { gain, source, endsAt };
    playing.chain = bed;
  }

  /** A voice's turn: once its time comes, a bout of its calls where it lives, then a gap by its density now. */
  private voiceTurn(each: VoiceClock, clock: number, heard: Heard): void {
    const { voice } = each;
    const sheltering = voice.shelters ?? voice.sounds.some((sound) => SHELTERING.has(sound));
    const density =
      byPhase(voice.perMinute, heard.phases) *
      this.drive(voice.drive, heard) *
      moodOf(clock, each.seed) *
      (sheltering ? heard.shelter : 1);
    if (Number.isNaN(each.next) || density > each.density * 2.5) {
      each.next = clock + this.random() * Math.min(60, gapAfter(Math.max(density, 1e-6), this.random));
      each.density = density;
      return;
    }
    if (clock < each.next) return;
    each.density = density;
    each.next = clock + gapAfter(density, this.random);
    if (density <= 0 || this.calls.count >= MOST_CALLS) return;
    const point =
      voice.at === 'picks'
        ? pickAt(heard, voice, this.random)
        : placeCall(voice.at, heard.ear, heard.lay, voice, this.random);
    if (!point) return;
    // A recording is a bout's whole: it sounds once, and the bout's length passes before the next.
    const times = boutTimes(voice.bout, voice.spacing, this.random);
    each.next += times[times.length - 1] ?? 0;
    const shape = {
      gain: between(this.random, voice.gain as [number, number]),
      pitch: between(this.random, voice.pitch as [number, number]),
      near: voice.near,
    };
    this.recorded(voice.recorded, point, heard, shape);
  }

  /** A recording through its own chain, `after` seconds from now, once it has come; as loud as `like` where given,
   *  else by its own levelling. Answers whether it sounds. */
  private recorded(
    cue: string,
    point: Point3,
    heard: Heard,
    shape: { gain: number; pitch: number; near: number; corner?: number },
    after = 0,
    like?: SamplePlay['like'],
    tally = this.calls,
    from?: SamplePlay['from'],
  ): boolean {
    const audio = liveContext(this.audio);
    if (!audio || (this.missing.get(cue) ?? -Infinity) > audio.currentTime) return false;
    const when = audio.currentTime + after;
    const chain = callChain(
      audio,
      { point, ear: heard.ear, origin: heard.origin, ...shape, when },
      this.gain,
      this.send,
    );
    const source = playSample(audio, chain.input, cue, shape.pitch, { when, like, ...(from ? { from } : {}) });
    if (!source) {
      chain.done();
      this.missing.set(cue, audio.currentTime + RECORDING_AGAIN_S);
      return false;
    }
    tally.count++;
    source.addEventListener('ended', () => {
      tally.count--;
      chain.done();
    });
    return true;
  }

  /** The social space's people's steps, each where they walk, within earshot. */
  private steps(heard: Heard): void {
    // The people heard no more are let go: a place's people are new each visit.
    if (this.walked.size > heard.folk.length) {
      const present = new Set(heard.folk.map((person) => person.id));
      for (const id of this.walked.keys()) if (!present.has(id)) this.walked.delete(id);
    }
    for (const person of heard.folk) {
      const kept = this.walked.get(person.id);
      if (!kept || person.anim !== 'walk') {
        this.walked.set(person.id, { x: person.x, y: person.y, since: 0 });
        continue;
      }
      kept.since = walkedOn(kept.since, Math.hypot(person.x - kept.x, person.y - kept.y));
      [kept.x, kept.y] = [person.x, person.y];
      if (kept.since < STRIDE_M) continue;
      kept.since -= STRIDE_M;
      const away = Math.hypot(person.x - heard.ear[0], person.y - heard.ear[1]);
      if (away > STEPS_HEARD_M || this.calls.count >= MOST_CALLS) continue;
      const point: Point3 = [person.x, person.y, person.z + 0.05];
      const shape = {
        gain: between(this.random, [0.18, 0.28]),
        pitch: between(this.random, [0.92, 1.08]),
        near: 3,
      };
      this.recorded('step.stone', point, heard, shape);
    }
  }
}
