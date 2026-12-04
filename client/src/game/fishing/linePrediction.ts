// The player's own line, played ahead of the room as the body is: each input steps the page's act by the same rules
// the room runs, and each snapshot sets it to the room's act and steps the inputs the room has not yet taken again on
// it (crates/room/src/gather/fishing.rs runs the room's).
import type { FishingRules } from '../../rules/fishingRules.ts';
import { lineOut } from './fishAct.ts';

/** One input's buttons for the rod, by the input's number: Use held, the attack held, the look's bearing (degrees). */
interface Pressed {
  readonly sequence: number;
  readonly held: boolean;
  readonly attack: boolean;
  readonly yawDeg: number;
}

/** A look's bearing in degrees, as the room's `f64::to_degrees` makes it, to the bit. */
export const degreesOf = (radians: number): number => radians * (180 / Math.PI);

export class LinePrediction {
  /** The act as the page has it now; null with no line. */
  act: Float64Array | null = null;
  /** The number of the input that cast it, and the inputs since that the room has not yet shown taken. */
  private began = 0;
  private pressed: Pressed[] = [];
  /** The last input the room showed taken. */
  private acknowledged = 0;

  private readonly rules: Pick<FishingRules, 'fishStep'>;

  constructor(rules: Pick<FishingRules, 'fishStep'>) {
    this.rules = rules;
  }

  /** Whether the line is out. */
  get out(): boolean {
    return lineOut(this.act);
  }

  /** Casts with the input numbered `sequence`: a fresh act, Use just held. */
  cast(sequence: number, attack: boolean, yaw: number): void {
    this.began = sequence;
    this.pressed = [];
    this.act = null;
    this.step(sequence, true, attack, yaw);
  }

  /** Steps the act with the input numbered `sequence`, as the room will. */
  step(sequence: number, held: boolean, attack: boolean, yaw: number): void {
    const yawDeg = degreesOf(yaw);
    this.pressed.push({ sequence, held, attack, yawDeg });
    this.act = this.rules.fishStep(this.act, held, attack, yawDeg);
  }

  /** The room's word: its act for the player (none when it holds no line for them) after taking input `acknowledged`.
   *  The page's act becomes the room's with the inputs since stepped again on it; with no line in the room once it
   *  has taken the cast, the page's is gone too (refused, or let go). */
  heard(roomAct: Float64Array | null, acknowledged: number): void {
    // A count gone back is a room joined again, whose inputs are numbered afresh: it holds no line of the page's.
    if (acknowledged < this.acknowledged) [this.act, this.began, this.pressed] = [null, 0, []];
    this.acknowledged = acknowledged;
    this.pressed = this.pressed.filter((input) => input.sequence > acknowledged);
    // A cast the room has yet to take is the page's alone: a line it still tells of is the one before.
    if (acknowledged < this.began) return;
    if (roomAct === null) {
      this.act = null;
      return;
    }
    let act: Float64Array | null = roomAct;
    for (const input of this.pressed) act = this.rules.fishStep(act, input.held, input.attack, input.yawDeg);
    this.act = act;
  }
}
