// A life skill's act at a node, as the game frame runs it: begun once the room answers Gather, stepped each frame with
// the frame's input, ended done (the caller asks GatherDone, clean or not) or stopped (StopGather: Escape, walking
// off, Use let go of a reap; nothing lost). Each frame answers the tool's frame for the first person, the beats its
// sounds play on, and the look's dip as a blow lands; `view` is what the HUD draws (`actMeter.ts`).
import type { Tool, ToolHeld } from '../../firstperson/toolPictures.ts';
import { NODE_REACH_M } from '../footGear.ts';
import { CHOP, ChopAct } from './chopAct.ts';
import { type Aim, GLINT, GlintAct } from './glintAct.ts';
import { REAP, ReapAct } from './reapAct.ts';
import type { Beat } from './swing.ts';

export type Skill = 'forestry' | 'quarrying' | 'gathering';

/** The node worked: its number in the room (the one GatherDone names) and its middle, world metres (x east, y south,
 *  z up). */
export interface ActNode {
  readonly index: number;
  readonly at: readonly [number, number, number];
}

/** A frame's input: its length, attack pressed in it (an edge), Use held, Escape or a window opened, and the eye's
 *  place and look as the camera's shot has them (bearing from north and tilt below the horizon, radians). */
export interface ActInput {
  readonly seconds: number;
  readonly press: boolean;
  readonly held: boolean;
  readonly cancel: boolean;
  readonly eye: readonly [number, number, number];
  readonly yaw: number;
  readonly pitch: number;
}

/** What a frame of the act came to: ended done or stopped (null while it runs), whether it was clean, its beats, the
 *  tool's frame, and how far the look dips down this frame (radians, for the camera drawn, never the aim). */
export interface ActStep {
  readonly ended: 'done' | 'stopped' | null;
  readonly clean: boolean;
  readonly beats: readonly Beat[];
  readonly tool: ToolHeld;
  readonly look: number;
}

/** What the HUD shows: the chop's ring and band, the glint's points off the crosshair (degrees right and up), or the
 *  reap's hold; each with how far the act has come and the cue it says. */
export type ActView =
  | { readonly kind: 'chop'; readonly ring: number; readonly band: number; readonly inBand: boolean }
  | { readonly kind: 'glint'; readonly points: readonly Aim[]; readonly glint: number }
  | { readonly kind: 'reap'; readonly bruised: boolean };
export type ShownAct = ActView & { readonly progress: number; readonly cue: 'Clean' | 'Bruised' | null };

/** Each skill's tool. */
export const TOOL_OF: Readonly<Record<Skill, Tool>> = {
  forestry: 'woodaxe',
  quarrying: 'pickaxe',
  gathering: 'sickle',
};

/** The least time each act takes, seconds, as the room has it: it refuses an earlier finish, so a perfect act waits
 *  out the rest. A reap is its hold. */
export const LEAST_S: Readonly<Record<Skill, number>> = { forestry: 2, quarrying: 1.4, gathering: 2.5 };

/** The sound sheet's recording (content/audio/sounds.json) each beat plays, by skill; null where none is picked yet,
 *  a hook named for one. */
export const ACT_SOUNDS: Readonly<Record<Skill, Readonly<Record<Beat, string | null>>>> = {
  forestry: { swing: 'swing.heavy', land: 'hit.blade', clean: null, bruise: null, done: null },
  quarrying: { swing: 'swing.heavy', land: 'hit.blunt', clean: null, bruise: null, done: null },
  gathering: { swing: null, land: null, clean: null, bruise: null, done: null },
};

/** How far a landed blow dips the hands (design pixels) and the look (degrees), plain and clean, easing back over
 *  `seconds`: lighter than any weapon's, as a blow repeats every swing. */
export const BLOW_DIP = { hands: [2, 3], lookDeg: [0.4, 0.6], seconds: 0.12 } as const;
/** How far from a node's middle the body may stand before the act stops: the room's reach and a metre more. */
export const WALK_OFF_M = NODE_REACH_M + 1;
/** How long a clean blow's word stays up, seconds. */
const CUE_S = 0.6;

const DEGREE = Math.PI / 180;

/** Where the crosshair stands off a node's middle, degrees right and up, from the eye's place and look. */
export function aimAt(eye: ActInput['eye'], yaw: number, pitch: number, node: ActNode['at']): Aim {
  const [east, south, up] = [node[0] - eye[0], node[1] - eye[1], node[2] - eye[2]];
  const bearing = Math.atan2(east, -south);
  const below = Math.atan2(-up, Math.hypot(east, south));
  const turn = Math.atan2(Math.sin(yaw - bearing), Math.cos(yaw - bearing));
  return { yaw: turn / DEGREE, pitch: (below - pitch) / DEGREE };
}

export class SkillAct {
  readonly skill: Skill;
  readonly node: ActNode;
  private readonly chop: ChopAct | null;
  private readonly glint: GlintAct | null;
  private readonly reap: ReapAct | null;
  private elapsed = 0;
  private ended: ActStep['ended'] = null;
  /** Seconds since the last blow landed and whether it was clean; since the last clean blow. */
  private sinceLanded = Infinity;
  private landedClean = false;
  private sinceClean = Infinity;
  private aim: Aim = { yaw: 0, pitch: 0 };

  constructor(skill: Skill, level: number, node: ActNode, random: () => number = Math.random) {
    [this.skill, this.node] = [skill, node];
    this.chop = skill === 'forestry' ? new ChopAct(level) : null;
    this.glint = skill === 'quarrying' ? new GlintAct(level, random) : null;
    this.reap = skill === 'gathering' ? new ReapAct() : null;
  }

  /** One frame. Once ended it stays ended, with no beats. */
  step(input: ActInput): ActStep {
    const seconds = Math.max(0, input.seconds);
    if (this.ended) return this.shown([]);
    this.elapsed += seconds;
    this.aim = aimAt(input.eye, input.yaw, input.pitch, this.node.at);
    const away = Math.hypot(input.eye[0] - this.node.at[0], input.eye[1] - this.node.at[1]) > WALK_OFF_M;
    const blows = this.chop ?? this.glint;
    const beats = this.chop
      ? this.chop.step(seconds, input.press)
      : this.glint
        ? this.glint.step(seconds, input.press, this.aim)
        : (this.reap?.step(seconds, input.held, {
            at: [input.eye[0], input.eye[1]],
            yaw: input.yaw / DEGREE,
            pitch: input.pitch / DEGREE,
          }) ?? []);
    this.sinceLanded += seconds;
    this.sinceClean += seconds;
    if (beats.includes('land')) [this.sinceLanded, this.landedClean] = [0, blows?.lastClean ?? false];
    if (beats.includes('clean')) this.sinceClean = 0;
    const machine = blows ?? this.reap;
    // A finished count waits out the room's least time and its last swing, so the tool is seen to land the blow.
    if (input.cancel || away || this.reap?.letGo) this.ended = 'stopped';
    else if (machine?.done && this.elapsed >= LEAST_S[this.skill] && !blows?.swing.busy) this.ended = 'done';
    return this.shown(beats);
  }

  /** How far the act has come, 0 to 1. */
  get progress(): number {
    if (this.reap) return Math.min(1, this.reap.held / REAP.holdS);
    return Math.min(1, (this.chop?.points ?? 0) / CHOP.need + (this.glint?.points ?? 0) / GLINT.need);
  }

  /** What the HUD draws now; none once ended. */
  get view(): ShownAct | null {
    if (this.ended) return null;
    const progress = this.progress;
    if (this.chop) {
      const { ring, band, inBand } = this.chop;
      const cue = this.sinceClean < CUE_S || (this.chop.done && this.chop.clean) ? 'Clean' : null;
      return { kind: 'chop', ring, band, inBand, progress, cue };
    }
    if (this.glint) {
      const points = GLINT.points.map(([yaw, pitch]) => ({ yaw: yaw - this.aim.yaw, pitch: pitch - this.aim.pitch }));
      const cue = this.sinceClean < CUE_S || (this.glint.done && this.glint.clean) ? 'Clean' : null;
      return { kind: 'glint', points, glint: this.glint.done ? -1 : this.glint.glint, progress, cue };
    }
    const bruised = this.reap?.bruised ?? false;
    return { kind: 'reap', bruised, progress, cue: bruised ? 'Bruised' : null };
  }

  /** The frame as stepped: once ended, the tool at rest and still. */
  private shown(beats: readonly Beat[]): ActStep {
    const blows = this.chop ?? this.glint;
    const dip = this.ended ? 0 : Math.max(0, 1 - this.sinceLanded / BLOW_DIP.seconds);
    const weight = this.landedClean ? 1 : 0;
    const tool: ToolHeld = {
      tool: TOOL_OF[this.skill],
      strike: this.ended ? null : (blows?.swing.share ?? null),
      reaping: this.reap && !this.ended ? this.reap.held : null,
      dip: dip * BLOW_DIP.hands[weight],
    };
    const clean = (blows ?? this.reap)?.clean ?? false;
    return { ended: this.ended, clean, beats, tool, look: dip * BLOW_DIP.lookDeg[weight] * DEGREE };
  }
}

/** Begins `skill`'s act at `node` for a character at `level` (0 to 100). */
export const startAct = (skill: Skill, level: number, node: ActNode, random: () => number = Math.random): SkillAct =>
  new SkillAct(skill, level, node, random);
