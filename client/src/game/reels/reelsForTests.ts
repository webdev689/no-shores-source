// Stand-ins for the reel's tests.
import type { PlateSource } from '../../cinema/plates/plateView.ts';

/** Plates drawn at once and never sent anywhere: a reel's plates for a player whose view draws nothing. */
export const drawnAtOnce = (): PlateSource => ({
  shape: 16 / 9,
  ready: Promise.resolve(),
  failed: false,
  has: () => true,
  take: () => null,
  close: () => undefined,
});
