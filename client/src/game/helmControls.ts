// What the helm's and the map's controls do, from the HUD's presses and the keys: the map raised at the helm or over
// the land, Manage, the helm left and taken again, the voyage stopped or resumed, and a mark chosen at sea.
import { comingUpBy, enterOwnCabin } from './decor/dwellingTrips.ts';
import { DUNGEON_MAP } from './dungeonMap/dungeonMap.ts';
import type { Playing } from './gameFrame.ts';
import { gearScreenOpen } from './gearWindow.ts';
import { landSheetOf } from './landMap.ts';
import type { LandSheet } from '../heldmap/landSheet.ts';
import type { NodeInfo } from './worldData.ts';
import { reelHoldsView } from './reels/reelPlayer.ts';

/** What the controls ask of the game: a mark at sea chosen (`seaLandings.ts`), the ground under a point, the web's
 *  map where the player stands in a passage zone (none elsewhere), and the runs a patrol zone's passages lead down
 *  from (none where it has none). */
interface HelmGame {
  readonly mark: (id: string) => void;
  readonly groundAt: (x: number, y: number) => number | null;
  readonly passages: {
    readonly map: () => LandSheet | null;
    readonly mouths: (node: NodeInfo) => readonly string[];
  };
}

/** The helm's and the map's controls over `playing`, the pointer `input` locked to walk the deck. */
export function helmControls(playing: Playing, input: { lock(): void }, game: HelmGame) {
  const { groundAt } = game;
  // What the room says stands on the land: its dungeons' entrances by name, and its passages' mouths.
  const heldOf = (foot: NonNullable<Playing['foot']>) => ({
    entrances: foot.held.entrances.named,
    mouths: game.passages.mouths(foot.node),
  });
  /** Takes the view down to the ship's helm, where the map is raised; on foot, raises the map of the land there, the
   *  pointer let go to pan it, or in a passage zone the web's, under ground too; none in a dungeon, a Breach's run or a
   *  home's or a cabin's room, under no land. */
  const openMap = () => {
    const { flow, sea, foot } = playing;
    if (flow.mode === 'sea' && sea) playing.helmMap.open(sea);
    else if (flow.mode === 'foot' && !gearScreenOpen() && foot && !foot.fallen) {
      // Read each time it is raised, off the ground as the camera keeps it (an island's, or the land's exact round the
      // player): the ground drawn by then is the truest.
      const passage = game.passages.map();
      // In a dungeon the same key opens its own map; in a passage zone, under ground or not, the web's.
      if (!passage && foot.dungeon) {
        if (reelHoldsView() && !DUNGEON_MAP.open) return;
        DUNGEON_MAP.toggle();
      } else if (passage || !foot.mapless)
        playing.helmMap.openLand(passage ?? landSheetOf(foot.node, playing.landmass, groundAt, heldOf(foot)));
      else return;
      document.exitPointerLock();
    }
  };

  /** Opens Manage over its deck, or closes it. */
  const manage = () => {
    if (playing.flow.mode === 'sea' && !playing.sea?.aboard.walking) playing.sea?.manage();
  };

  /** The player leaves the helm to walk its deck, the pointer held to look round as on foot. */
  const leaveHelm = () => {
    if (playing.flow.mode === 'sea' && playing.sea?.leaveHelm()) input.lock();
  };

  /** Takes the helm again, at its wheel; or, at rest, goes down into the cabin at its doors. */
  const takeHelm = () => {
    if (playing.flow.mode !== 'sea') return;
    const sea = playing.sea;
    if (sea?.aboard.atCabin && !sea.passage.sailing) enterOwnCabin();
    else sea?.takeHelm();
  };

  // Back up from the cabin, the player walks their deck from its doors once the sea's view and room are ready.
  // shortcut: tried every quarter second for 20 s, as the sea comes up behind the veil; hook its arrival if that drags.
  comingUpBy(() => {
    const tries = (left: number) => {
      if (playing.flow.mode === 'sea' && playing.sea?.leaveHelm(true)) return input.lock();
      if (left > 0) setTimeout(() => tries(left - 1), 250);
    };
    tries(80);
  });

  /** Stops the voyage under way, or resumes the one stopped. */
  const stopOrResume = () => {
    if (playing.flow.mode !== 'sea' || !playing.sea || playing.sea.aboard.active) return;
    if (playing.sea.resumable) playing.sea.resume();
    else playing.sea.stop();
  };

  /** A mark clicked on the HUD: at sea, a port's or a hostile ship's; the island's tiles hold the landings. */
  const choose = (id: string) => {
    if (playing.flow.mode === 'sea') game.mark(id);
  };

  return { openMap, manage, leaveHelm, takeHelm, stopOrResume, choose };
}
