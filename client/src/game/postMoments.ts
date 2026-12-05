// A story mission's posts' moments in its run (content/quests/missions.json's `fights`): as a player first comes down
// to a post's storey while their story is at its fight, and no one there is fighting yet, the Grey Tithe's talk at the
// post is overheard (`heard`); and as each later stage of a fight comes up the way from deeper in (`BRINGER.way`, its
// stage among the arrival's numbers), its coming is barked (`calls`). Each is said once a run.
import { BRINGER } from '../network/arrivalMessages.ts';
import type { QuestState } from '../network/questMessages.ts';
import type { FoeSeen } from './bossMoments.ts';
import { type DungeonLayout, storeyAt } from './dungeonLayout.ts';
import type { Mission } from './missions.ts';
import { met, walked } from './quests/questBook.ts';

type Point3 = readonly [number, number, number];

/** A place a run laid on land has a fight at, as its node names it. */
export interface LandPlace {
  readonly name: string;
  readonly at: readonly [number, number];
  readonly radius: number;
}

/** What the posts' moments read each frame: the run's layout under the ground, or a run laid on land's places, and its
 *  mission, the player's story and feet, and the foes standing. */
export interface PostsHere {
  readonly layout: DungeonLayout | null;
  readonly places?: readonly LandPlace[];
  readonly mission: Mission;
  readonly story: QuestState | null | undefined;
  readonly feet: Point3;
  readonly foes: readonly FoeSeen[];
}

export class PostMoments {
  /** The posts whose talk is said, by their place. */
  private readonly heard = new Set<string>();
  /** The stages whose coming is barked, by their post's place and their number. */
  private readonly barked = new Set<string>();
  /** Every scene a post's moment may bring in the mission last seen, and how it takes its turn. */
  private turns: ReadonlyMap<string, 'last' | 'now'> = new Map();

  /** The scenes the posts' moments bring on this frame, in order. */
  frame(here: PostsHere): readonly string[] {
    const { mission, story, feet, foes } = here;
    const fight = mission.fights.find((each) => atFight(story, each.place));
    const there = fight && thereOf(here, fight.place);
    if (!fight || !there) return [];
    this.turns = turnsOf(mission);
    const said: string[] = [];
    if (!this.heard.has(fight.place) && fight.heard && there(feet)) {
      // A post already fighting (a latecomer, a player in ahead) is past its talk.
      const calm = !foes.some((foe) => fighting(foe) && there([foe.view.x, foe.view.y, foe.view.z]));
      this.heard.add(fight.place);
      if (calm) said.push(fight.heard);
    }
    for (const foe of foes) {
      if (foe.arrival?.kind !== BRINGER.way) continue;
      const stage = foe.arrival.from;
      const key = `${fight.place}#${stage}`;
      if (this.barked.has(key)) continue;
      this.barked.add(key);
      const calls = fight.waves?.[stage - 1]?.calls;
      if (calls) said.push(calls);
    }
    return said;
  }

  /** How a post's scene takes its turn among the scenes waiting (`Quests.moment`): its talk after them, a stage's
   *  coming at once or never, as a bark of the moment is never heard late; none for a scene not a post's. */
  turnOf(scene: string): 'last' | 'now' | null {
    return this.turns.get(scene) ?? null;
  }

  /** Forgets what was said, for a run of its own. */
  forget(): void {
    this.heard.clear();
    this.barked.clear();
  }
}

/** Every post's scene of a mission and its turn, its talk `last` and its stages' calls `now`, worked out once. */
function turnsOf(mission: Mission): ReadonlyMap<string, 'last' | 'now'> {
  const known = TURNS.get(mission);
  if (known) return known;
  const turns = new Map<string, 'last' | 'now'>();
  for (const fight of mission.fights) {
    if (fight.heard) turns.set(fight.heard, 'last');
    for (const wave of fight.waves ?? []) if (wave.calls) turns.set(wave.calls, 'now');
  }
  TURNS.set(mission, turns);
  return turns;
}

const TURNS = new WeakMap<Mission, ReadonlyMap<string, 'last' | 'now'>>();

/** Whether a point stands at a fight's place: in its block on its storey under the ground, within its reach on land;
 *  none for a place the run does not lay. */
export function thereOf(
  here: Pick<PostsHere, 'layout' | 'places'>,
  place: string,
): ((point: Point3) => boolean) | null {
  const { layout } = here;
  const laid = layout?.mission?.fights.find((each) => each.place === place);
  if (layout && laid)
    return (point) => blockAt(layout, point) === laid.block && storeyAt(layout, point[2]) === laid.storey;
  const named = here.places?.find((each) => each.name === place);
  return named ? ([x, y]) => Math.hypot(x - named.at[0], y - named.at[1]) <= named.radius : null;
}

/** The block (its number in the way's order) a point stands over, -1 for none. */
function blockAt(layout: DungeonLayout, [x, y]: Point3): number {
  const mission = layout.mission;
  if (!mission) return -1;
  const across = layout.cell * mission.blockCells;
  const square = [Math.floor(x / across), Math.floor(y / across)];
  return mission.squares.findIndex(([east, south]) => east === square[0] && south === square[1]);
}

/** Whether a story is at a fight: its task's `clear` there not yet met. */
export function atFight(story: QuestState | null | undefined, place: string): boolean {
  const now = walked(story);
  return (
    now?.task.goals.some(
      (goal, index) => goal.kind === 'clear' && goal.place === place && !met(goal, now.counts[index] ?? 0),
    ) ?? false
  );
}

/** Whether a foe is in the fight: hurt, or in a stroke, a guard or a dodge. */
export const fighting = (foe: FoeSeen) => foe.view.health < foe.view.healthMax || foe.view.action.kind !== 'idle';
