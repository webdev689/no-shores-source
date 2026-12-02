/** The keeper's words to a player it sends away, and what it needs of the room (`keeping.ts`). */

/** Why a run's room sends a player away who is in no company of those kept in it. */
export const ANOTHER_COMPANY = "This run is another company's.";
/** Why a guild's outpost's room sends away a player in neither its guild nor a company with a member in it. */
export const ANOTHER_GUILD = "This outpost is another guild's.";
/** Why a playlist's run sends away a first player the server never started it for: its dungeon is the server's draw. */
export const FROM_THE_PLAYLIST = 'Start this run from the Playlist.';
/** Why a room sends away a player it cannot keep: their token is no session, or none came in time. */
export const SIGN_IN = 'Sign in to play online.';
export const SIGN_IN_FOR_RUN = 'Sign in to enter this run.';
/** Why a run's room sends a player away while the accounts do not answer: joining again may find them back. */
export const ACCOUNTS_TROUBLE = 'Something went wrong. Try again.';

/** What the keeper needs of the room. */
export interface KeptRoom {
  /** A player's character as kept with the account's vault and Aurem apart (`RoomDoor.keptApart`). */
  keptApart(player: number): { body: string; vault: string } | null;
  /** Whether what a player's arrival in the next room is judged by moved since this was last asked; asking clears
   *  it. */
  judgedMoved(player: number): boolean;
  /** Opens a leaving player's chests and posts what lies for them to their mail (`partFrom`). */
  mailLying(player: number): void;
  /** Gives a player their character with the account's vault and Aurem joined in (`RoomDoor.restoreJoined`), the
   *  room it came from, and whether its ammunition comes in full (`fillsAmmo`). */
  restoreJoined(player: number, body: string, vault: string | null, from?: string | null, fill?: boolean): boolean;
  /** Notes the account that keeps a player's character. */
  own(player: number, account: string): boolean;
  /** Names a player by their account's username, which others read over their head. */
  name(player: number, name: string): boolean;
  /** Gives a player their guild's tag, read after their name; '' for none. */
  tag(player: number, tag: string): boolean;
  /** Tells the room a player's guild as the accounts tell it, as text; '' for none. */
  guild(player: number, told: string): boolean;
  /** Why the room's gate shuts to a player's kept character, or to a new one (null), with the story the player already
   *  holds in the room carried forward; empty when it may enter. */
  shut(player: number, kept: string | null): string;
}
