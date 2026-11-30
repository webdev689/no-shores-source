// Draws a reel's plates off the page's thread: each takes a few hundred milliseconds, too long for a frame while the
// reel already plays. One plate at a time, its three layers handed back as pictures.
import { PICTURES } from './pictures/pictures.ts';

/** A plate to draw: its picture and seed, `wide` by `tall`. */
export type PlateJob = {
  readonly picture: string;
  readonly seed: number;
  readonly wide: number;
  readonly tall: number;
};

/** A plate drawn, or why it could not be. */
export type PlateDone = { readonly layers: ImageBitmap[] } | { readonly error: string };

/** How much smaller the far layer is drawn than the plate. */
const FAR_SCALE = 0.5;

/** Plate `job`'s three layers drawn (the far at FAR_SCALE, as it is soft and moves least), as pictures. */
function drawPlate({ picture, seed, wide, tall }: PlateJob): ImageBitmap[] {
  const canvases = [FAR_SCALE, 1, 1].map(
    (scale) => new OffscreenCanvas(Math.round(wide * scale), Math.round(tall * scale)),
  );
  const [far, middle, near] = canvases.map((canvas) => canvas.getContext('2d'));
  const drawn = PICTURES[picture];
  if (!far || !middle || !near || !drawn) throw new Error(`no drawing for "${picture}"`);
  // The far drawn at the plate's own measures, onto its smaller canvas.
  far.scale(FAR_SCALE, FAR_SCALE);
  drawn.draw({ far, middle, near }, wide, tall, seed);
  return canvases.map((canvas) => canvas.transferToImageBitmap());
}

const scope = globalThis as unknown as {
  addEventListener(type: 'message', listener: (event: MessageEvent<PlateJob>) => void): void;
  postMessage(message: PlateDone, transfer: Transferable[]): void;
};

scope.addEventListener('message', (event) => {
  try {
    const layers = drawPlate(event.data);
    scope.postMessage({ layers }, layers);
  } catch (error) {
    scope.postMessage({ error: String(error) }, []);
  }
});
