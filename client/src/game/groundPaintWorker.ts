// Paints the ground under the layouts and a city's town off the game's frame, as groundPainter.ts asks: first what it
// paints, then each window round the eye.
import { paintOfLayouts } from './groundPaint.ts';
import { type GroundPaintAnswer, type GroundPaintAsk, laidTown } from './groundPainter.ts';

/** The worker's own scope: the DOM library types the page's, so the two calls it needs are named here. */
const scope = globalThis as unknown as {
  addEventListener(type: 'message', listener: (event: MessageEvent<GroundPaintAsk>) => void): void;
  postMessage(message: GroundPaintAnswer, transfer: Transferable[]): void;
};

let painting: { reach: number; corner: readonly [number, number]; town: ReturnType<typeof laidTown> } | null = null;

scope.addEventListener('message', (event) => {
  const ask = event.data;
  if ('setting' in ask) {
    const { reach, corner, planText } = ask.setting;
    painting = { reach, corner, town: laidTown(planText) };
    return;
  }
  try {
    if (!painting) throw new Error('nothing was set to paint');
    const paint = paintOfLayouts(ask.near, ask.eye, painting.reach, painting.corner, painting.town);
    scope.postMessage({ ticket: ask.ticket, paint }, paint ? [paint.texels.buffer as ArrayBuffer] : []);
  } catch (error) {
    scope.postMessage({ ticket: ask.ticket, error: error instanceof Error ? error.message : String(error) }, []);
  }
});
