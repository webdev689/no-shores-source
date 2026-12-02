// The world's sounds: each fighter's swings, blows, guards, shots, steps, jumps and rolls, the Arts' spells and the
// statuses they give, the drops landing, the player Felled and standing again, heard where each happens. A cue plays
// only once its recording is picked on the sound sheet (soundSamples.ts); until then it is silent, never stood in for.

import type { GlowLook } from '../elementGlow.ts';
import type { FightEvent } from '../network/messages.ts';
import { cracking } from '../player/animaPoses.ts';
import { animaHolds } from '../player/animaShown.ts';
import { SPELLS } from '../network/artMessages.ts';
import { crackLands } from './animaHold.ts';
import type { Placed } from '../player/figures.ts';
import { ridersOf } from '../player/others.ts';
import type { Fired } from '../rules/combatRules.ts';
import { type Action, type FighterView, type StatusName, fighterView } from '../rules/fighters.ts';
import { audioPoint, listen } from '../listener.ts';
import { playSample, recorded, rushOfCue } from '../soundSamples.ts';
import { EVENT, blowLook, feltNow } from './cues.ts';
import { HorseSounds, type Rider } from './horseSounds.ts';
import { Fighting } from './fighting.ts';
import { SAME_ORB_TICKS, ownLoosed } from './ownOrbs.ts';
import { elementOfArt } from './spellLooks.ts';
import { HOLLOW_KNOCK, isHollowWall } from './saltworm.ts';
import type { Struck } from './tracers.ts';
import {
  type Air,
  type StepGround,
  actionCue,
  airCue,
  animaEndCue,
  armsOf,
  eventCues,
  FELLED_CUES,
  isAnima,
  isGun,
  orbBurst,
  shotCue,
  spellCues,
  statusCues,
  stepCue,
  stepsBetween,
  struckCue,
  type Voice,
  voiceCue,
  voiceOf,
} from './worldCues.ts';
import { felled } from './vitals.ts';

type Point = readonly [number, number, number];

/** A cue heard where something else happened: its recording, where, how fast it plays (1 as recorded; a Breach's
 *  bell's note), and whether it is heard whole and from afar (a Breach's toll, its bells, the gong of an encounter
 *  begun): never cut short, heard farther, and ranked among the voices as near. */
export interface HeardSound {
  readonly cue: string;
  readonly at: Point;
  readonly rate?: number;
  readonly whole?: true;
}

/** Where the world's sounds play: a page's audio context and the node they go into (null: none may sound yet). */
export interface WorldOutput {
  readonly audio: AudioContext;
  readonly out: AudioNode;
}

/** What the sounds read of a fight. */
export type HeardFight = Pick<
  Fighting,
  'player' | 'own' | 'others' | 'foes' | 'spells' | 'shots' | 'castSent' | 'standing'
>;

/** One frame as the page has it: the fight and its events since the last, what its shots did (FightEffects'), the eye
 *  and its yaw, the player's walker, every other figure where it is drawn, the ground's blocks and land, the drops that
 *  came to rest, the Ammo boxes taken in this room, and whether a menu holds the world quiet. */
export interface WorldFrame {
  readonly seconds: number;
  readonly quiet: boolean;
  readonly fight: HeardFight;
  readonly events: readonly FightEvent[];
  /** The player's own hits foreseen this frame, heard as they land (`feltNow`). */
  readonly foreseen?: readonly FightEvent[];
  readonly shots: { readonly fired: readonly Fired[]; readonly struck: readonly Struck[] };
  /** Where the world is heard from (the head of the player viewed, in either view), facing `yaw`. */
  readonly eye: Point;
  readonly yaw: number;
  readonly walker: {
    readonly feet: Point;
    readonly walked: number;
    readonly drawn: boolean;
    readonly mounted: boolean;
    /** The seconds the rider's boost still runs; none where left out. */
    readonly boosting?: number;
    readonly look: GlowLook;
    readonly pulled: boolean;
  };
  readonly others: ReadonlyMap<number, Placed>;
  readonly foes: ReadonlyMap<number, Placed>;
  readonly ground: StepGround;
  readonly landed: readonly Landing[];
  /** The room's count of the Ammo boxes the player has taken (null before their gear comes): a rise plays the
   *  pickup. */
  readonly boxesTaken: number | null;
  /** Cues heard where something else happened (game/publicView.ts): a public event's beats, a Breach's moments. */
  readonly heard?: readonly HeardSound[];
  /** Riders who are no player: a road's escort on its horse (quests.ts `riders`). */
  readonly riders?: readonly Rider[];
}

/** A drop come to rest: where, and its rarity (none for ammunition). */
export interface Landing {
  readonly at: Point;
  readonly rarity: number | null;
}

/** The cues a drop lands with, from the game's own recordings: its thud, and a chime in its rarity's weight, a glass
 *  bell's tap for a Normal or a Magic, a small bell struck for a Rare, a deep bell for a Legendary or an Atheric. */
export function landingCues(rarity: number | null): string[] {
  if (rarity === null) return ['drop.land'];
  return ['drop.land', rarity <= 1 ? 'amb.breach.crystal' : rarity === 2 ? 'breach.bell.wake' : 'breach.toll'];
}

type Play = (audio: AudioContext, out: AudioNode, id: string, rate: number) => AudioBufferSourceNode | null;

/** A sound is as loud as it is this close (metres), fading by distance beyond; none is played farther than the most.
 *  Heard from the head in either view, a fight's sounds are whole within a blow's reach, and half as loud again as
 *  recorded: the open world's fights were heard too low. */
const NEAR_M = 4;
const FIGHT_LEVEL = 1.5;
const MOST_M = 40;
/** A public event's cues as they were: whole within 2 m, as recorded. */
const HEARD_NEAR_M = 2;
/** Steps, a horse's too, as the third-person camera heard them, 2 m behind and 0.5 m over the head: whole within 2 m,
 *  and two-thirds as loud as recorded, as the feet were 3 m from it. */
const STEP_NEAR_M = 2;
const STEP_LEVEL = 2 / 3;
const STEPS = /^(step|horse\.[a-z]+)\./;
/** A cue heard whole is heard this far, metres: a toll or a bell across a Breach's space. */
export const WHOLE_MOST_M = 160;
/** A cue heard where something else happened (a public event's) holds its voice this long at most (seconds), fading
 *  out over the last of it, so no long recording keeps a voice from the fight. */
export const HEARD_MOST_S = 5;
const HEARD_FADE_S = 0.5;
/** How long a voice given way to a nearer sound takes to fall silent, seconds: cut at once, it clicks. */
const GIVE_WAY_S = 0.03;
/** The most sounds at once: past it, the farthest gives way. */
const MOST_VOICES = 16;
/** An own orb's foreseen loosing is kept this long (ticks) behind the room's word, to know its word when it comes. */
const FORGET_CUED_TICKS = 120;
/** The same cue from the same fighter is heard once in this long (seconds), so a flurry is not a buzz. */
const GAP_S = 0.1;
/** How far a one-shot's pitch strays, as a share of it (half either way), and its level, in decibels, so a run of
 *  the same shot, blow or step is never heard as one recording over and over. */
const STRAY = 0.12;
const STRAY_DB = 3;
/** Cues whose pitch and level are their own, never strayed: the ambience's (a drop's chime among them), a Breach's
 *  notes and tolls, the story's, the interface's and a respawn. A cue played at a pitch asked for (a bell's note) keeps
 *  it too. A drop's thud strays, so several landing together are never one recording stacked. */
const STEADY = /^(amb|breach|story|ui|respawn)\b/;
/** A figure that moved farther than this in a frame was placed afresh, not walked. */
const LEAP_M = 3;
/** A shot or spell first seen within this many ticks of its start is heard starting. */
const FRESH_TICKS = 10;
/** An Anima's release is heard once a caster in this long (seconds): a Tempest's later orbs are the same cast. */
const ONE_RELEASE_S = 2;
const FOE_ALERT = 2;
/** Foes' voices, so a fight is never a din of them: at most FOE_VOICES begin within VOICE_WINDOW_S seconds besides a
 *  death, which is never kept back, an alert first, then a hurt and a swing (`VOICE_RANK`); and one foe's swing or
 *  hurt is heard once in VOICE_GAP_S. Only a fighter's voice that began counts: a raid's alarm is no foe's. */
const FOE_VOICES = 2;
const VOICE_WINDOW_S = 0.75;
const VOICE_GAP_S = 2;
const VOICE_RANK: Readonly<Record<string, number>> = { death: 0, alert: 1, hurt: 2, attack: 3 };
/** The rules' tick, seconds. */
const TICK_S = 1 / 60;

/** A fighter as last heard. */
interface Kept {
  readonly action: Action;
  readonly air: Air | null;
  readonly travelled: number;
  readonly at: Point;
  readonly drawn: boolean | null;
  readonly statuses: Partial<Record<StatusName, number>>;
  readonly alert: number;
}

/** A fighter as seen this frame. */
interface Seen {
  readonly id: number;
  readonly view: FighterView;
  readonly at: Point;
  readonly drawn: boolean | null;
  readonly statuses: Partial<Record<StatusName, number>>;
  readonly alert: number;
  /** A foe faction's own voice; none for a fighter on the players' side. */
  readonly voice: Voice | null;
}

/** The voice to stop for a new one `distance` away when `distances` already play: none while there is room, the
 *  farthest when the new one is nearer, else the new one itself ('new'). */
export function voiceToDrop(distances: readonly number[], distance: number, most = MOST_VOICES): number | 'new' | null {
  if (distances.length < most) return null;
  let farthest = 0;
  distances.forEach((each, index) => {
    if (each > (distances[farthest] ?? 0)) farthest = index;
  });
  return (distances[farthest] ?? 0) > distance ? farthest : 'new';
}

/**
 * The world's sounds, fed each frame with what the page already has. Each cue is heard where it happens through a
 * panner, the listener at the eye facing its yaw; every fighter's changes are read against the last frame's, so a
 * figure first seen makes no sound for what it was already doing.
 */
export class WorldSounds {
  private readonly live: () => WorldOutput | null;
  private readonly play: Play;
  private clock = 0;
  private readonly kept = new Map<number, Kept>();
  private readonly horses = new HorseSounds();
  private readonly spells = new Map<number, { kind: number; at: Point; age: number; life: number }>();
  private readonly released = new Map<number, number>();
  /** The player's own orbs heard as the page foresaw them leave the hand, by the room tick each was loosed at, and the
   *  room they were of: another room's ticks start again. */
  private cued: number[] = [];
  private cuedJoins = Number.NaN;
  private readonly heardAt = new Map<string, number>();
  private youngest = new Map<number, number>();
  private castSent: object | null = null;
  private boxesTaken: number | null = null;
  private down = false;
  private felled = false;
  private voices: { readonly source: AudioBufferSourceNode; readonly fade: GainNode; readonly distance: number }[] = [];
  /** When each foe voice in the last VOICE_WINDOW_S began, and when each foe last spoke, on `clock`. */
  private voiceStarts: number[] = [];
  private readonly spoke = new Map<number, number>();
  /** The seconds into a cue's recording its rush comes, which a swing's whoosh is started that far ahead of its blow
   *  for. */
  private readonly rush: (cue: string) => number;

  constructor(live: () => WorldOutput | null, play: Play = playSample, rush: (cue: string) => number = rushOfCue) {
    this.live = live;
    this.play = play;
    this.rush = rush;
  }

  frame(frame: WorldFrame): void {
    this.clock += frame.seconds;
    const hidden = typeof document !== 'undefined' && document.hidden;
    const output = frame.quiet || hidden ? null : this.live();
    if (output) listen(output.audio, frame.eye, frame.yaw);
    const heard: Heard[] = [];
    const hear = (cue: string | null, place: Point | null, key: number | null) => {
      if (cue && place) heard.push({ cue, at: place, key });
    };
    const seen = this.seen(frame);
    const byId = new Map(seen.map((one) => [one.id, one]));
    this.fighters(frame, seen, hear);
    this.horses.frame(heardRiders(frame), frame.seconds, frame.ground, hear);
    const { fight, walker } = frame;
    const spellLook = (id: number) => elementOfArt(fight.spells.arts.get(id));
    // A blow that kills is heard as its foe's death, not its hurt.
    const killed = new Set(frame.events.filter((event) => event.kind === EVENT.killed).map((event) => event.defender));
    for (const event of feltNow(frame.foreseen ?? [], frame.events)) {
      const [striker, defender] = [byId.get(event.striker), byId.get(event.defender)];
      const look = blowLook(event, { player: fight.player, own: walker.look, spellLook });
      const arms = { striker: striker?.view.arms ?? 0, defender: defender?.view.arms ?? 0, look };
      // The Warrens' hollow wall sounds hollow as it is struck, its own knock in place of a blow's.
      const wall = fight.foes.get(event.defender);
      if (wall && isHollowWall(wall) && event.kind === EVENT.hit) {
        if (defender) heard.push({ ...HOLLOW_KNOCK, at: defender.at, key: event.defender });
        continue;
      }
      for (const { cue, at } of eventCues(event, arms))
        hear(
          cue,
          (at === 'striker' ? striker : defender)?.at ?? null,
          at === 'striker' ? event.striker : event.defender,
        );
    }
    // A foe's voice answers the room's word, which alone knows whether a blow killed it.
    for (const event of frame.events) {
      const defender = byId.get(event.defender);
      const voice = defender?.voice;
      if (voice && event.kind === EVENT.killed) hear(voiceCue(voice, 'death', recorded), defender.at, event.defender);
      if (voice && event.kind === EVENT.hit && !killed.has(event.defender))
        hear(voiceCue(voice, 'hurt', recorded), defender.at, event.defender);
    }
    this.shots(frame, hear);
    this.spellsCast(fight, hear);
    for (const { at, rarity } of frame.landed) for (const cue of landingCues(rarity)) hear(cue, at, null);
    for (const { cue, at, rate, whole } of frame.heard ?? [])
      heard.push(whole ? { cue, at, key: null, rate, whole } : { cue, at, key: null, short: true, rate });
    if (this.boxesTaken !== null && (frame.boxesTaken ?? 0) > this.boxesTaken)
      hear('ammo.refill', walker.feet, fight.player);
    this.boxesTaken = frame.boxesTaken;
    const sent = fight.castSent;
    if (sent && sent !== this.castSent && isAnima(sent.spell)) hear('cast.charge', walker.feet, fight.player);
    this.castSent = sent;
    const own = fight.own;
    if (walker.pulled && own?.ammo === 0 && isGun(armsOf(own.arms).ranged))
      hear('gun.empty', walker.feet, fight.player);
    const down = own?.action.kind === 'dead' || fight.standing.kind === 'dead';
    if (this.down && !down) hear('respawn', walker.feet, fight.player);
    this.down = down;
    const fell = felled(own);
    // Felled through the guard, the guard's own break is the crack already heard.
    const cracked = frame.events.some((event) => event.kind === EVENT.guardBroken && event.defender === fight.player);
    for (const cue of fell && !this.felled ? FELLED_CUES : [])
      if (!(cracked && cue === 'guard.break')) hear(cue, walker.feet, fight.player);
    this.felled = fell;
    if (output) this.playHeard(output, heard, frame.eye);
  }

  /** Plays the frame's sounds: every one but a fighter's voice as it is, then foes' voices in their rank, each the
   *  gate lets begin (`FOE_VOICES`), counted once it has. */
  private playHeard(output: WorldOutput, heard: readonly Heard[], eye: Point): void {
    const play = (one: Heard) =>
      this.sound(output, one.cue, one.at, one.key, eye, one.short ?? false, one.rate, one.whole ?? false);
    const isVoice = (one: Heard): one is Heard & { readonly key: number } =>
      one.key !== null && one.cue.startsWith('foe.');
    const moment = (one: Heard) => one.cue.slice(one.cue.lastIndexOf('.') + 1);
    for (const one of heard) if (!isVoice(one)) play(one);
    this.voiceStarts = this.voiceStarts.filter((began) => this.clock - began < VOICE_WINDOW_S);
    const voices = heard
      .filter(isVoice)
      .sort((one, two) => (VOICE_RANK[moment(one)] ?? 0) - (VOICE_RANK[moment(two)] ?? 0));
    for (const one of voices) {
      const often = moment(one) === 'attack' || moment(one) === 'hurt';
      const last = this.spoke.get(one.key);
      if (moment(one) !== 'death' && this.voiceStarts.length >= FOE_VOICES) break;
      if ((often && last !== undefined && this.clock - last < VOICE_GAP_S) || !play(one)) continue;
      this.voiceStarts.push(this.clock);
      if (often) this.spoke.set(one.key, this.clock);
    }
  }

  /** Every fighter this frame: the player at their walker's feet, the others and the foes where they are drawn. */
  private seen({ fight, walker, others, foes }: WorldFrame): Seen[] {
    const placeOf = (placed: Placed | undefined, view: FighterView): Point =>
      placed ? [placed.x, placed.y, placed.z] : [view.x, view.y, view.z];
    const seen: Seen[] = [];
    const own = fight.own;
    if (own)
      seen.push({
        id: fight.player,
        view: own,
        at: walker.feet,
        // The weapon put away while an Anima holds the hands, as others' is (`dressNow`).
        drawn: walker.drawn && !animaHolds(own),
        statuses: own.statuses ?? {},
        alert: 0,
        voice: null,
      });
    for (const [id, other] of fight.others) {
      if (!other.fighter) continue;
      const view = fighterView(other.fighter);
      const placed = others.get(id);
      const drawn = placed?.dress.outfit.drawn ?? null;
      seen.push({ id, view, at: placeOf(placed, view), drawn, statuses: view.statuses ?? {}, alert: 0, voice: null });
    }
    for (const foe of fight.foes.values()) {
      const { id, view } = foe;
      seen.push({
        id,
        view,
        at: placeOf(foes.get(id), view),
        drawn: null,
        statuses: foe.statuses ?? {},
        // An ally's alert is the boarders' business: its cue is a foe noticing the player.
        alert: view.side === 'players' ? 0 : foe.alert,
        voice: view.side === 'players' ? null : voiceOf(foe.type, foe.faction),
      });
    }
    return seen;
  }

  /** Each fighter's changes since the last frame: its action, its air, its statuses, its weapon drawn or put away, its
   *  steps and a foe's alert. */
  private fighters(
    { fight, walker, ground, others }: WorldFrame,
    seen: readonly Seen[],
    hear: (cue: string | null, at: Point, key: number) => void,
  ): void {
    const present = new Set<number>();
    for (const one of seen) {
      const { id, view, at, drawn, statuses, alert, voice } = one;
      present.add(id);
      const kept = this.kept.get(id);
      const own = id === fight.player;
      const moved = kept ? Math.hypot(at[0] - kept.at[0], at[1] - kept.at[1]) : 0;
      const walked = kept && view.mode === 'ground' && moved < LEAP_M ? kept.travelled + moved : (kept?.travelled ?? 0);
      const travelled = own ? walker.walked : walked;
      const air = airCue(kept?.air ?? null, view.mode, view.z);
      this.kept.set(id, { action: view.action, air: air.air, travelled, at, drawn, statuses, alert });
      if (!kept) continue;
      // A crack of the Shadow Lashes is heard as the lash's own crack (`spellCues`), never a swing of the weapon away,
      // to its end.
      const lashing = cracking(statuses.lashes, view.action);
      const action = lashing ? null : actionCue(kept.action, view.action, view.arms, (cue) => this.rush(cue) / TICK_S);
      hear(action, at, id);
      // The player's own crack is heard as its predicted blow lands; the room's word on it is not heard again.
      if (own && crackLands(kept.action, view.action, statuses.lashes))
        for (const cue of spellCues(SPELLS.crack, recorded)) hear(cue, at, id);
      if (voice && action?.startsWith('swing.')) hear(voiceCue(voice, 'attack', recorded), at, id);
      hear(air.cue, at, id);
      for (const cue of statusCues(kept.statuses, statuses)) hear(cue, at, id);
      if (drawn !== null && kept.drawn !== null && drawn !== kept.drawn)
        hear(drawn ? 'weapon.draw' : 'weapon.sheathe', at, id);
      // A rider's horse is heard instead (`HorseSounds`), and one a Tempest holds aloft takes no steps.
      const riding = own ? walker.mounted : (others.get(id)?.anim.startsWith('horse') ?? false);
      const aloft = (statuses.tempest ?? 0) > 0;
      if (!riding && !aloft && stepsBetween(kept.travelled, travelled) > 0) hear(stepCue(at, ground), at, id);
      if (alert === FOE_ALERT && kept.alert !== FOE_ALERT)
        hear(voice ? voiceCue(voice, 'alert', recorded) : 'foe.alert', at, id);
    }
    for (const id of this.kept.keys())
      if (!present.has(id)) {
        this.kept.delete(id);
        this.spoke.delete(id);
      }
  }

  /** The shots: the player's own as their ticks let them go, everyone else's as a snapshot first carries them (each
   *  shooter's youngest shot grown younger is a new one), and where any stopped. */
  private shots({ fight, shots }: WorldFrame, hear: (cue: string | null, at: Point, key: number | null) => void): void {
    for (const fired of shots.fired) hear(shotCue(fired.ranged), fired.at, fight.player);
    const youngest = new Map<number, number>();
    for (const shot of fight.shots) {
      if (shot.owner === fight.player || (youngest.get(shot.owner) ?? Infinity) <= shot.age) continue;
      youngest.set(shot.owner, shot.age);
      const before = this.youngest.get(shot.owner);
      const fresh = before === undefined ? shot.age <= FRESH_TICKS : shot.age < before;
      if (fresh) hear(shotCue(shot.ranged), shot.muzzle ?? shot.at, shot.owner);
    }
    this.youngest = youngest;
    for (const struck of shots.struck) hear(struckCue(struck.surface, struck.ball), struck.at, null);
  }

  /** Each spell as it first appears, an Anima's release once a cast, a Tempest orb bursting on what it sought, and an
   *  Anima's end. The player's own orbs the page foresees (a fight it steps) are heard as they leave the raised hand,
   *  each once: the room's word on one plays no second cue. */
  private spellsCast(fight: HeardFight, hear: (cue: string | null, at: Point, key: number | null) => void): void {
    const own = fight instanceof Fighting ? ownLoosed(fight) : null;
    if (fight instanceof Fighting && fight.joins !== this.cuedJoins) [this.cued, this.cuedJoins] = [[], fight.joins];
    const cued = (tick: number) => this.cued.some((each) => Math.abs(each - tick) <= SAME_ORB_TICKS);
    for (const { tick, at } of own?.loosed ?? []) {
      if (cued(tick)) continue;
      this.cued.push(tick);
      for (const cue of spellCues(SPELLS.orb, recorded)) hear(cue, at, fight.player);
    }
    if (own) this.cued = this.cued.filter((tick) => tick >= own.roomTick - FORGET_CUED_TICKS);
    const present = fight.spells.spells;
    for (const [id, spell] of present) {
      const known = this.spells.has(id);
      this.spells.set(id, { kind: spell.kind, at: spell.at, age: spell.age, life: spell.life });
      if (known || spell.age > FRESH_TICKS) continue;
      if (own && spell.kind === SPELLS.orb && spell.caster === fight.player && cued(own.roomTick - spell.age)) continue;
      if (spell.kind === SPELLS.crack && spell.caster === fight.player) continue;
      if (isAnima(spell.kind)) {
        if (this.clock - (this.released.get(spell.caster) ?? -Infinity) < ONE_RELEASE_S) continue;
        this.released.set(spell.caster, this.clock);
        if (this.released.size > 64)
          for (const [each, when] of this.released) if (this.clock - when >= ONE_RELEASE_S) this.released.delete(each);
      }
      for (const cue of spellCues(spell.kind, recorded)) hear(cue, spell.at, spell.caster);
    }
    for (const [id, last] of this.spells)
      if (!present.has(id)) {
        this.spells.delete(id);
        if (orbBurst(last.kind, last.age, last.life)) hear('spell.orb', last.at, null);
        hear(animaEndCue(last.kind), last.at, null);
      }
  }

  /** Plays one cue at `place` through its own panner, at `rate` (a blow's strays a little), once its fighter has not
   *  just made it, within reach of the eye (farther for one heard `whole`) and room among the voices; an unpicked cue
   *  plays nothing. Answers whether it began. */
  private sound(
    output: WorldOutput,
    cue: string,
    place: Point,
    key: number | null,
    eye: Point,
    short = false,
    rate = 1,
    whole = false,
  ): boolean {
    if (key !== null) {
      const heardKey = `${key}|${cue}`;
      if (this.clock - (this.heardAt.get(heardKey) ?? -Infinity) < GAP_S) return false;
      this.heardAt.set(heardKey, this.clock);
      if (this.heardAt.size > 512)
        for (const [each, when] of this.heardAt) if (this.clock - when >= GAP_S) this.heardAt.delete(each);
    }
    const distance = Math.hypot(place[0] - eye[0], place[1] - eye[1], place[2] - eye[2]);
    // One heard whole ranks as near, so a far bell whose note tells the order is never the first to give way.
    const ranked = whole ? 0 : distance;
    const drop = voiceToDrop(
      this.voices.map((voice) => voice.distance),
      ranked,
    );
    const most = whole ? WHOLE_MOST_M : MOST_M;
    if (distance > most || drop === 'new') return false;
    const { audio, out } = output;
    const { near, level } = heardAs(cue, short || whole);
    const panner = audio.createPanner();
    Object.assign(panner, {
      panningModel: 'equalpower',
      distanceModel: 'inverse',
      refDistance: near,
      maxDistance: most,
    });
    // Placed in the listener's frame, whose origin the ambience may have moved to the player's ship.
    [panner.positionX.value, panner.positionY.value, panner.positionZ.value] = audioPoint(audio, place);
    panner.connect(out);
    const strays = rate === 1 && !STEADY.test(cue);
    // Every voice plays through a gain of its own, so one given way to another is faded out, never cut to a click.
    const fade = audio.createGain();
    fade.gain.value = level * (strays ? 10 ** (((Math.random() - 0.5) * STRAY_DB) / 20) : 1);
    fade.connect(panner);
    const source = this.play(audio, fade, cue, strays ? 1 + (Math.random() - 0.5) * STRAY : rate);
    if (!source) {
      fade.disconnect();
      panner.disconnect();
      return false;
    }
    if (short) {
      const end = audio.currentTime + HEARD_MOST_S;
      fade.gain.setValueAtTime(level, end - HEARD_FADE_S);
      fade.gain.linearRampToValueAtTime(0, end);
      source.stop(end);
    }
    const stopped = drop === null ? null : this.voices[drop];
    if (stopped) {
      stopped.fade.gain.setTargetAtTime(0, audio.currentTime, GIVE_WAY_S / 3);
      stopped.source.stop(audio.currentTime + GIVE_WAY_S);
      this.voices = this.voices.filter((voice) => voice !== stopped);
    }
    const voice = { source, fade, distance: ranked };
    this.voices.push(voice);
    source.addEventListener('ended', () => {
      this.voices = this.voices.filter((each) => each !== voice);
      fade.disconnect();
      panner.disconnect();
    });
    return true;
  }
}

/** How near a cue is heard whole (metres) and how loud then, a share of its recording: a step as the third-person
 *  camera heard it, a public event's cue (`heard`) as it was, and a fight's louder and whole within a blow's reach. */
export function heardAs(cue: string, heard: boolean): { readonly near: number; readonly level: number } {
  if (STEPS.test(cue)) return { near: STEP_NEAR_M, level: STEP_LEVEL };
  return heard ? { near: HEARD_NEAR_M, level: 1 } : { near: NEAR_M, level: FIGHT_LEVEL };
}

/** A sound heard this frame, with whose it is (a fighter's number, null for none) and whether it is held short (a
 *  public event's). */
interface Heard extends HeardSound {
  readonly key: number | null;
  readonly short?: true;
}

/** Everyone as their horse is heard: the player by their walker, every other player as they are drawn, and every
 *  other rider as given. */
function heardRiders({ fight, walker, others, riders = [] }: WorldFrame): Rider[] {
  const own = { id: fight.player, feet: walker.feet, mounted: walker.mounted, boosting: walker.boosting ?? 0 };
  return [own, ...ridersOf(others, fight.others), ...riders];
}
