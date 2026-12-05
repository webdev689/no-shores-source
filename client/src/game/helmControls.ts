// What the helm's and the map's controls do, from the HUD's presses and the keys: the map raised at the helm or over
// the land, Manage, the helm left and taken again, the voyage stopped or resumed, and a mark chosen at sea.
import { comingUpBy, enterOwnCabin } from './decor/dwellingTrips.ts';
import { DUNGEON_MAP } from './dungeonMap/dungeonMap.ts';
import type { Playing } from './gameFrame.ts';
import { gearScreenOpen } from './gearWindow.ts';
import { landSheetOf } from './landMap.ts';
import { reelHoldsView } from './reels/reelPlayer.ts';

/** What the controls ask of the game: a mark at sea chosen (`seaLandings.ts`), the ground under a point, and the
 *  door of the forest's block stood in, whose dungeon the room's entrances do not hold (`ForestGame.doorOnMap`). */
interface HelmGame {
  readonly mark: (id: string) => void;
  readonly groundAt: (x: number, y: number) => number | null;
  readonly blockDoor: () => { readonly at: readonly [number, number]; readonly name: string } | null;
}

/** The helm's and the map's controls over `playing`, the pointer `input` locked to walk the deck. */
export function helmControls(playing: Playing, input: { lock(): void }, game: HelmGame) {
  const { groundAt } = game;
  // What the room says stands on the land, its dungeons' entrances by name, and a forest block's dungeon's door.
  const heldOf = (foot: NonNullable<Playing['foot']>) => {
    const door = game.blockDoor();
    return { entrances: door ? [...foot.held.entrances.named, door] : foot.held.entrances.named };
  };
  /** Takes the view down to the ship's helm, where the map is raised; on foot, raises the map of the land there, the
   *  pointer let go to pan it; none in a dungeon, a Breach's run or a home's or a cabin's room, under no land. */
  const openMap = () => {
    const { flow, sea, foot } = playing;
    if (flow.mode === 'sea' && sea) playing.helmMap.open(sea);
    else if (flow.mode === 'foot' && !gearScreenOpen() && foot && !foot.fallen) {
      // In a dungeon the same key opens its own map.
      if (foot.dungeon) {
        if (reelHoldsView() && !DUNGEON_MAP.open) return;
        DUNGEON_MAP.toggle();
      } else {
        if (foot.mapless) return;
        // Read each time it is raised, off the ground as the camera keeps it (an island's, or the land's exact round
        // the player): the ground drawn by then is the truest.
        playing.helmMap.openLand(landSheetOf(foot.node, playing.landmass, groundAt, heldOf(foot)));
      }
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
