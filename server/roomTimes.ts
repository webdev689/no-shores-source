// A room host's times and the close codes it lets a player go with (`worker.ts`).

/** A minute, milliseconds: the rooms' clock (`gear::clock`) counts in them. */
export const MINUTE_MS = 60_000;

/** How long an emptied run's room stays as its company left it, through a dropped connection, before it is
 *  forgotten. */
export const RUN_LINGER_MS = 60_000;

/** How often the sea says again who is there: half of how long the accounts keep its word. */
export const PRESENT_EVERY_MS = 30_000;
/** How often a player's token, sent again, names them anew at most. */
export const RENAMED_EVERY_MS = 5_000;

/** How long a sea island's dungeon holds a player for the sea's word that they landed: a token's wait, a claim's own
 *  waits, and the sea's answer. */
export const LAND_WAIT_MS = 20_000;

/** The close code for a player whose character joined another room. */
export const ELSEWHERE = 4001;
/** The close code for a player the room turns away and tells why: its gate shuts to their character, or its node is
 *  locked. */
export const SHUT = 4003;
/** The close code for a player a run cannot keep for now, the accounts not answering: the page joins again. */
export const AGAIN = 1013;
