// The life skills' acts on foot. E at a node begins one (`GatherFlow`); each frame it is stepped with the camera's look
// and the attack, and its answer drawn (`WorkScene`): the tool in hand, the meter over the crosshair, the look's dip,
// the plants and rocks worked, the marks and sounds. It is let go of on Escape, a window opened, a blow taken or the
// saddle. The look is the camera's, taken from beside the head in third person, so the reach is the body's own.
import type { GearNode, GearState } from '../network/gearMessages.ts';
import type { ToolHeld } from '../firstperson/toolPictures.ts';
import type { IsleShown } from '../islands/islePlan.ts';
import type { InputFrame } from '../player/input.ts';
import { answerText } from '../player/gear.ts';
import type { Shot } from './camera.ts';
import type { Use } from './footGear.ts';
import { levelAt } from './skills.ts';
import type { Vec3 } from './skills/contact.ts';
import { GatherFlow } from './skills/gatherFlow.ts';
import { type NodeLook, isleNodeLook, nodeLookOf } from './skills/nodeShapes.ts';
import { actNode } from './skills/actMeter.ts';
import type { Node } from '../ui/node.ts';
import type { Held } from '../player/walker.ts';
import { type ForgeMoves, SKILL_MOVES } from './skillMoves.ts';
import { type WorkDrawn, WorkScene } from './skills/workShown.ts';

const NOTHING: WorkDrawn = { worked: [], cracked: [], marks: [], heard: [] };

/** A frame on foot as the act reads it. */
export interface ActFrame {
  readonly now: number;
  readonly seconds: number;
  readonly controls: InputFrame;
  /** Whether the hands are free and nothing is paused, the player standing, not riding. */
  readonly able: boolean;
  readonly gear: GearState | null;
  readonly shot: Shot;
  readonly head: Vec3;
  readonly feet: Vec3;
  readonly health: number;
}

/** The ground the act works on: a node as its act works it, those the room says are spent for the player (by their
 *  numbers) as they stand worked out, and the floor's height under a point. */
export interface ActGround {
  look(node: GearNode): NodeLook;
  spent(spent: readonly number[]): readonly NodeLook[];
  readonly floor: (east: number, south: number) => number;
}

/** The ground of `isle` where the player stands on one, the floor under it `floor`: its pieces worked as the island
 *  shows them, else each node's picture on the floor. */
export const isleGround = (isle: IsleShown | null, floor: ActGround['floor']): ActGround => ({
  look: (node) => nodeLookOf(node, isle, floor),
  spent: (spent) => (isle ? spent.flatMap((node) => isleNodeLook(isle, node) ?? []) : []),
  floor,
});

/** Where the look is taken from: the camera's eye moved along its look to abreast of the head. */
export function actEye(shot: Pick<Shot, 'eye' | 'yaw' | 'pitch'>, head: Vec3): Vec3 {
  const level = Math.cos(shot.pitch);
  const along = [Math.sin(shot.yaw) * level, -Math.cos(shot.yaw) * level, -Math.sin(shot.pitch)] as const;
  const ahead =
    (head[0] - shot.eye[0]) * along[0] + (head[1] - shot.eye[1]) * along[1] + (head[2] - shot.eye[2]) * along[2];
  return [shot.eye[0] + along[0] * ahead, shot.eye[1] + along[1] * ahead, shot.eye[2] + along[2] * ahead];
}

export class FootAct {
  readonly flow: GatherFlow;
  private readonly scene = new WorkScene();
  private health = Infinity;
  /** The work drawn this frame, the tool in hand (none but while working), the look's dip and the meter. */
  drawn: WorkDrawn = NOTHING;
  tool: ToolHeld | null = null;
  look = 0;
  meter: Node | null = null;
  private floor: ActGround['floor'] | undefined;
  /** The room's last word on the gear, and the nodes it says lie spent and stand, worked out once a word: a Foot's
   *  ground is its own for its life. */
  private heard: {
    readonly gear: GearState | null;
    readonly spent: readonly NodeLook[];
    readonly standing: ReadonlySet<number>;
  } | null = null;

  constructor(ask: ConstructorParameters<typeof GatherFlow>[0]) {
    this.flow = new GatherFlow(ask);
  }

  /** E at `node`: its act asked for, the node as `ground` shows it. */
  begin(node: GearNode, gear: GearState | null, ground: ActGround): void {
    const level = levelAt(gear?.standing?.skillXp[node.skill] ?? 0);
    this.floor = ground.floor;
    this.flow.begin(ground.look(node), level, gear);
  }

  /** What E offers: nothing while an act is under way; with the room's refusal of one beneath it a moment. */
  using(use: Use | null): Use | null {
    if (this.flow.node) return null;
    const refused = this.flow.refusal;
    return use && refused !== null ? { ...use, under: answerText(refused) } : use;
  }

  frame(frame: ActFrame, ground: ActGround): void {
    const { controls, gear, shot } = frame;
    const hurt = frame.health < this.health;
    this.health = frame.health;
    const eye = actEye(shot, frame.head);
    const input = { ...frame, eye, yaw: shot.yaw, pitch: shot.pitch, cancel: !frame.able || hurt };
    const step = this.flow.step({ ...input, press: controls.pressed('swing'), held: controls.held('use') });
    if (this.heard?.gear !== gear) {
      const standing = new Set(gear?.nodes.map((node) => node.index));
      this.heard = { gear, spent: ground.spent(gear?.spent ?? []), standing };
    }
    const { spent, standing } = this.heard;
    const { act, worked: look } = this.flow;
    const floor = this.floor;
    this.drawn = this.scene.frame({ now: frame.now, act, look, step, spent, standing, eye, feet: frame.feet, floor });
    const working = this.flow.working;
    [this.tool, this.look] = [working ? (step?.tool ?? null) : null, step?.look ?? 0];
    this.meter = working ? actNode(act?.view ?? null) : null;
  }

  /** The tool in hand while an act is under way, and the figure's move swinging it with the hands' swing, where the
   *  forge draws it whole for the dress (`moves`); null while nothing is worked. */
  held(moves: ForgeMoves): Held | null {
    const [tool, skill] = [this.tool, this.flow.act?.skill];
    if (!tool || !skill) return null;
    const { move } = SKILL_MOVES[skill];
    return { tool, move: moves.drawsWhole(move) ? { anim: move, progress: tool.strike ?? 0 } : null };
  }

  /** The shot as drawn: dipped by the blow that landed, the aim left where it was. */
  drawnShot<Drawn extends Shot>(shot: Drawn): Drawn {
    return this.look === 0 ? shot : { ...shot, pitch: shot.pitch + this.look };
  }
}
