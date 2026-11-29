// Any ambience's scape by its key: the world's (scapes.ts), a Breach's space's or its gate's hollow (breachScapes.ts),
// or a dungeon's (dungeonScapes.ts).
import { BREACH_SCAPES, GATE_SCAPE } from './breachScapes.ts';
import { DUNGEON_SCAPES } from './dungeonScapes.ts';
import type { AmbienceKey, BreachKey, DungeonKey } from './law.ts';
import { SCAPES, type Scape } from './scapes.ts';

/** Any ambience's scape: the world's, a Breach's space's, the gate's hollow, or a dungeon's. */
export function scapeOf(key: AmbienceKey): Scape {
  if (key === 'breach.gate') return GATE_SCAPE;
  if (isDungeon(key)) return DUNGEON_SCAPES[key];
  return isBreach(key) ? BREACH_SCAPES[key] : SCAPES[key];
}

const isDungeon = (key: AmbienceKey): key is DungeonKey => key.startsWith('dungeon.');
const isBreach = (key: AmbienceKey): key is BreachKey => key in BREACH_SCAPES;
