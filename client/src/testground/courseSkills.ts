// The life skills on the course, played as the game plays them on foot (`game/foot.ts`): E at the tree, the rock or
// the patch begins its act (`footAct.ts`), the attack swings the tool, and the room pays the act said done; E at the
// pond casts the rod (`footFishing.ts`). Each frame gives the walker the tool or the rod in hand, and the view the
// course's nodes as worked (`courseShown.ts`), the act's sounds, its meter and the prompt for E.
import type { Fighting } from '../combat/fighting.ts';
import type { HeardSound } from '../combat/worldSounds.ts';
import { FootAct } from '../game/footAct.ts';
import { type Use, useAt } from '../game/footGear.ts';
import { FootFishing, movesOf } from '../game/fishing/footFishing.ts';
import type { Vec3 } from '../game/skills/contact.ts';
import type { NodeLook } from '../game/skills/nodeShapes.ts';
import { UsePrompt } from '../game/usePrompt.ts';
import type { LinesHeard } from '../network/anglerMessages.ts';
import type { GearState } from '../network/gearMessages.ts';
import { type Orbit, cameraOf } from '../editor/orbit.ts';
import type { Snapshot } from '../network/roomConnection.ts';
import type { Cards } from '../player/cards.ts';
import type { InputFrame } from '../player/input.ts';
import { headOf, shownBody } from '../player/player.ts';
import type { Walker } from '../player/walker.ts';
import type { FishingRules } from '../rules/fishingRules.ts';
import type { MovementRules } from '../rules/movementRules.ts';
import type { Node } from '../ui/node.ts';
import { COURSE_SIZES, type CourseNode, courseGround, courseLook } from './courseLooks.ts';
import { type CourseLaid, POND_SURFACE_M, courseMarks } from './courseShown.ts';

/** `gear` with the course's `ponds` standing at their water, drawn `POND_SURFACE_M` over the ground the room stands
 *  them on: the rod's float rides on it. */
const onWater = (gear: GearState, ponds: readonly CourseNode[]): GearState => ({
  ...gear,
  nodes: gear.nodes.map((node) =>
    ponds.some((pond) => pond.index === node.index) ? { ...node, z: node.z + POND_SURFACE_M } : node,
  ),
});

export class CourseSkills {
  private readonly act: FootAct;
  private readonly fishing: FootFishing;
  private readonly prompt = new UsePrompt();
  private readonly ground: ReturnType<typeof courseGround>;
  /** The tree, the rock and the patch as their acts work them, and the ponds. */
  private readonly looks: readonly NodeLook[];
  private readonly ponds: readonly CourseNode[];
  private readonly ask: (asked: Parameters<Fighting['askGear']>[0]) => void;
  private readonly fighting: Fighting;
  private readonly walker: Walker;
  private readonly movement: MovementRules;
  private readonly forge: Cards;
  private using: Use | null = null;
  private readonly laid: CourseLaid = { key: '', marks: [] };
  /** The gear last heard, and the same as the rod reads it (`onWater`). */
  private watered: readonly [GearState | null, GearState | null] = [null, null];
  /** Every line out or just ended, as the room last said. */
  private lines: LinesHeard = { anglers: [], acknowledged: 0 };

  /** The skills on `nodes` for `walker` (its moves drawn by `forge`), asked of the room through `fighting`, whose
   *  inputs carry the rod; a rock struck from the side of `from`. */
  constructor(
    played: { fighting: Fighting; walker: Walker; movement: MovementRules; forge: Cards },
    rules: Pick<FishingRules, 'fishStep' | 'seaAhead'>,
    nodes: readonly CourseNode[],
    from: readonly [number, number],
  ) {
    const { fighting } = played;
    [this.fighting, this.walker, this.movement, this.forge] = [fighting, played.walker, played.movement, played.forge];
    this.ask = (asked) => fighting.askGear(asked);
    this.act = new FootAct(this.ask);
    this.fishing = new FootFishing(rules);
    fighting.angling = this.fishing;
    this.ground = courseGround(nodes, from);
    this.looks = nodes.filter((node) => node.skill !== 'fishing').map((node) => courseLook(node, from));
    this.ponds = nodes.filter((node) => node.skill === 'fishing');
  }

  /** Whether the attack is the fight's: not while an act takes it for its blows. */
  get hands(): boolean {
    return !this.act.flow.working;
  }

  /** The room's word on every line near, from its snapshot. */
  hear(snapshot: Snapshot): void {
    const acknowledged = snapshot.players.find((seen) => seen.player === this.fighting.player)?.acknowledged ?? 0;
    this.lines = { anglers: snapshot.anglers ?? [], acknowledged };
  }

  /** One frame, `seconds` long, at `now` seconds, with the input `controls`, the gear as the room last sent it and the
   *  camera `camera`: E begins what was offered, the act and the rod step on, and the walker holds what they hold. */
  frame(controls: InputFrame, [now, seconds]: readonly [number, number], gear: GearState | null, camera: Orbit): void {
    const { walker, fighting } = this;
    const own = fighting.own;
    const body = shownBody(walker.player);
    const feet: Vec3 = [body.x, body.y, body.z];
    const mounted = walker.player.mounted;
    // The hands are free while the view is played and the player stands.
    const able = controls.locked && !!own && own.action.kind !== 'dead';
    if (controls.pressed('use') && this.using && able) {
      const gather = this.using.gather;
      if (gather) this.act.begin(gather, gear, this.ground);
      else this.using.run();
    }
    const shot = { eye: cameraOf(camera).eye, yaw: camera.yaw, pitch: camera.pitch, fov: 1, near: 0.1, far: 1000 };
    const head = headOf(walker.player, this.movement);
    const health = own?.health ?? 0;
    this.act.frame({ now, seconds, controls, gear, shot, head, feet, health, able: able && !mounted }, this.ground);
    walker.tool = this.act.held(movesOf(this.forge, walker.shownDress));
    this.fishing.heard(this.lines, fighting.player, now);
    const offered = useAt(feet[0], feet[1], {}, gear, this.ask, () => null, feet[2]);
    if (gear !== this.watered[0]) this.watered = [gear, gear && onWater(gear, this.ponds)];
    // The pointer freed for the panels is the game's menu open: it puts the line away.
    const menu = !controls.locked;
    const angler = { feet, able, mounted, menu, island: false, social: false, gear: this.watered[1] };
    // Use held for an act (a reap) is the act's: it casts no line.
    const fished = this.fishing.frame({ ...angler, held: controls.held('use') && !this.act.flow.node }, offered);
    walker.rod = this.fishing.held(movesOf(this.forge, walker.shownDress));
    this.using = this.act.using(fished);
    // How a line ended is told under E's deed, or in its place while nothing is offered.
    const [said] = this.fishing.said(now);
    const shown = said && this.using ? { ...this.using, under: this.using.under ?? said } : this.using;
    if (!shown && said) this.prompt.show(said, null, true);
    else this.prompt.showUse(shown, shown?.held ?? null);
  }

  /** The camera `camera` as drawn: dipped by the act's blow that landed, its aim left where it was. */
  drawnShot(camera: Orbit): Orbit {
    return this.act.look === 0 ? camera : { ...camera, pitch: camera.pitch + this.act.look };
  }

  /** The course's nodes as worked now (a spent one worked out, as the room says: `courseGround`), the act's own
   *  marks and every line near, seen from `eye`, at `now` seconds. */
  marks(eye: Vec3, now: number): number[] {
    const ponds = this.ponds;
    const water = (east: number, south: number) =>
      ponds.some((pond) => Math.hypot(pond.x - east, pond.y - south) <= COURSE_SIZES.pond) ? POND_SURFACE_M : 0;
    return [...courseMarks(this.looks, ponds, this.act.drawn, now, this.laid), ...this.fishing.marks(eye, now, water)];
  }

  /** The act's sounds this frame, heard where they happen. */
  get heard(): readonly HeardSound[] {
    return this.act.drawn.heard;
  }

  /** The act's meter in the crosshair's place, and the reel's over it. */
  get meters(): { readonly actMeter: Node | null; readonly overCrosshair: Node | null } {
    return { actMeter: this.act.meter, overCrosshair: this.fishing.meter() };
  }

  /** E's prompt in a view `width` by `height` CSS pixels; none while nothing is within reach. */
  promptNode(width: number, height: number): Node | null {
    return this.prompt.node({ width, height });
  }
}
