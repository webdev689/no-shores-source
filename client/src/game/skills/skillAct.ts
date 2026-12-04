// A life skill's act at a node, as the game frame runs it: begun once the room answers Gather, stepped each frame with
// the frame's input, ended done (the caller asks GatherDone, clean or not) or stopped (StopGather: Escape or walking
// off; nothing lost). Each blow lands where the look meets the work, and a swing at the air counts nothing. Each frame
// answers the tool's frame for the first person, the beats its sounds play on, the look's dip and the blow that landed;
// `view` is what the HUD draws (`actMeter.ts`) and `work` how the work itself answers, for the renderer.
import type { Tool, ToolHeld, ToolMark } from '../../firstperson/toolPictures.ts';
import { NODE_REACH_M } from '../footGear.ts';
import { CHOP, ChopAct } from './chopAct.ts';
import { type NodeShape, type Vec3, groundPoint, lookAlong, rockContact, trunkContact } from './contact.ts';
import { CHIPS, chipsFor } from './flight.ts';
import { REAP, ReapAct } from './reapAct.ts';
import { STRIKE, StrikeAct } from './strikeAct.ts';
import { type Beat, SWING_S } from './swing.ts';
import { cutPoint, fallWay, shudderAt, shudderWay } from './treeFall.ts';
import { crackSeed } from '../../veinCrack.ts';

export type Skill = 'forestry' | 'quarrying' | 'gathering';

/** The node worked: its number in the room (the one GatherDone names) and its shape, world metres. */
export interface ActNode {
  readonly index: number;
  readonly shape: NodeShape;
}

/** A frame's input: its length, attack pressed in it (an edge), Use held, Escape or a window opened, the eye's place
 *  and look as the camera's shot has them (bearing from north and tilt below the horizon, radians), and where the feet
 *  stand: the steps and the walking off are the feet's, as a third-person eye moves with the look. */
export interface ActInput {
  readonly seconds: number;
  readonly press: boolean;
  readonly held: boolean;
  readonly cancel: boolean;
  readonly eye: Vec3;
  readonly feet: Vec3;
  readonly yaw: number;
  readonly pitch: number;
}

/** A blow that landed on the work this frame: where, the ground its chips fall to, how many it throws, and whether it
 *  was clean (in the cut, in the crack). */
export interface Struck {
  readonly at: Vec3;
  readonly floor: number;
  readonly chips: number;
  readonly clean: boolean;
}

/** What a frame of the act came to: ended done or stopped (null while it runs), whether it was clean, its beats, the
 *  tool's frame, how far the look dips down this frame (radians, for the camera drawn, never the aim), and the blow
 *  that landed in it. */
export interface ActStep {
  readonly ended: 'done' | 'stopped' | null;
  readonly clean: boolean;
  readonly beats: readonly Beat[];
  readonly tool: ToolHeld;
  readonly look: number;
  readonly struck: Struck | null;
}

/** A blow's flash on the crosshair as it lands: in the cut or the crack, elsewhere on the work, or at the air; and how
 *  long ago, seconds. */
export interface Flash {
  readonly tone: 'clean' | 'plain' | 'miss';
  readonly age: number;
}

/** What the HUD shows: the aim's ring for a blow (off the work, on it, or where a blow now lands clean), or whether a
 *  reap is bruised; each with its count as pips, those lit, a blow's flash and one line of hint. */
export type ActView =
  | { readonly kind: 'chop' | 'strike'; readonly ring: 'off' | 'work' | 'in' }
  | { readonly kind: 'reap'; readonly bruised: boolean };
export type ShownAct = ActView & {
  readonly pips: number;
  readonly lit: number;
  readonly flash: Flash | null;
  readonly hint: string | null;
};

/** How the work answers, for the renderer: a tree's cut (where on its bark, how deep), its shudder (the way along the
 *  ground and the lean, a share of its height) and its fall once felled (its way, and the seconds since); a rock's
 *  crack (the share it has spread, its pattern) and whether it broke; a patch's plants cut, in the order cut. */
export type WorkShown =
  | {
      readonly kind: 'tree';
      readonly cut: {
        readonly at: Vec3;
        readonly height: number;
        readonly bearing: number;
        readonly depth: number;
      } | null;
      readonly shudder: { readonly way: readonly [number, number]; readonly lean: number } | null;
      readonly felled: { readonly way: readonly [number, number]; readonly since: number } | null;
    }
  | {
      readonly kind: 'rock';
      readonly crack: number;
      readonly seed: number;
      readonly broken: boolean;
      /** The way along the ground to where its first blow was struck from: the crack spreads from that side. */
      readonly face: Vec3 | null;
    }
  | { readonly kind: 'patch'; readonly down: readonly number[] };

/** Each skill's tool, and the shape it works. */
export const TOOL_OF: Readonly<Record<Skill, Tool>> = {
  forestry: 'woodaxe',
  quarrying: 'pickaxe',
  gathering: 'sickle',
};
const SHAPE_OF: Readonly<Record<Skill, NodeShape['kind']>> = {
  forestry: 'tree',
  quarrying: 'rock',
  gathering: 'patch',
};

/** The cue (content/audio/freesound.json) each beat plays, by skill, silent until the owner picks its recording; null
 *  for none. A clean blow plays its own in place of the plain one. */
export const ACT_SOUNDS: Readonly<Record<Skill, Readonly<Record<Beat, string | null>>>> = {
  forestry: {
    swing: 'swing.heavy',
    land: 'skill.chop',
    clean: 'skill.chop.clean',
    creak: 'skill.tree.creak',
    bruise: null,
    done: 'skill.tree.fall',
  },
  quarrying: {
    swing: 'swing.heavy',
    land: 'skill.pick',
    clean: 'skill.pick.clean',
    creak: null,
    bruise: null,
    done: 'skill.rock.break',
  },
  gathering: {
    swing: 'skill.reap.swing',
    land: 'skill.reap.cut',
    clean: null,
    creak: null,
    bruise: 'skill.reap.trample',
    done: null,
  },
};

/** How far a landed blow dips the hands (design pixels) and the look (degrees), plain and clean, easing back over
 *  `seconds`: lighter than any weapon's, as a blow repeats every swing. */
export const BLOW_DIP = { hands: [2, 3], lookDeg: [0.4, 0.6], seconds: 0.12 } as const;
/** How far from a node's middle the body may stand before the act stops: the room's reach and a metre more. */
export const WALK_OFF_M = NODE_REACH_M + 1;
/** How long an act stands at most, seconds: a second under the room's thirty (`ACT_MOST_TICKS`), so it is let go here
 *  before the room drops it and its done is refused. */
export const ACT_MOST_S = 29;
/** How long a blow's flash stands, and the hint unchanged before it goes, seconds. */
export const FLASH_S = 0.42;
export const HINT_S = 2.5;

/** The least time an act can take from its start to its end, seconds: every blow clean, each swing run out. A patch
 *  takes a reap a plant. */
export const leastSeconds = (skill: Skill, plants: number): number =>
  skill === 'gathering'
    ? plants * REAP.swingS
    : Math.ceil((skill === 'forestry' ? CHOP.need : STRIKE.need) / 2) * SWING_S;

/** A node's middle, for how far the body may walk from it. */
export function middleOf(shape: NodeShape): Vec3 {
  if (shape.kind === 'tree') return shape.foot;
  if (shape.kind === 'rock') return shape.middle;
  const sum = shape.plants.reduce<[number, number, number]>(
    (total, plant) => [total[0] + plant[0], total[1] + plant[1], total[2] + plant[2]],
    [0, 0, 0],
  );
  const count = Math.max(1, shape.plants.length);
  return [sum[0] / count, sum[1] / count, sum[2] / count];
}

/** Where `point` stands off the look from `eye` (bearing `yaw`, tilt `pitch`): how far right of it and up, over how
 *  far ahead it is; null behind the eye. */
export function offLook(eye: Vec3, yaw: number, pitch: number, point: Vec3): ToolMark | null {
  const along = lookAlong(yaw, pitch);
  const step = [point[0] - eye[0], point[1] - eye[1], point[2] - eye[2]] as const;
  const ahead = step[0] * along[0] + step[1] * along[1] + step[2] * along[2];
  if (ahead <= 1e-3) return null;
  const right = step[0] * Math.cos(yaw) + step[1] * Math.sin(yaw);
  const up =
    step[0] * Math.sin(yaw) * Math.sin(pitch) - step[1] * Math.cos(yaw) * Math.sin(pitch) + step[2] * Math.cos(pitch);
  return [right / ahead, up / ahead];
}

export class SkillAct {
  readonly skill: Skill;
  readonly node: ActNode;
  readonly middle: Vec3;
  private readonly chop: ChopAct | null = null;
  private readonly strike: StrikeAct | null = null;
  private readonly reap: ReapAct | null = null;
  private elapsed = 0;
  private ended: ActStep['ended'] = null;
  /** Seconds since the last blow landed on the work and whether it was clean; the flash on the crosshair; the hint and
   *  how long it has stood. */
  private sinceLanded = Infinity;
  private landedClean = false;
  private flash: Flash | null = null;
  private hint: string | null = null;
  private hintAge = 0;
  /** The tree's shudder from the last blow on it, and its fall once felled: each its way along the ground, and when. */
  private shudder: { readonly way: readonly [number, number]; readonly from: number } | null = null;
  private felled: { readonly way: readonly [number, number]; readonly from: number } | null = null;
  /** A rock's side its first blow was struck from. */
  private face: Vec3 | null = null;
  /** The eye and its look as last stepped. */
  private eye: Vec3 = [0, 0, 0];
  private yaw = 0;
  private pitch = 0;

  constructor(skill: Skill, level: number, node: ActNode) {
    const shape = node.shape;
    if (SHAPE_OF[skill] !== shape.kind) throw new Error(`${skill} works a ${SHAPE_OF[skill]}, not a ${shape.kind}`);
    if (shape.kind === 'patch' && shape.plants.length === 0) throw new Error('a patch with no plants');
    [this.skill, this.node, this.middle] = [skill, node, middleOf(shape)];
    if (shape.kind === 'tree') this.chop = new ChopAct(level);
    else if (shape.kind === 'rock') this.strike = new StrikeAct(level);
    else this.reap = new ReapAct(shape.plants.length);
  }

  /** One frame. Once ended it stays ended, with no beats; its clock still runs, for a falling tree. */
  step(input: ActInput): ActStep {
    const seconds = Math.max(0, input.seconds);
    this.elapsed += seconds;
    if (this.ended) return this.shown([], null);
    [this.eye, this.yaw, this.pitch] = [input.eye, input.yaw, input.pitch];
    const landings = this.blows?.landings ?? 0;
    const beats = this.stepMachine(seconds, input);
    [this.sinceLanded, this.hintAge] = [this.sinceLanded + seconds, this.hintAge + seconds];
    if (this.flash) this.flash = { ...this.flash, age: this.flash.age + seconds };
    const struck = this.answer(beats, (this.blows?.landings ?? 0) > landings);
    const hint = this.hintNow();
    if (hint !== this.hint) [this.hint, this.hintAge] = [hint, 0];
    const away = Math.hypot(input.feet[0] - this.middle[0], input.feet[1] - this.middle[1]) > WALK_OFF_M;
    // A finished count waits out its last swing, so the tool is seen to land the blow.
    if (input.cancel || away || this.elapsed >= ACT_MOST_S) this.ended = 'stopped';
    else if (this.machine.done && !this.machine.swing.busy) this.ended = 'done';
    return this.shown(beats, struck);
  }

  /** How far the act has come, 0 to 1. */
  get progress(): number {
    if (this.reap) return this.reap.down.length / this.reap.plants;
    return Math.min(1, (this.chop?.points ?? 0) / CHOP.need + (this.strike?.points ?? 0) / STRIKE.need);
  }

  /** What the HUD draws now; none once ended. */
  get view(): ShownAct | null {
    if (this.ended) return null;
    const shown = {
      flash: this.flash && this.flash.age < FLASH_S ? this.flash : null,
      hint: this.hintAge < HINT_S ? this.hint : null,
    };
    if (this.reap) {
      const { plants, down, bruised } = this.reap;
      return { kind: 'reap', bruised, pips: plants, lit: down.length, ...shown };
    }
    const blows = this.blows;
    const need = this.chop ? CHOP.need : STRIKE.need;
    const ring = blows?.inBand ? 'in' : blows?.contact?.on ? 'work' : 'off';
    return { kind: this.chop ? 'chop' : 'strike', ring, pips: need, lit: Math.min(need, blows?.points ?? 0), ...shown };
  }

  /** How the work answers now. A stopped act leaves it as it was: the cut closed, the crack gone, the plants up. */
  get work(): WorkShown {
    const [shape, stopped] = [this.node.shape, this.ended === 'stopped'];
    if (this.strike) {
      const [crack, seed] = [stopped ? 0 : this.strike.opened, crackSeed(`${this.node.index}`)];
      return { kind: 'rock', crack, seed, broken: this.strike.opened >= 1, face: this.face };
    }
    if (this.reap) return { kind: 'patch', down: stopped ? [] : [...this.reap.down] };
    const felled = this.felled && !stopped ? { way: this.felled.way, since: this.elapsed - this.felled.from } : null;
    if (stopped || felled || shape.kind !== 'tree') return { kind: 'tree', cut: null, shudder: null, felled };
    const cut = this.chop?.cut && this.chop.depth > 0 ? this.chop.cut : null;
    const lean = this.shudder ? shudderAt(this.elapsed - this.shudder.from) : 0;
    return {
      kind: 'tree',
      cut: cut && { ...cut, at: cutPoint(shape.foot, cut, shape.radius), depth: this.chop?.depth ?? 0 },
      shudder: this.shudder && lean !== 0 ? { way: this.shudder.way, lean } : null,
      felled: null,
    };
  }

  private get blows(): ChopAct | StrikeAct | null {
    return this.chop ?? this.strike;
  }

  private get machine(): ChopAct | StrikeAct | ReapAct {
    return (this.chop ?? this.strike ?? this.reap) as ChopAct | StrikeAct | ReapAct;
  }

  /** The frame's look against the work, and the act's machine stepped on it. */
  private stepMachine(seconds: number, input: ActInput): Beat[] {
    const { eye, feet, press, held } = input;
    const along = lookAlong(input.yaw, input.pitch);
    const shape = this.node.shape;
    if (this.chop && shape.kind === 'tree') {
      const trunk = { radius: shape.radius + CHOP.bark, low: CHOP.low, reach: CHOP.reach };
      const contact = trunkContact(eye, along, shape.foot, { ...trunk, high: Math.min(CHOP.high, shape.height) });
      return this.chop.step(seconds, press, contact);
    }
    if (this.strike && shape.kind === 'rock')
      return this.strike.step(seconds, press, rockContact(eye, along, shape.middle, shape.radius));
    if (this.reap && shape.kind === 'patch') {
      const ground = this.middle[2];
      const look = groundPoint(eye, along, ground, REAP.lookM);
      return this.reap.step(seconds, press, held, { look, places: shape.plants, feet: [feet[0], feet[1], ground] });
    }
    return [];
  }

  /** What a landed blow sets going: the look's dip, the flash, the tree's shudder and fall, and the blow's chips. A
   *  swing at the air flashes dim and sets nothing else going. */
  private answer(beats: readonly Beat[], swungDown: boolean): Struck | null {
    const shape = this.node.shape;
    const clean = beats.includes('clean');
    if (this.reap) {
      const plant = this.reap.struck;
      if (!beats.includes('land') || !plant) return null;
      this.flash = { tone: this.reap.bruised ? 'plain' : 'clean', age: 0 };
      return { at: plant, floor: plant[2], chips: CHIPS.plain, clean: false };
    }
    if (!beats.includes('land')) {
      if (swungDown) this.flash = { tone: 'miss', age: 0 };
      return null;
    }
    [this.sinceLanded, this.landedClean, this.flash] = [0, clean, { tone: clean ? 'clean' : 'plain', age: 0 }];
    const done = beats.includes('done');
    if (shape.kind === 'rock' && !this.face) {
      const [east, south] = fallWay(shape.middle, this.eye);
      this.face = [0 - east, 0 - south, 0]; // toward the striker; `0 -` keeps a negative zero out
    }
    if (shape.kind === 'tree') {
      this.shudder = { way: shudderWay(shape.foot, this.eye), from: this.elapsed };
      if (done) this.felled = { way: fallWay(shape.foot, this.eye), from: this.elapsed };
    }
    const floor = shape.kind === 'tree' ? shape.foot[2] : shape.kind === 'rock' ? shape.middle[2] - shape.radius : 0;
    const aimed = this.blows?.struck;
    return aimed ? { at: aimed, floor, chips: chipsFor(done && shape.kind === 'rock', clean), clean } : null;
  }

  /** The one line of hint under the crosshair. */
  private hintNow(): string {
    if (this.reap) return this.reap.bruised ? 'Bruised. Stand clear of the plants' : 'Reap the plant you look at';
    const blows = this.blows;
    const astray = blows?.last === 'miss' && !blows.contact?.on;
    if (this.chop) {
      if (astray) return 'Aim at the trunk';
      if (this.chop.creaked) return 'It creaks. Keep chopping';
      return this.chop.cut ? 'Chop into the cut for a clean fell' : 'Chop where you aim';
    }
    if (astray) return 'Aim at the rock';
    return (this.strike?.strikes ?? 0) > 0 ? 'Strike the crack' : 'Strike the heart of the rock';
  }

  /** The frame as stepped: once ended, the tool at rest and still. A blow's tool is moved onto where it was aimed, the
   *  sickle's up the stems of its plant. */
  private shown(beats: readonly Beat[], struck: Struck | null): ActStep {
    const machine = this.machine;
    const dip = this.ended ? 0 : Math.max(0, 1 - this.sinceLanded / BLOW_DIP.seconds);
    const weight = this.landedClean ? 1 : 0;
    const share = this.ended ? null : machine.swing.share;
    const aimed = machine.struck;
    const lift = this.reap ? REAP.hookUpM : 0;
    const mark =
      share !== null && aimed ? offLook(this.eye, this.yaw, this.pitch, [aimed[0], aimed[1], aimed[2] + lift]) : null;
    const tool: ToolHeld = { tool: TOOL_OF[this.skill], strike: share, dip: dip * BLOW_DIP.hands[weight], mark };
    const clean = this.ended !== 'stopped' && machine.clean;
    return { ended: this.ended, clean, beats, tool, look: dip * BLOW_DIP.lookDeg[weight] * DEGREE, struck };
  }
}

const DEGREE = Math.PI / 180;

/** Begins `skill`'s act at `node` for a character at `level` (0 to 100). */
export const startAct = (skill: Skill, level: number, node: ActNode): SkillAct => new SkillAct(skill, level, node);
