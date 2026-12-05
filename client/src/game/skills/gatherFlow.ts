// A life skill's act between E at a node and the room's word. E asks Gather; once the room takes it the act begins at
// the node's shape and the player's level, and is stepped every frame. Done, the room is told Gather done (clean or
// not); stopped, Stop gather. The room may say it is too soon: the word is said again once the least time has passed,
// and a second refusal lets it go. A refusal is held a moment for the prompt to say.
import { ASKS, type GearAsk, type GearState } from '../../network/gearMessages.ts';
import type { NodeLook } from './nodeShapes.ts';
import { type ActInput, type ActStep, type SkillAct, leastSeconds, startAct } from './skillAct.ts';

/** The room's answer that the least time has not passed (`gather/mod.rs`), and how long past that time from the
 *  room's answer the word is said again, seconds, so a page whose clock ran ahead says it once the room's has. */
export const NOT_YET = 103;
/** The room's answer that the player's full stock refuses the node (`asks.rs` `STOCK_FULL`). */
export const STOCK_FULL = 102;
export const GRACE_S = 0.25;
/** How long a refusal stays on the prompt, seconds. */
export const REFUSAL_S = 2.5;
/** How long an ask or a word of done waits for the room's answer before it is let go, seconds: an ask dropped, or
 *  made of a room since left for a rejoin, is never answered. */
export const UNHEARD_S = 5;

type Phase = 'asking' | 'working' | 'telling' | 'waiting';

/** What of the gear the flow reads: the room's answers, the nodes it stands for the player and those their full stock
 *  refuses. */
export type FlowGear = Pick<GearState, 'answered' | 'answer' | 'nodes' | 'full'>;

/** A frame of the flow: the frames' clock, the gear as it stands, and the act's input. */
export interface FlowFrame extends ActInput {
  readonly now: number;
  readonly gear: FlowGear | null;
}

export class GatherFlow {
  private phase: Phase | null = null;
  private look: NodeLook | null = null;
  private level = 0;
  private answered = 0;
  private startedAt = 0;
  private resendAt = 0;
  private resent = false;
  private clean = false;
  private refusedAt = -Infinity;
  private now = 0;
  /** When the room was last asked or told, on the frames' clock. */
  private sentAt = 0;
  /** The act worked, or once done the one whose work still answers (a tree still falling); none once refused. */
  act: SkillAct | null = null;
  /** The room's last refusal of a gather, by its answer number. */
  refused: number | null = null;
  private readonly ask: (asked: GearAsk) => void;
  /** Whether the room has taken the act's node from those standing since the act was told done: once it stands again
   *  (a new day, or the Test Ground's word), the act is let go and the node drawn whole. */
  private gone = false;

  constructor(ask: (asked: GearAsk) => void) {
    this.ask = ask;
  }

  /** Whether an act is being worked: the hands are its, the weapon put away. */
  get working(): boolean {
    return this.phase === 'working';
  }

  /** The node being asked of, worked or told of; null while none is. */
  get node(): NodeLook | null {
    return this.phase ? this.look : null;
  }

  /** The node whose work the act answers, while there is an act. */
  get worked(): NodeLook | null {
    return this.act ? this.look : null;
  }

  /** The refusal to say now, held a moment; null with none. */
  get refusal(): number | null {
    return this.now - this.refusedAt < REFUSAL_S ? this.refused : null;
  }

  /** E at a node: the room is asked to gather it for a character at `level`. Nothing while one is under way. */
  begin(look: NodeLook, level: number, gear: FlowGear | null): void {
    if (this.phase) return;
    this.ask({ kind: ASKS.gather, node: look.index });
    [this.phase, this.look, this.level, this.answered, this.act] = ['asking', look, level, gear?.answered ?? 0, null];
    [this.gone, this.sentAt] = [false, this.now];
  }

  /** Lets the act go, the room told: leaving the place, or anything that ends it outside a frame. */
  stop(): void {
    if (this.phase === 'working' || this.phase === 'asking') this.ask({ kind: ASKS.stopGather });
    [this.phase, this.act] = [null, null];
  }

  /** One frame: the room's word read, the act stepped. The act's frame, while there is one. */
  step(frame: FlowFrame): ActStep | null {
    this.now = frame.now;
    const { gear } = frame;
    // A count gone back is a room joined again, which counts its answers afresh: it holds no act of the page's.
    if (gear && gear.answered < this.answered) [this.phase, this.act, this.answered] = [null, null, gear.answered];
    const heard = gear !== null && gear.answered !== this.answered;
    if (gear && heard) this.answered = gear.answered;
    const answer = heard ? (gear?.answer ?? 0) : null;
    if (this.phase === 'asking' && answer !== null) this.started(answer);
    const look = this.look;
    if (this.phase === 'working' && look) {
      // A stock filled meanwhile ends it as the room's tick does (`gather_refused`), and says so.
      const full = gear?.full?.includes(look.index) ?? false;
      const standing = gear === null || (gear.nodes.some((node) => node.index === look.index) && !full);
      const step = this.act?.step({ ...frame, cancel: frame.cancel || !standing }) ?? null;
      // Told the room, so every other player hears the tree creak.
      if (step?.beats.includes('creak')) this.ask({ kind: ASKS.creak });
      if (step?.ended === 'done') {
        [this.clean, this.resent] = [step.clean, false];
        this.tell();
      } else if (step?.ended === 'stopped') {
        this.ask({ kind: ASKS.stopGather });
        [this.phase, this.act] = [null, null];
        if (full) this.refuse(STOCK_FULL);
      }
      return step;
    }
    if (this.phase === 'telling' && answer !== null) this.told(answer);
    if ((this.phase === 'asking' || this.phase === 'telling') && frame.now - this.sentAt > UNHEARD_S) {
      this.ask({ kind: ASKS.stopGather });
      [this.phase, this.act] = [null, null];
    }
    if (this.phase === 'waiting' && frame.now >= this.resendAt) this.tell();
    if (!this.phase && this.act && look && gear) {
      const stands = gear.nodes.some((node) => node.index === look.index);
      if (!stands) this.gone = true;
      else if (this.gone) [this.act, this.gone] = [null, false];
    }
    // Once ended, its clock still runs: a felled tree falls on.
    return this.act?.step({ ...frame, press: false, held: false }) ?? null;
  }

  private started(answer: number): void {
    const look = this.look;
    if (answer !== 0) return this.refuse(answer);
    if (!look?.shape || look.skill === 'fishing') {
      this.phase = null;
      return;
    }
    this.act = startAct(look.skill, this.level, { index: look.index, shape: look.shape });
    [this.phase, this.startedAt] = ['working', this.now];
  }

  private told(answer: number): void {
    if (answer === 0) {
      this.phase = null;
      return;
    }
    if (answer !== NOT_YET || this.resent) {
      this.act = null;
      if (answer === NOT_YET) this.ask({ kind: ASKS.stopGather });
      return this.refuse(answer);
    }
    const look = this.look;
    const plants = look?.shape?.kind === 'patch' ? look.shape.plants.length : 0;
    const least = look && look.skill !== 'fishing' ? leastSeconds(look.skill, plants) : 0;
    [this.phase, this.resent] = ['waiting', true];
    this.resendAt = Math.max(this.now, this.startedAt + least + GRACE_S);
  }

  private tell(): void {
    if (!this.look) return;
    this.ask({ kind: ASKS.gatherDone, node: this.look.index, slot: this.clean ? 1 : 0 });
    [this.phase, this.sentAt] = ['telling', this.now];
  }

  private refuse(answer: number): void {
    [this.phase, this.refused, this.refusedAt] = [null, answer, this.now];
  }
}
