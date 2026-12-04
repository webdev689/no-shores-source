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
import { type Use, skillLevel } from './footGear.ts';
import type { Vec3 } from './skills/contact.ts';
import { GatherFlow } from './skills/gatherFlow.ts';
import { isleNodeLook, nodeLookOf } from './skills/nodeShapes.ts';
import { actNode } from './skills/actMeter.ts';
import type { Node } from '../ui/node.ts';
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
  private floor: ((east: number, south: number) => number) | undefined;

  constructor(ask: ConstructorParameters<typeof GatherFlow>[0]) {
    this.flow = new GatherFlow(ask);
  }

  /** E at `node`: its act asked for, on `isle` where the player stands on one, the floor under it `floor`. */
  begin(node: GearNode, gear: GearState | null, isle: IsleShown | null, floor: (x: number, y: number) => number): void {
    const level = skillLevel(gear?.standing?.skillXp[node.skill] ?? 0);
    this.floor = floor;
    this.flow.begin(nodeLookOf(node, isle, floor), level, gear);
  }

  /** What E offers: nothing while an act is under way; with the room's refusal of one beneath it a moment. */
  using(use: Use | null): Use | null {
    if (this.flow.node) return null;
    const refused = this.flow.refusal;
    return use && refused !== null ? { ...use, under: answerText(refused) } : use;
  }

  frame(frame: ActFrame, isle: IsleShown | null): void {
    const { controls, gear, shot } = frame;
    const hurt = frame.health < this.health;
    this.health = frame.health;
    const eye = actEye(shot, frame.head);
    const input = { ...frame, eye, yaw: shot.yaw, pitch: shot.pitch, cancel: !frame.able || hurt };
    const step = this.flow.step({ ...input, press: controls.pressed('swing'), held: controls.held('use') });
    const spent = isle ? (gear?.spent ?? []).flatMap((node) => isleNodeLook(isle, node) ?? []) : [];
    const standing = new Set(gear?.nodes.map((node) => node.index));
    const { act, worked: look } = this.flow;
    const floor = this.floor;
    this.drawn = this.scene.frame({ now: frame.now, act, look, step, spent, standing, eye, feet: frame.feet, floor });
    const working = this.flow.working;
    [this.tool, this.look] = [working ? (step?.tool ?? null) : null, step?.look ?? 0];
    this.meter = working ? actNode(act?.view ?? null) : null;
  }

  /** The shot as drawn: dipped by the blow that landed, the aim left where it was. */
  drawnShot<Drawn extends Shot>(shot: Drawn): Drawn {
    return this.look === 0 ? shot : { ...shot, pitch: shot.pitch + this.look };
  }
}
