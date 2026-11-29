// The story missions' runs as content/quests/missions.json lays them, read by the page and the server alike: each
// under a patrol zone behind a cave mouth of its own, an entrance after the zone's dungeons', and its run's room named
// `node-<zone>--<mission id>--run-<instance>` (server/roomNames.ts). Its places, in the order the way meets them, are
// the quest places a story's `clear` goals name.
import file from '../../../content/quests/missions.json' with { type: 'json' };

/** A patrol zone's dungeons, which come before its missions' mouths among its entrances (`dungeon::PER_PATROL`). */
export const PER_PATROL = 6;

/** One mission as the file lays it. */
export type Mission = (typeof file.missions)[number];

/** Every mission, in the file's order. */
export const MISSIONS: readonly Mission[] = file.missions;

/** The missions under a patrol zone, in the file's order: their mouths are its entrances from `PER_PATROL` on. */
const under = (node: string) => MISSIONS.filter((mission) => mission.node === node);

/** The mission behind a patrol zone's entrance `number`; null for a dungeon's entrance or none. */
export function missionAt(node: string, number: number): Mission | null {
  return number < PER_PATROL ? null : (under(node)[number - PER_PATROL] ?? null);
}

/** The entrance a mission's mouth is in its patrol zone; null for a mission of none there. */
export function mouthOf(node: string, id: string): number | null {
  const found = under(node).findIndex((mission) => mission.id === id);
  return found < 0 ? null : PER_PATROL + found;
}

/** A mission's run's room's name before its instance. */
export function missionRoom(mission: Mission): string {
  return `node-${mission.node}--${mission.id}`;
}

/** The mission whose boss stands at a run's place `place`, whose fall gives its notice (`orders`); null for none. */
export function bossAt(place: string): Mission | null {
  return MISSIONS.find((mission) => mission.boss.place === place) ?? null;
}
