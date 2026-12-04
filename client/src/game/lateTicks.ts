// How far one frame moves the page on, and how much more of a slow frame the player's own ticks make up on foot, so
// the inputs they send keep the room's clock.

/** The most seconds one frame moves the page on: a longer one (a stall, a tab come back) moves it no further. */
export const FRAME_MOST_S = 0.1;

/** The most seconds one frame steps the player, and a room in the page, on: 18 of the rooms' ticks, the 24 a room
 *  waits on a player's late inputs before it stands them still less the 6 it leaves them once their inputs come again
 *  (crates/room/src/players.rs `VIEW_LAG`, `resumed`). A slow frame's ticks then reach the room in time to be taken,
 *  and never so many at once that they wait behind its clock. */
export const TICKS_MOST_S = 0.3;

/** The seconds past `FRAME_MOST_S` of a frame `elapsed` seconds long that the player's own ticks make up: none while
 *  a picture holds the page's clock. */
export function lateSeconds(elapsed: number): number {
  return QA_AHEAD.held ? 0 : Math.max(0, Math.min(TICKS_MOST_S, elapsed) - FRAME_MOST_S);
}

/** The seconds a frame `elapsed` seconds long moves the page on: at most `FRAME_MOST_S`, none while a picture holds
 *  the page's clock (`__qaHold`). */
export function frameSeconds(elapsed: number): number {
  return QA_AHEAD.held ? 0 : Math.min(FRAME_MOST_S, elapsed);
}

/** Seconds a development page's picture driver asks the page's clock moved on by, all at the next frame
 *  (`__qaClock`, qaViews.ts): a headless frame moves it too little to picture what time drives. `held`, the page's
 *  clock stands still between those steps (`__qaHold`), so an effect a tenth of a second long can be pictured at a
 *  moment of its own. */
export const QA_AHEAD = { seconds: 0, held: false };

/** The seconds asked ahead since the last frame, taken once. */
export function aheadTaken(): number {
  const { seconds } = QA_AHEAD;
  QA_AHEAD.seconds = 0;
  return seconds;
}
