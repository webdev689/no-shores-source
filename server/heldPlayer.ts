import type { Count } from './budget.ts';

/** What a room holds of a player's socket (`worker.ts`): their player's number, and their messages in the second they
 *  last sent in (`budget.ts`). */
export interface HeldPlayer {
  readonly player: number;
  /** The address it joined from (`addressKey`), which holds only so many sockets unsigned (`admitsFrom`). */
  readonly address: string;
  count: Count | undefined;
  signed: boolean;
  spoke: boolean;
  token: string | null;
  /** The entrance a player was joined before, or the crossing gate by the node it leads to, until the room learns
   *  whether they came out of its dungeon or across from that node; and whether they log back in here
   *  (`?relog=1`), to stand where their kept character left this social space. */
  door: number | string | null;
  relog?: boolean;
  /** Whether the page is logging in, its first room since the title (`?login=1`), so the character's ammunition is
   *  kept as it was, wherever the log-in puts it. */
  login?: boolean;
  /** At sea, the water their ship lay in as the accounts last took it (unset till they do), which the chat's Region
   *  is; and the word on it in flight, so each is said after the last. */
  water?: string | null;
  presenting?: Promise<unknown>;
  /** When their token last came again, naming them anew. */
  renamed?: number;
}
