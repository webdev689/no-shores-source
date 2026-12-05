// The missions' runs as content/quests/missions.json lays them, read by the page and the server alike: each begun
// through its hub town's Pathway Gate (its run under ground, on a land node of its own, or on a block of the town's
// forest), behind a mouth of its own laid at the gate and numbered past a patrol's dungeons, as a patrol's entrances
// are (crates/room `pathway.rs`), and its run's room named `node-<node>--<mission id>--run-<instance>`
// (server/roomNames.ts). Its places, in the order the way meets them, are the quest places a story's `clear` goals
// name.
import file from '../../../content/quests/missions.json' with { type: 'json' };

/** A patrol zone's dungeons, past whose numbers a mission's mouth is numbered (`dungeon::PER_PATROL`). */
export const PER_PATROL = 6;

/** One mission as the file lays it: under ground, its dungeon's last style and storeys; on land, its land node
 *  (`land`), whose places its fights stand at; out in the forest, the kind of its block (`forest`). */
export type Mission = Omit<(typeof file.missions)[number], 'boss' | 'fights' | 'land' | 'last' | 'storeys'> & {
  readonly boss: { readonly place: string; readonly type: string; readonly wakes?: string; readonly calls?: string };
  readonly fights: readonly MissionFight[];
  readonly land?: string;
  readonly last?: string;
  readonly storeys?: readonly number[];
};

/** A mission's fight: its place, its foes, and a story mission's talk overheard before it (`heard`) and later stages
 *  (`waves`), each with the call it barks; a house's has neither. */
export type MissionFight = {
  readonly place: string;
  readonly foes: readonly (readonly string[])[];
  readonly heard?: string;
  readonly waves?: readonly { readonly foes: readonly (readonly string[])[]; readonly calls?: string }[];
};

/** Every mission, in the file's order. */
export const MISSIONS: readonly Mission[] = file.missions;

/** The missions begun from a node, in the file's order: their mouths are numbered from `PER_PATROL` on. */
const under = (node: string) => MISSIONS.filter((mission) => mission.node === node);

/** The mission behind a node's mouth `number`; null for a dungeon's entrance or none. */
export function missionAt(node: string, number: number): Mission | null {
  return number < PER_PATROL ? null : (under(node)[number - PER_PATROL] ?? null);
}

/** The number a mission's mouth is in its node; null for a mission of none there. */
export function mouthOf(node: string, id: string): number | null {
  const found = under(node).findIndex((mission) => mission.id === id);
  return found < 0 ? null : PER_PATROL + found;
}

/** Whether the mission `id` is run out in its town's forest, on one block of it (`forest`). */
export const inForest = (id: string): boolean => MISSIONS.some((mission) => mission.id === id && mission.forest);

/** A mission's run's room's name before its instance. */
export function missionRoom(mission: Mission): string {
  return `node-${mission.node}--${mission.id}`;
}

/** The mission whose boss stands at a run's place `place`, whose fall gives its notice (`orders`); null for none. */
export function bossAt(place: string): Mission | null {
  return MISSIONS.find((mission) => mission.boss.place === place) ?? null;
}

/** Where a mission's tile lands the player: its node, at the landing zone its file names (none where the node has no
 *  landing of that name, so it lands as the node's own tile does); null for no mission of that id, or a node not among
 *  `nodes`. */
export function missionLanding(
  id: string,
  nodes: readonly { readonly id: string; readonly landings?: readonly { readonly name: string }[] }[],
): { readonly node: string; readonly zone: number | undefined } | null {
  const mission = MISSIONS.find((each) => each.id === id);
  const node = mission && nodes.find((each) => each.id === mission.node);
  if (!mission || !node) return null;
  const zone = node.landings?.findIndex((landing) => landing.name === mission.landing) ?? -1;
  return { node: node.id, zone: zone < 0 ? undefined : zone };
}

/** The mission a goal is done in: at its mouth (its node's place) or anywhere in its run; null for any other goal. */
export function missionOfGoal(goal: { readonly node?: string; readonly place?: string }): Mission | null {
  const there = (mission: Mission) =>
    (goal.node === mission.node && goal.place === mission.mouth) || goal.node === `${mission.node}--${mission.id}`;
  return MISSIONS.find(there) ?? null;
}
