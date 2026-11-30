// A story mission's boss's moments in its run (content/quests/missions.json's `boss`): as a player first sees the
// dig's floor while their story is at its fight, the boss's waking is said (`wakes`) and the view takes a short look
// at him across the pit as he speaks, easing back to the player's own before the fight; and each time he calls his
// own to him, the room standing the foes he calls (`BRINGER.called`), his call is barked (`calls`). A company's
// latecomer, whose story catches up on the fights cleared, hears him wake as they first come onto the floor.
import { BRINGER, type FoeArrival } from '../network/arrivalMessages.ts';
import type { QuestState } from '../network/questMessages.ts';
import { BOSS_RANK } from '../rules/roster.ts';
import { lookAt, smooth } from '../cinema/rail.ts';
import { panShot, type Shot } from './camera.ts';
import { motionReduced } from '../plus/kit.ts';
import { digOf, SHEAR_HEAD_M, shearFeet } from './dungeonDig.ts';
import { type DungeonLayout, floorOf, STOREY_M } from './dungeonLayout.ts';
import { MISSIONS } from './missions.ts';
import { met, walked } from './quests/questBook.ts';

type Point3 = readonly [number, number, number];

/** A foe as the moments see it: its number, its rank, where it stands and how it arrives while it does. */
export interface FoeSeen {
  readonly id: number;
  readonly rank: number;
  readonly at: Point3;
  readonly arrival?: FoeArrival | null;
}

/** What the moments read each frame: the run's layout (none out of a dungeon), the player's story, their feet, the
 *  foes standing and the page's clock (seconds). */
export interface BossHere {
  readonly layout: DungeonLayout | null;
  readonly story: QuestState | null | undefined;
  readonly feet: Point3;
  readonly foes: Iterable<FoeSeen>;
  readonly now: number;
  /** Whether he has fallen already (the portal home open): then he wakes for no one. */
  readonly fallen?: boolean;
  /** The scene being said now (`Quests.sayingNow`): the look waits for his waking's line to begin. None told, it
   *  begins as he wakes. */
  readonly saying?: string | null;
}

/** The look across the pit: how long it holds, how long it eases in and out (s), how long it waits for the boss to be
 *  seen once he wakes (s); how near him the player may come before it eases back at once, the eye's height and how
 *  far back from the pit's edge it stands, and how far every sight line to him keeps off a shear leg's middle (m);
 *  and how far round the pit from his side the eye stands at the least (radians). */
export const LOOK = {
  hold: 3.2,
  ease: 0.5,
  wait: 2.5,
  near: 4.5,
  up: 1.9,
  back: 0.9,
  clear: 0.4,
  across: 1.9,
} as const;
/** A call barked once for every bout of foes he calls: the next no sooner than this after the last (s). */
export const BARK_APART_S = 6;

/** What a development page's picture driver stages (`__qaBoss`, qaViews.ts), as a page played alone has no story:
 *  the story taken as at the boss's fight, and his call barked on the next frame as a bout's would be. */
export const QA_BOSS = { atFight: false, call: false };

export class BossMoments {
  private layout: DungeonLayout | null = null;
  private woke = false;
  /** Woken, his line not yet begun. */
  private heard = false;
  private wokeAt: number | null = null;
  private look: { readonly boss: number; readonly from: number; until: number } | null = null;
  private readonly called = new Set<number>();
  private barked = -Infinity;
  /** Where the look stands him and the player, and its eye once chosen, kept for the whole look so the view never
   *  jumps as either moves and the legs' clearances are worked out once. */
  private shown: { readonly boss: Point3; readonly feet: Point3; eye?: Point3 } | null = null;

  /** The scenes the boss's moments bring on this frame, in order. */
  frame(here: BossHere): string[] {
    if (here.layout !== this.layout) this.forget(here.layout);
    const mission = here.layout?.mission && MISSIONS.find((each) => each.id === here.layout?.mission?.id);
    if (!mission || !here.layout) return [];
    const said: string[] = [];
    const foes = [...here.foes];
    const boss = foes.find((foe) => foe.rank >= BOSS_RANK);
    const fight = QA_BOSS.atFight || atFight(here.story, mission.boss.place);
    if (!this.woke && !here.fallen && fight && onFloor(here.layout, here.feet)) {
      this.woke = true;
      this.heard = true;
      if (mission.boss.wakes) said.push(mission.boss.wakes);
    }
    // The look waits for his line to begin, so it frames him as he speaks.
    const begun = here.saying === undefined || !mission.boss.wakes || here.saying === mission.boss.wakes;
    if (this.heard && begun) [this.heard, this.wokeAt] = [false, here.now];
    // The look begins once he is seen, unless he never is soon after.
    if (this.wokeAt !== null && boss && !this.look) {
      this.look = { boss: boss.id, from: here.now, until: here.now + LOOK.ease + LOOK.hold };
      this.wokeAt = null;
    }
    if (this.wokeAt !== null && here.now - this.wokeAt > LOOK.wait) this.wokeAt = null;
    for (const foe of foes) {
      if (foe.arrival?.kind !== BRINGER.called || this.called.has(foe.id)) continue;
      this.called.add(foe.id);
      // A bout called while another scene is said goes unbarked, and starts no wait for the next.
      const busy = here.saying !== undefined && here.saying !== null;
      if (here.now - this.barked < BARK_APART_S || !mission.boss.calls || busy) continue;
      this.barked = here.now;
      said.push(mission.boss.calls);
    }
    if (QA_BOSS.call && mission.boss.calls) {
      [QA_BOSS.call, this.barked] = [false, here.now];
      said.push(mission.boss.calls);
    }
    const looked = this.look && foes.find((foe) => foe.id === this.look?.boss);
    if (this.look && looked) {
      // Under reduced motion the framing holds still where it was first cut to: it never drifts after him.
      if (!this.shown || !motionReduced()) this.shown = { boss: looked.at, feet: here.feet, eye: this.shown?.eye };
      // He comes on: the view is the player's again at once, easing back.
      const near = Math.hypot(looked.at[0] - here.feet[0], looked.at[1] - here.feet[1]) < LOOK.near;
      if (near && here.now > this.look.from + LOOK.ease) this.look.until = Math.min(this.look.until, here.now);
    }
    // Lost from a snapshot for a frame, he is looked at where last seen until the look ends.
    if (this.look && here.now > this.look.until + LOOK.ease) [this.look, this.shown] = [null, null];
    return said;
  }

  /** The view at `now`: the player's own `own`, or the look across the pit at him eased over it. */
  shot(own: Shot, now: number): Shot {
    const { look, shown, layout } = this;
    if (!look || !shown || !layout) return own;
    // Under reduced motion the view cuts to the look and back again, with no ease, ending as the eased look would.
    const share = motionReduced()
      ? Number(now >= look.from && now <= look.until)
      : smooth((now - look.from) / LOOK.ease) * (1 - smooth((now - look.until) / LOOK.ease));
    if (share <= 0) return own;
    shown.eye ??= acrossThePit(own, layout, shown.boss, shown.feet).eye;
    return panShot(own, { ...own, eye: shown.eye, ...lookAt(shown.eye, chestOf(shown.boss)) }, share);
  }

  /** How a moment's scene takes its turn among the scenes waiting (`Quests.moment`): his waking ahead of them all,
   *  a call at once or never, as a bark of the moment is never heard late. */
  turnOf(scene: string): 'first' | 'now' {
    const mission = MISSIONS.find((each) => each.id === this.layout?.mission?.id);
    return scene === mission?.boss.calls ? 'now' : 'first';
  }

  /** Whether the look holds the view now. */
  get looking(): boolean {
    return this.look !== null;
  }

  private forget(layout: DungeonLayout | null): void {
    this.layout = layout;
    [this.woke, this.heard, this.wokeAt, this.look, this.shown] = [false, false, null, null, null];
    this.barked = -Infinity;
    this.called.clear();
  }
}

/** Whether a story is at a boss's fight: its task's `clear` there not yet met. */
function atFight(story: QuestState | null | undefined, place: string): boolean {
  const now = walked(story);
  return (
    now?.task.goals.some(
      (goal, index) => goal.kind === 'clear' && goal.place === place && !met(goal, now.counts[index] ?? 0),
    ) ?? false
  );
}

/** The places of a mission's fights a story has seen cleared: each `clear` goal of its tasks before the one it is at,
 *  and each met in that one. The room tells every player in the run each fight cleared, a latecomer's too, so this is
 *  the run's own cleared state as the player's story keeps it. */
export function clearedFights(story: QuestState | null | undefined): ReadonlySet<string> {
  const known = story && CLEARED.get(story);
  if (known) return known;
  const found = clearedOf(story);
  if (story) CLEARED.set(story, found);
  return found;
}

/** Each story state's fights cleared, worked out once: a frame asks again until the room's word changes it. */
const CLEARED = new WeakMap<QuestState, ReadonlySet<string>>();

function clearedOf(story: QuestState | null | undefined): ReadonlySet<string> {
  const now = walked(story);
  if (!now || !story) return new Set();
  const before = now.quest.tasks.slice(0, Math.max(0, now.quest.tasks.indexOf(now.task)));
  const places = before.flatMap((task) =>
    task.goals.flatMap((goal) => (goal.kind === 'clear' && goal.place ? [goal.place] : [])),
  );
  now.task.goals.forEach((goal, index) => {
    if (goal.kind === 'clear' && goal.place && met(goal, now.counts[index] ?? 0)) places.push(goal.place);
  });
  return new Set(places);
}

/** Whether feet stand on the dig's floor: in its end room, on its storey. */
function onFloor(layout: DungeonLayout, [x, y, z]: Point3): boolean {
  const room = layout.rooms[layout.end];
  if (!room) return false;
  const side = layout.cell;
  const inside = x >= room.x * side && x <= (room.x + room.width) * side && y >= room.y * side;
  const floor = floorOf(layout, room.storey ?? 0);
  return inside && y <= (room.y + room.depth) * side && Math.abs(z - floor) < (layout.storeyM ?? STOREY_M) / 2;
}

/** The look at the boss across the pit: from the pit's edge on the player's side (or behind the player where the dig
 *  has no pit), at a standing head's height or a little under, on his chest, so his helm, face, mace, shield and feet
 *  are framed; turned round the pit as little as lets every line to them pass clear of the shear legs' timbers, and
 *  never round to his own side of it. */
export function acrossThePit(own: Shot, layout: DungeonLayout, boss: Point3, feet: Point3): Shot {
  const dig = digOf(layout);
  const storey = dig?.storeys.find((each) => each.pit);
  const pit = storey?.pit ?? null;
  const middle: Point3 = pit && storey ? [pit.at[0], pit.at[1], storey.floor] : boss;
  const [awayX, awayY] = [feet[0] - middle[0], feet[1] - middle[1]];
  const length = Math.hypot(awayX, awayY) || 1;
  const edge = pit ? Math.max(...pit.half) + LOOK.back : length + LOOK.back;
  const head: Point3 = [boss[0], boss[1], boss[2] + 1.6];
  const eyeAt = (turn: number, up: number): Point3 => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const [outX, outY] = [(awayX * cos - awayY * sin) / length, (awayX * sin + awayY * cos) / length];
    return [middle[0] + outX * edge, middle[1] + outY * edge, feet[2] + up];
  };
  const legs = pit
    ? shearFeet(pit).map(
        (foot) =>
          [
            [foot[0], foot[1], middle[2]],
            [pit.at[0], pit.at[1], middle[2] + SHEAR_HEAD_M],
          ] as const,
      )
    : [];
  // What the framing must hold clear of every leg: his helm, his face, his shoulders and the mace and shield held out
  // at his sides, his belt and his feet, seen from the eye; the side is square to the line from the eye.
  const framed = (eye: Point3): Point3[] => {
    const [toX, toY] = [boss[0] - eye[0], boss[1] - eye[1]];
    const apartXY = Math.hypot(toX, toY) || 1;
    const [sideX, sideY] = [-toY / apartXY, toX / apartXY];
    const part = (side: number, up: number): Point3 => [boss[0] + sideX * side, boss[1] + sideY * side, boss[2] + up];
    return [
      part(0, 2.05),
      head,
      part(-0.8, 1.2),
      part(0.8, 1.2),
      part(-0.55, 0.6),
      part(0.55, 0.6),
      part(0, 0.9),
      part(0, 0.1),
    ];
  };
  const clear = (eye: Point3) =>
    Math.min(Infinity, ...legs.flatMap(([from, to]) => framed(eye).map((point) => apart(eye, point, from, to))));
  // Across the pit from him: the eye's side of the pit at least this far round from his.
  const bossTurn = Math.atan2(boss[1] - middle[1], boss[0] - middle[0]);
  const across = (eye: Point3) => {
    const turn = Math.atan2(eye[1] - middle[1], eye[0] - middle[0]) - bossTurn;
    return !pit || Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > LOOK.across;
  };
  // Turned round the pit as little as lets every line from the eye pass clear, at a head's height or a little under.
  const tries = Array.from({ length: 63 }, (_unused, nth) => (nth % 2 ? 1 : -1) * Math.ceil(nth / 2) * 0.1).flatMap(
    (turn) => [eyeAt(turn, LOOK.up), eyeAt(turn, LOOK.up - 0.35)],
  );
  // The first clear enough, else the clearest: each scored once, stopping at the first that passes.
  let [eye, most] = [eyeAt(0, LOOK.up), -Infinity];
  // He wakes turned to the player, so the eye stands on the player's side of him, to frame his face: across the pit
  // where it can be, else wherever it sees his front.
  const front = (eye: Point3) =>
    (eye[0] - boss[0]) * (feet[0] - boss[0]) + (eye[1] - boss[1]) * (feet[1] - boss[1]) > 0;
  const facing = tries.filter(front);
  const fair = facing.filter(across);
  for (const each of fair.length > 0 ? fair : facing) {
    const clearance = clear(each);
    if (clearance > most) [eye, most] = [each, clearance];
    if (clearance > LOOK.clear) break;
  }
  const { yaw, pitch } = lookAt(eye, chestOf(boss));
  return { ...own, eye, yaw, pitch };
}

/** Where the look aims on him: his chest, so his helm and his feet are both framed. */
const chestOf = (boss: Point3): Point3 => [boss[0], boss[1], boss[2] + 1.25];

/** How near two segments pass, sampled along each: enough to keep a sight line off a leg's width. */
function apart(oneFrom: Point3, oneTo: Point3, twoFrom: Point3, twoTo: Point3): number {
  let least = Infinity;
  for (let one = 0; one <= 12; one++)
    for (let two = 0; two <= 12; two++) {
      const [first, second] = [one / 12, two / 12];
      least = Math.min(
        least,
        Math.hypot(
          oneFrom[0] + (oneTo[0] - oneFrom[0]) * first - (twoFrom[0] + (twoTo[0] - twoFrom[0]) * second),
          oneFrom[1] + (oneTo[1] - oneFrom[1]) * first - (twoFrom[1] + (twoTo[1] - twoFrom[1]) * second),
          oneFrom[2] + (oneTo[2] - oneFrom[2]) * first - (twoFrom[2] + (twoTo[2] - twoFrom[2]) * second),
        ),
      );
    }
  return least;
}
