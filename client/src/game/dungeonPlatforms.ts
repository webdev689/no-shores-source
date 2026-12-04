// A Chasm's moving platform on the page: the rules' `Platform::box_at` (crates/dungeon/src/platform.rs) written again
// here, so the page draws it where the room's clock puts it, stands it in its course and hears it grind with nothing
// sent for it. The page predicts a rider on it through the rules themselves (`combat/fighting.ts`).
import { MOVING } from '../boxesNear.ts';
import type { Block } from '../rules/movementRules.ts';
import { ROOM_TICK_S } from '../sky/worldClock.ts';
import type { Box, DungeonLayout } from './dungeonLayout.ts';
import type { PlatformLaid } from './dungeonPieces.ts';

/** Its grinding, an existing recording (content/audio/sounds.json): heard as each glide starts and every so often
 *  while it glides, faint. */
export const GRIND = { cue: 'amb.breach.groan', everyS: 1.5, gain: 0.3 } as const;

/** How long one glide takes (s). */
export function glideOf(platform: PlatformLaid): number {
  const [east, south] = [platform.to[0] - platform.from[0], platform.to[1] - platform.from[1]];
  return Math.sqrt(east * east + south * south) / platform.speed;
}

/** How far it stands from its first stone toward its other (0 to 1) at `seconds` of the room's clock: waiting, gliding
 *  there eased in and out, waiting, gliding back (`Platform::share_at`). */
export function shareAt(platform: PlatformLaid, seconds: number): number {
  const [glide, wait] = [glideOf(platform), platform.wait];
  const cycle = 2 * (wait + glide);
  const phase = seconds - Math.floor(seconds / cycle) * cycle;
  const eased = (into: number) => {
    const along = Math.min(1, Math.max(0, into / glide));
    return along * along * (3 - 2 * along);
  };
  if (phase < wait) return 0;
  if (phase < wait + glide) return eased(phase - wait);
  if (phase < 2 * wait + glide) return 1;
  return 1 - eased(phase - 2 * wait - glide);
}

/** Its box at the room's tick `tick`, a fraction of one between two. */
export function platformAt(platform: PlatformLaid, tick: number): Box {
  const share = shareAt(platform, tick * ROOM_TICK_S);
  const [x, y] = [0, 1].map((axis) => platform.from[axis]! + (platform.to[axis]! - platform.from[axis]!) * share);
  const { half, bottom, top } = platform;
  return [x! - half, y! - half, x! + half, y! + half, bottom, top];
}

/** Each layout's platforms, by its spaces. */
export function platformsOf(layout: DungeonLayout): PlatformLaid[] {
  return (layout.spaces ?? []).flatMap((space) => (space.platform ? [space.platform] : []));
}

type MovingBlock = { -readonly [Key in keyof Block]: Block[Key] };
const BLOCKS = new WeakMap<DungeonLayout, MovingBlock[]>();

/** Each platform as a block of the page's course (`seenBlocks`), the same objects every time it is asked, kept apart
 *  from the course's grid as they move (`MOVING`); standing where `standPlatforms` last stood them. */
export function platformBlocks(layout: DungeonLayout): Block[] {
  const kept = BLOCKS.get(layout);
  if (kept) return kept;
  const made = platformsOf(layout).map((platform) => {
    const [minX, minY, maxX, maxY, bottom, top] = platformAt(platform, 0);
    return { minX, minY, maxX, maxY, top, bottom };
  });
  for (const block of made) MOVING.add(block);
  BLOCKS.set(layout, made);
  return made;
}

/** Stands each platform's block where the room's clock puts it at `tick`. */
export function standPlatforms(layout: DungeonLayout, tick: number): void {
  const blocks = platformBlocks(layout);
  platformsOf(layout).forEach((platform, nth) => {
    const [minX, minY, maxX, maxY] = platformAt(platform, tick);
    Object.assign(blocks[nth]!, { minX, minY, maxX, maxY });
  });
}

/** The grinding heard from each platform after the room's tick `from` up to `to`, where it stands then: as each glide
 *  starts and every `GRIND.everyS` of it. None for a step back or a leap of more than a second, as after a pause. */
export function platformCues(
  layout: DungeonLayout,
  from: number,
  to: number,
): { cue: string; at: readonly [number, number, number]; gain: number }[] {
  const [early, late] = [from * ROOM_TICK_S, to * ROOM_TICK_S];
  if (!(late > early) || late - early > 1) return [];
  return platformsOf(layout).flatMap((platform) => {
    const [glide, wait] = [glideOf(platform), platform.wait];
    const cycle = 2 * (wait + glide);
    const lap = Math.floor(late / cycle) * cycle;
    const starts = [lap - cycle + wait + glide + wait, lap + wait, lap + wait + glide + wait];
    const moments = starts.flatMap((start) =>
      Array.from({ length: Math.ceil(glide / GRIND.everyS) }, (unused, nth) => start + nth * GRIND.everyS),
    );
    return moments
      .filter((moment) => moment > early && moment <= late)
      .map((moment) => {
        const [minX, minY, maxX, maxY, , top] = platformAt(platform, moment / ROOM_TICK_S);
        return { cue: GRIND.cue, at: [(minX + maxX) / 2, (minY + maxY) / 2, top] as const, gain: GRIND.gain };
      });
  });
}
