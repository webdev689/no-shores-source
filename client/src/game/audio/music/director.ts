// The music director: plays what the law asks (directorLaw.ts), on bar lines. A mood's layers come in or go out on
// the playing song's next bar line; a new song begins on it while the old fades over a bar; a fight that ends fades
// over two bars, never cut. A sting (a boss waking or falling, a fight won or lost) begins on the bar line and holds
// the next song until it has played. The ambience is lowered under the music as a fight grows and let back after. A
// fight's song plays take by take as one arranger, shared by every player, chooses (form.ts). A calm piece out of
// danger plays whole, once through. A place whose score is not written is silent. The story's songs play in the layers
// of the mood it asks, and its cut stops everything at once. In the social space the plaza's band plays where it
// stands (band.ts), and a calm piece gives way to it near it.

import { SKY_NOW } from '../../../sky/skyDriver.ts';
import { duckAmbience, musicOutput } from '../../uiSounds.ts';
import { Band, type BandHeard, themeUnder } from './band.ts';
import { encounterCue } from './breachHearing.ts';
import { boardingScore } from './boardingScore.ts';
import { coldScore } from './coldScore.ts';
import {
  type Boss,
  type BreachSong,
  type Cue,
  FAMILY_OF,
  type Family,
  type Hearing,
  MOOD_DUCK,
  MOOD_LEVEL,
  MOOD_ROLES,
  type Memory,
  QUIET,
  type SongClock,
  type Sting,
  hear,
} from './directorLaw.ts';
import { dryScore } from './dryScore.ts';
import { greenScore } from './greenScore.ts';
import { Arranger } from './form.ts';
import { type FootHeard, type SeaHeard, hearNode, hearSea, heardSky } from './hearing.ts';
import { islandPieces } from './islandPieces.ts';
import { reckoningScore } from './reckoningScore.ts';
import { ROLES, type Role, type Song, TICKS_PER_BEAT, songSeconds } from './score.ts';
import { type SeaSong, seaSongs } from './seaScore.ts';
import { socialPieces } from './socialPieces.ts';
import { START_LEAD_S, SongPlayer, songTail } from './songPlayer.ts';
import { type StorySong, storyScores } from './storyScore.ts';
import { wetScore } from './wetScore.ts';
import { warmNote } from './synth.ts';
import { notesOf, valeBuilt, valeMusic, valeSongs } from './vale.ts';
import { VOICES } from './voices.ts';
import { wrathScore } from './wrathScore.ts';

/** How long the Vale's instruments are made ahead each frame, milliseconds (`Director.warm`). */
const WARM_MS = 2;

/** A family's fight score: one song in layers for every mood, written as takes its players string together, and its
 *  moments: the cadence a fight ends on, a fight won, a fight lost. */
export interface FightScore {
  readonly song: Song;
  /** A second fight in a tempo and a tune of its own, heard in turn with the first by fight. */
  readonly second?: Song;
  readonly cadence?: Song;
  readonly victory?: Song;
  readonly defeat?: Song;
  /** A second cadence and victory, heard in turn with the first. */
  readonly secondCadence?: Song;
  readonly secondVictory?: Song;
}

/** A boss's score: a song a phase, and its moments: the wake into the first, the last stand, its fall, the player's. */
export interface BossScore {
  readonly phases: readonly Song[];
  readonly wake?: Song;
  readonly last?: Song;
  readonly fallen?: Song;
  readonly defeat?: Song;
}

export interface Scores {
  readonly families: Readonly<Record<Family, FightScore | null>>;
  /** The social space's calm pieces, and each family's for its islands. */
  readonly social: readonly Song[];
  readonly roaming: Readonly<Record<Family, readonly Song[]>>;
  /** A Breach's encounters' fights, and its calm pieces for its run's quiet stretches. */
  readonly breach: Readonly<Record<BreachSong, FightScore>>;
  readonly vale: readonly Song[];
  readonly sea: Readonly<Record<SeaSong, Song>>;
  readonly bosses: Readonly<Record<Boss, BossScore>>;
  readonly story: Readonly<Record<StorySong, Song>>;
}

/** Every score the game plays, the Drowned Vale's built only once first asked for (vale.ts). */
export function overlookScores(): Scores {
  const boarding = boardingScore();
  return {
    families: { green: greenScore(), dry: dryScore(), wet: wetScore(), cold: coldScore() },
    social: socialPieces(),
    roaming: islandPieces(),
    get breach() {
      return valeMusic().fights;
    },
    get vale() {
      return valeMusic().calm;
    },
    sea: seaSongs(),
    bosses: {
      boarding: { ...boarding, defeat: boarding.end },
      reckoning: reckoningScore(),
      wrath: wrathScore(),
      get scrivener() {
        return valeMusic().scrivener;
      },
      get steward() {
        return valeMusic().steward;
      },
    },
    story: storyScores(),
  };
}

/** The song a cue plays, or null for silence; a boss score with no last stand plays its last phase. */
export function songOf(scores: Scores, cue: Cue): Song | null {
  switch (cue.kind) {
    case 'none':
      return null;
    case 'social':
      return scores.social[cue.piece] ?? null;
    case 'family': {
      const score = scores.families[cue.family];
      return (cue.tune === 1 ? (score?.second ?? score?.song) : score?.song) ?? null;
    }
    case 'roam':
      return scores.roaming[cue.family][cue.piece] ?? null;
    case 'breach':
      return scores.breach[cue.song].song;
    case 'vale':
      return scores.vale[cue.piece] ?? null;
    case 'sea':
      return scores.sea[cue.song];
    case 'boss': {
      const { phases, last } = scores.bosses[cue.boss];
      const final = phases[phases.length - 1] ?? null;
      return cue.part === 'last' ? (last ?? final) : (phases[cue.part - 1] ?? final);
    }
    case 'story':
      return scores.story[cue.song];
  }
}

/** A sting's song, or null for the silence that stands in until one is written; a family's `nth` cadence or victory
 *  is its first or its second in turn. */
export function stingOf(scores: Scores, sting: Sting, nth = 0): Song | null {
  if (sting.kind === 'wake') return scores.bosses[sting.boss].wake ?? null;
  if (sting.kind === 'fallen') return scores.bosses[sting.boss].fallen ?? null;
  const { cue } = sting;
  if (cue.kind === 'boss') return sting.kind === 'defeat' ? (scores.bosses[cue.boss].defeat ?? null) : null;
  if (cue.kind === 'family') {
    const score = scores.families[cue.family];
    const second =
      sting.kind === 'cadence' ? score?.secondCadence : sting.kind === 'victory' ? score?.secondVictory : null;
    return (second && nth % 2 === 1 ? second : score?.[sting.kind]) ?? null;
  }
  if (cue.kind === 'breach') return scores.breach[cue.song][sting.kind] ?? null;
  return null;
}

/** The sting of a moment the game asks for: a Breach's in the encounter it is of (the Breach cleared is the
 *  Steward's fall), else, in a Breach's run, the song heard there; elsewhere the place's own fight score. */
export function askedSting(kind: 'cadence' | 'victory' | 'defeat', hearing: Hearing): Sting | null {
  if (hearing.place.kind === 'sea') return null;
  const { breach } = hearing;
  if (breach?.moment === 'cleared') return { kind: 'fallen', boss: 'steward' };
  if (breach?.moment !== undefined) return { kind, cue: encounterCue(breach.moment) };
  if (breach?.run && breach.song) return { kind, cue: { kind: 'breach', song: breach.song } };
  return { kind, cue: { kind: 'family', family: FAMILY_OF[hearing.place.climate] } };
}

/** A fight's end fades over two bars; a song giving way to another fades over a beat of its own from the bar line
 *  the next begins on, so two tempos never sound over each other for long. */
const RESOLVE_BARS = 2;
/** How many bars a fight's song fades in over, come out of silence on danger alone. */
const FADE_IN_BARS = 2;
/** The music's own ceiling, dBFS at the full volume: songs giving way to each other, and stings over them, sum
 *  under it. */
const CEILING_DB = -1;
/** Seconds the ambience takes to be lowered, and to come back. */
const DUCK_S = 2;
const UNDUCK_S = 4;
/** A calm piece plays whole, the ambience a little under it. */
const ALL_ROLES: ReadonlySet<Role> = new Set(ROLES);
const SOCIAL_DUCK = 0.8;
/** The story's songs played once through: the ram, which the crash cuts short. */
const ONCE: ReadonlySet<StorySong> = new Set(['ram']);

const barOf = (song: Song): number => song.ticksPerBar * song.secondsPerTick;
const beatOf = (song: Song): number => TICKS_PER_BEAT * song.secondsPerTick;

/** A soft ceiling into `out` at `ceilingDb`: c tanh(x / c), as good as untouched 6 dB under c, never past it; it reads
 *  inputs to +6 dBFS (halved into the shaper's -1 to 1), oversampled so its rounding folds nothing back into the
 *  band. */
export function ceilingOn(audio: BaseAudioContext, out: AudioNode, ceilingDb = CEILING_DB): AudioNode {
  const top = 10 ** (ceilingDb / 20);
  const half = audio.createGain();
  half.gain.value = 0.5;
  const shaper = audio.createWaveShaper();
  const curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) curve[i] = top * Math.tanh((2 * ((2 * i) / (curve.length - 1) - 1)) / top);
  shaper.curve = curve;
  shaper.oversample = '4x';
  half.connect(shaper).connect(out);
  return half;
}

/** Where the music plays: an audio context's clock and the node it goes into. */
export interface MusicOut {
  readonly audio: BaseAudioContext;
  readonly out: AudioNode;
}

export interface DirectorOptions {
  readonly output?: () => MusicOut | null;
  readonly duck?: (level: number, seconds: number) => void;
  /** Pumped by the players' own timers, as in the game; a render pumps them itself (`pump`). */
  readonly timed?: boolean;
  readonly clock?: (audio: BaseAudioContext) => number;
  readonly scores?: () => Scores;
  readonly random?: () => number;
}

/** The game's music, fed each frame with what the game hears. */
export class MusicDirector {
  private readonly output: () => MusicOut | null;
  private readonly duckTo: (level: number, seconds: number) => void;
  private readonly timed: boolean;
  private readonly clockOf: (audio: BaseAudioContext) => number;
  private memory: Memory = QUIET;
  /** Every score, made as the game starts (some 120,000 notes, a quarter second) rather than mid-fight; the Drowned
   *  Vale's as its plan loads (vale.ts). */
  private readonly scores: Scores;
  private readonly songClock: SongClock;
  /** Chooses each fight song's takes for every player, remembering what each song played across fights. */
  private readonly arranger: Arranger;
  private bus: MusicOut | null = null;
  private players: SongPlayer[] = [];
  private stinger: SongPlayer | null = null;
  /** A second for a sting coming while one still sounds, which fades rather than being cut where it stands. */
  private spare: SongPlayer | null = null;
  private readonly band = new Band();
  private current: { player: SongPlayer; song: Song; roles: ReadonlySet<Role>; level: number } | null = null;
  /** A sting plays until then: nothing else begins before it ends but a song that gives it way (`waking` false). */
  private holdUntil = -Infinity;
  private waking = false;
  /** The ambience's level as last written; not a number once a reel has had it, which sets its own. */
  private ducked = 1;
  /** The calm piece last begun once through: one already heard is never begun again over its own cue. */
  private once: Song | null = null;
  /** A moment the game asks for outside the law's own (a Breach's encounter begun, a public event or an encounter won
   *  or lost), played next frame. */
  private asked: 'cadence' | 'victory' | 'defeat' | null = null;
  /** How many of each ending each family has played (by `family:kind`), so its two cadences and its two victories
   *  come in its own turn. */
  private readonly endings = new Map<string, number>();
  /** The Vale's notes still to make ahead on this audio context: its instruments' waves and noise, a little a frame,
   *  so the first notes of a Breach's fight build none on the frame it begins. */
  private warming: { audio: BaseAudioContext; notes: ReturnType<typeof notesOf>; made: Set<string> } | null = null;

  constructor({
    output = musicOutput,
    duck = duckAmbience,
    timed = true,
    clock = (audio) => audio.currentTime,
    scores = overlookScores,
    random = Math.random,
  }: DirectorOptions = {}) {
    [this.output, this.duckTo, this.timed, this.clockOf, this.scores] = [output, duck, timed, clock, scores()];
    // A calm piece ends once its last note has rung, a bar line after it is asked for.
    const lengthOf = (cue: Cue) => {
      const song = songOf(this.scores, cue);
      return song ? songTail(song) + START_LEAD_S + barOf(song) : 0;
    };
    const pieces = (where: Family | 'social' | 'breach') =>
      where === 'social'
        ? this.scores.social.length
        : where === 'breach'
          ? this.scores.vale.length
          : this.scores.roaming[where].length;
    this.songClock = { lengthOf, pieces, random };
    this.arranger = new Arranger(random);
    // A hidden page's timers are slowed to a wake a second, too few to keep a song whole: it falls silent instead.
    if (typeof document !== 'undefined')
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.hush();
      });
  }

  /** Once the Vale's scores are built (as a Breach's plan loads), makes ahead for `audio` what their notes will want,
   *  for at most WARM_MS a frame. */
  private warm(audio: BaseAudioContext): void {
    if (!valeBuilt()) return;
    if (this.warming?.audio !== audio) this.warming = { audio, notes: notesOf(valeSongs()), made: new Set() };
    const { notes, made } = this.warming;
    const until = performance.now() + WARM_MS;
    while (performance.now() < until) {
      const next = notes.next();
      if (next.done) return;
      const { name, hz } = next.value;
      const key = `${name}:${hz}`;
      if (!name || made.has(key)) continue;
      made.add(key);
      warmNote(audio, VOICES[name], hz);
    }
  }

  /** One frame, `seconds` after the last, the plaza's band heard by `band` where it plays. */
  frame(hearing: Hearing, seconds: number, band: BandHeard | null = null): void {
    // A moment asked while the music is cut is let go, never played late.
    const wanted = this.asked;
    this.asked = null;
    const verdict = hear(this.memory, hearing, seconds, this.songClock);
    this.memory = verdict.memory;
    const bus = this.output();
    if (!bus || verdict.cut) return this.hush();
    if (bus.out !== this.bus?.out) this.wire(bus);
    const now = this.clockOf(bus.audio);
    this.warm(bus.audio);
    const social = verdict.cue.kind === 'social';
    // The band plays where it stands in the social space, through its silences between pieces as through a piece.
    const calmHere = hearing.place.kind === 'social' && (social || verdict.cue.kind === 'none');
    const nearBand = this.band.frame(calmHere ? band : null, seconds, now);
    const { scores } = this;
    for (const player of [this.stinger, this.spare]) if (player?.song && player.finished(now)) player.stop();
    // The game's moment, unless the law has one of its own this frame.
    const moment: Sting | null = verdict.sting ?? (wanted ? askedSting(wanted, hearing) : null);
    if (moment) {
      const family = moment.kind !== 'wake' && moment.kind !== 'fallen' && moment.cue.kind === 'family';
      const key = family ? `${moment.cue.family}:${moment.kind}` : '';
      const nth = this.endings.get(key) ?? 0;
      if (family) this.endings.set(key, nth + 1);
      this.sting(stingOf(scores, moment, nth), moment.kind === 'wake', now);
    }
    const asked = songOf(scores, verdict.cue);
    const { kind } = verdict.cue;
    const calm =
      kind === 'social' || kind === 'roam' || kind === 'vale' || (kind === 'sea' && verdict.mood === 'silent');
    // A hidden page cut it short: the law's clock stood while the page's ran on, so it is not played again.
    const next = calm && asked === this.once && !this.current ? null : asked;
    this.once = calm ? asked : null;
    // A calm piece plays whole, at its own level, once through; the social space's gives way to the band near it.
    const whole = calm;
    const roles = whole ? ALL_ROLES : MOOD_ROLES[verdict.mood];
    const story = verdict.cue.kind === 'story' ? verdict.cue.song : null;
    const once = calm || (story !== null && ONCE.has(story));
    this.follow(next, roles, whole ? themeUnder(social ? nearBand : 0) : MOOD_LEVEL[verdict.mood], now, !once);
    // A reel's silence lets a sting ring out with the song, and leaves the ambience where it stands for the reel,
    // which draws the world's sounds back itself: where it is after is not known here, so the next lowering is written.
    if (hearing.story?.kind === 'silence' && hearing.story.reel) {
      this.ducked = Number.NaN;
      return this.ringOut(now);
    }
    // The story's songs leave its sea and storm heard under them, as the social space's theme leaves the harbour.
    const under = !next ? 1 : whole || story ? SOCIAL_DUCK : MOOD_DUCK[verdict.mood];
    // A sting is music too: the ambience stays lowered under it.
    this.duck(now < this.holdUntil ? Math.min(under, MOOD_DUCK.combat) : under);
  }

  /** A sting still held fades out over a bar from now, under the reel's own score, and holds nothing after. */
  private ringOut(now: number): void {
    const { stinger } = this;
    if (!stinger?.song || now >= this.holdUntil) return;
    stinger.fade(0, now, barOf(stinger.song));
    this.holdUntil = -Infinity;
  }

  /** Plays a fight score's moment on the next frame: a Breach's encounter begun (its cadence), and a public event or an
   *  encounter won (its victory) or lost (its defeat). */
  moment(kind: 'cadence' | 'victory' | 'defeat'): void {
    this.asked = kind;
  }

  /** Whether the player was in a fight as the music last heard them: a foe engaged, a blow struck, or a fight at sea
   *  (`hear`). A line of the dialogue box said then moves on by itself (`pace.ts`). */
  get fighting(): boolean {
    return this.memory.lastFight === this.memory.clock;
  }

  /** A frame on foot in `node` of `world`, from the fight it showed. */
  onFoot(
    world: Parameters<typeof hearNode>[0],
    node: Parameters<typeof hearNode>[1],
    fight: FootHeard,
    seconds: number,
    band: BandHeard | null = null,
    below = false,
  ) {
    this.frame({ ...hearNode(world, node, fight), below }, seconds, band);
  }

  /** A frame at sea, under the sky as the page last drew it. */
  atSea(sea: SeaHeard, seconds: number): void {
    this.frame(hearSea(sea, heardSky(SKY_NOW.current.reading)), seconds);
  }

  /** Pumps every player to `now`, for a render that runs no timers. */
  pump(now: number): void {
    for (const player of [...this.players, this.stinger, this.spare]) player?.pump(now);
    this.band.pump(now);
  }

  /** The players, on a new bus: three for songs giving way to each other, one for stings. */
  private wire(bus: MusicOut): void {
    this.hush();
    this.bus = bus;
    const clock = () => this.clockOf(bus.audio);
    const out = ceilingOn(bus.audio, bus.out);
    const { timed, arranger } = this;
    const make = () => new SongPlayer(bus.audio, out, { timed, clock, arranger });
    this.players = [make(), make(), make()];
    [this.stinger, this.spare] = [make(), make()];
    this.band.wire(bus.audio, out, { timed: this.timed, clock });
  }

  /** A player free for a new song: an idle one, else the one whose fade ends first. */
  private free(now: number): SongPlayer {
    const idle = this.players.find((player) => player !== this.current?.player && player.idle(now));
    if (idle) return idle;
    const fading = this.players.filter((player) => player !== this.current?.player);
    fading.sort((one, other) => (one.fadingUntil ?? Infinity) - (other.fadingUntil ?? Infinity));
    return fading[0] ?? this.players[0];
  }

  /** Plays `song` in `roles` at `level`, on bar lines, looping or once through. */
  private follow(song: Song | null, roles: ReadonlySet<Role>, level: number, now: number, loop = true): void {
    // A new fight cuts a sting short on its bar line, but a wake runs into the song it leads to.
    const stinging = this.stinger?.song;
    if (song && roles.has('combat') && stinging && now < this.holdUntil && !this.waking && this.stinger) {
      this.holdUntil = this.stinger.nextBar(now);
      this.stinger.fade(0, this.holdUntil, beatOf(stinging));
      // A song already waiting behind the sting comes in where the sting now ends, not where it would have.
      const waiting = this.current?.player.waiting(now) ? this.current : null;
      if (waiting && waiting.player.startsAt > this.holdUntil)
        waiting.player.play(waiting.song, this.holdUntil, { roles: waiting.roles, level: waiting.level, loop });
    }
    const playing = this.current;
    if (!song) {
      if (playing) playing.player.fade(0, playing.player.nextBar(now), RESOLVE_BARS * barOf(playing.song));
      this.current = null;
      return;
    }
    // A song still fading out is brought back where it stands, never begun again over itself; while a sting holds,
    // it is begun anew once the sting has played, so a boss's wake never sounds over the song it leads into.
    const fading =
      playing || now < this.holdUntil ? null : this.players.find((player) => player.song === song && !player.idle(now));
    const same =
      playing?.song === song ? playing : fading ? { player: fading, song, roles: ALL_ROLES, level: 0 } : null;
    if (same) {
      if (same.roles === roles && same.level === level) return;
      const when = same.player.nextBar(now);
      same.player.setRoles(roles, when);
      same.player.fade(level, when, beatOf(song));
      this.current = { ...same, roles, level };
      return;
    }
    // A song not yet begun is replaced where it would have begun; one playing, or still fading, gives way on its next
    // bar line, so two songs never sound out of step.
    const waiting = playing?.player.waiting(now) ? playing.player : null;
    const leaving = playing?.player ?? this.players.find((player) => player.song && !player.idle(now));
    const when = waiting
      ? waiting.startsAt
      : leaving
        ? leaving.nextBar(now)
        : Math.max(now + START_LEAD_S, this.holdUntil);
    const player = waiting ?? this.free(now);
    // Every other song still sounding gives way there over a beat: the one playing, and one still fading out from the
    // last fight, whose own fade would run on over the new song in its own tempo.
    for (const other of this.players) {
      const beat = other.song ? beatOf(other.song) : 0;
      if (other !== player && !other.idle(now) && (other.fadingUntil ?? Infinity) > when + beat)
        other.fade(0, when, beat);
    }
    // A fight's song come out of silence fades in, never cutting in whole: its danger over two bars, a blow's over one.
    const fadeIn = loop && !leaving ? (roles.has('combat') ? 1 : FADE_IN_BARS) * barOf(song) : 0;
    player.play(song, Math.max(when, this.holdUntil), { roles, level, loop, fadeIn });
    this.current = { player, song, roles, level };
  }

  /** A sting on the next bar line, the song playing giving way to it; a wake runs straight into what follows it. */
  private sting(song: Song | null, wake: boolean, now: number): void {
    const playing = this.current;
    const when = playing ? playing.player.nextBar(now) : now + START_LEAD_S;
    if (wake && !song) return;
    if (playing) playing.player.fade(0, when, song ? beatOf(playing.song) : RESOLVE_BARS * barOf(playing.song));
    this.current = null;
    if (!song || !this.stinger) return;
    // A sting still sounding (a boss's wake as he falls) fades out over a beat on its own player, never cut at once.
    const ringing = this.stinger.song;
    if (ringing && !this.stinger.finished(now) && this.spare) {
      this.stinger.fade(0, when, beatOf(ringing));
      [this.stinger, this.spare] = [this.spare, this.stinger];
    }
    this.stinger.play(song, when, { loop: false });
    this.holdUntil = when + (wake ? songSeconds(song) : songTail(song));
    this.waking = wake;
  }

  private duck(level: number): void {
    if (level === this.ducked) return;
    this.duckTo(level, level > this.ducked ? UNDUCK_S : DUCK_S);
    this.ducked = level;
  }

  /** Falls silent at once, in a tenth of a second: no output, or a hidden page. */
  private hush(): void {
    const bus = this.bus;
    if (bus) {
      const now = this.clockOf(bus.audio);
      for (const player of [...this.players, this.stinger, this.spare]) player?.hush(now);
      this.band.hush(now);
    }
    [this.current, this.holdUntil] = [null, -Infinity];
    this.duck(1);
  }
}
