// What the game's frames (`gameFrame.ts`) read and change as the game goes, held between them.
import type { Lore } from './compendium/lore.ts';
import type { Flow } from './flow.ts';
import type { Foot } from './foot.ts';
import type { GateWay } from './gates.ts';
import type { HelmMap } from './helmMap.ts';
import type { LandDrawers } from './landDrawers.ts';
import type { Landmass } from './landmass.ts';
import type { Quests } from './quests/quests.ts';
import type { Sea } from './sea.ts';
import type { SeaWord } from './seaWord.ts';
import type { AfterStory } from './welcome/afterStory.ts';
import type { NodeInfo } from './worldData.ts';

/** What the frames read and change as the game goes: the flow, the mode's own pieces, the open landmass and its
 *  drawers, whether the place behind the veil is ready and how long it has waited, whether the map is wanted, and the
 *  size ships are drawn at this frame. */
export interface Playing {
  flow: Flow;
  foot: Foot | null;
  sea: Sea | null;
  /** The held map at the helm, made when it is first asked for. */
  readonly helmMap: HelmMap;
  /** The story's last moment, played on foot once it has ended: the stranger's welcome to Overlook. */
  readonly after: AfterStory;
  /** The houses' quests, shown once the story and the welcome are past. */
  readonly quests: Quests;
  /** The lore found, toasted as each chapter is. */
  readonly lore: Lore;
  /** The way through the gate the player stands in, if any. */
  through: GateWay | null;
  seaWord: SeaWord | null;
  landmass: Landmass;
  /** Every zone of the world, the open landmass's and the rest, which the quests' waypoint is found over. */
  readonly zones: readonly NodeInfo[];
  drawers: LandDrawers;
  ready: boolean;
  waited: number;
  /** Why the player is not where their last trip went, shown until `until` (ms, `performance.now`). */
  told: { readonly words: string; readonly until: number } | null;
  shipScale: number;
}
