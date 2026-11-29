import type { Plate } from '../../../generated/messages/ts/overlook/wire/plate.ts';

/** What others read over a player's head, as the room sends it: their username (empty for a guest), their level,
 *  whether a menu is open on their screen, their guild's tag (empty in no guild) and the title they wear. */
export interface PlayerPlate {
  readonly player: number;
  readonly name: string;
  readonly level: number;
  readonly menu: boolean;
  readonly tag: string;
  /** The title they wear, by its id in content/gear/triumphs.json; empty for none. */
  readonly title?: string;
}

/** The plates a message holds. */
export function platesOf(count: number, entry: (index: number) => Plate | null): PlayerPlate[] {
  return Array.from({ length: count }, (unused, index) => {
    const each = entry(index);
    return {
      player: each?.player() ?? 0,
      name: each?.name() ?? '',
      level: each?.level() ?? 0,
      menu: each?.menu() ?? false,
      tag: each?.tag() ?? '',
      title: each?.title() ?? '',
    };
  });
}
