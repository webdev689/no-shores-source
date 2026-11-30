// The story's plates pictured headless through tools/uiShot.mjs: a plate drawn whole as the reel draws it, and a
// moment of a bleed between two, through the real compositor on the GPU.
import { type Gpu, TEXTURE_USAGE } from '../../gpu.ts';
import { PICTURE_KEYS, PICTURES } from '../../cinema/plates/pictures/pictures.ts';
import { BLEED_S, reelsOf, timeReel } from '../../cinema/plates/reel.ts';
import { Screen } from '../../cinema/screen.ts';
import { castOf, scenesOf } from '../../speech/cast.ts';
import { readFace } from '../../ui/faceReader.ts';
import { pngOf } from '../../ui/shot.ts';
import { Stack } from '../../ui/stack.ts';
import { Interface } from '../../ui/ui.ts';
import { UiRenderer } from '../../ui/uiRenderer.ts';
import { ReelPlayer, typedSeconds } from './reelPlayer.ts';

/** A canvas's picture as a PNG's data URL. */
async function dataUrl(canvas: OffscreenCanvas): Promise<string> {
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}

/** The plate `picture` drawn from `seed`, `width` by `height`, its three layers laid one over another as the reel
 *  lays them when still, and how long it took on the console. */
export async function plateShot(picture: string, seed: number, width: number, height: number): Promise<string> {
  const drawn = PICTURES[picture];
  if (!drawn) throw new Error(`no picture "${picture}"`);
  const layers = [0.5, 1, 1].map((scale) => new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale)));
  const [far, middle, near] = layers.map((canvas) => canvas.getContext('2d'));
  if (!far || !middle || !near) throw new Error('no 2D canvas');
  const started = performance.now();
  far.scale(0.5, 0.5);
  drawn.draw({ far, middle, near }, width, height, seed);
  console.warn(`${picture} drawn in ${Math.round(performance.now() - started)} ms`);
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no 2D canvas');
  for (const layer of layers) context.drawImage(layer, 0, 0, width, height);
  return dataUrl(canvas);
}

/** The reel `key` of the mission's story as the player sees it, `width` by `height`: the whole player (plates, bars,
 *  captions) over a texture, played on to plate `plate` and, for `bleed` from 0 to 1, that far into its bleed into the
 *  next; for a `bleed` under 0, its line `line` typed whole. With `over`, the scene the reel names as said over it is
 *  typed under it, as Kerra reads Thule's orders. With `hint`, the skip half held, its hint naming `key` (the pad's
 *  button), or a touch's where the page is played by touch. */
export async function reelShot(
  key: string,
  plate: number,
  bleed: number,
  width: number,
  height: number,
  line = 0,
  over = false,
  hint?: { readonly key?: string; readonly touch?: boolean },
): Promise<string> {
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('no GPU adapter');
  const device = await adapter.requestDevice();
  const format: GPUTextureFormat = 'rgba8unorm';
  const target = device.createTexture({
    size: [width, height],
    format,
    usage: TEXTURE_USAGE.renderAttachment | TEXTURE_USAGE.copySource,
  });
  const gpu = { device, format, context: { getCurrentTexture: () => target } } as unknown as Gpu;
  const ui = new Interface(new UiRenderer(gpu, await readFace()));
  const stack = new Stack();
  let now = 0;
  // No page to hold touches on: the screen's surface is a stand-in.
  const surface = { style: { touchAction: '' } } as unknown as HTMLCanvasElement;
  // A page played by touch, as a phone's says it is.
  if (hint?.touch) Object.assign(globalThis, { matchMedia: () => ({ matches: true }) });
  const screen = new Screen(stack, surface, () => now);
  const story = (await import('../../../../content/story/underDowns.json')).default;
  const cast = castOf((await import('../../../../content/story/cast.json')).default);
  const reels = reelsOf(story, PICTURE_KEYS);
  const kept = reels[key];
  if (!kept) throw new Error(`no reel "${key}"`);
  const said = over && kept.over ? (scenesOf(story, cast)[kept.over] ?? []).map((each) => each.say) : undefined;
  const [first, ...rest] = kept.plates;
  const reel = said && first ? { ...kept, plates: [{ ...first, lines: said }, ...rest] } : kept;
  const player = new ReelPlayer({
    gpu,
    stack,
    screen,
    cast,
    reels,
    soundOut: () => null,
    viewSize: () => ({ width, height }),
    ...(hint?.key ? { skipKey: () => hint.key ?? '' } : {}),
  });
  void player.playReel(key, said);
  // Through the scene's fade to black and its black, the plates drawn meanwhile, to the plates themselves.
  while (!player.after) {
    now += 1 / 30;
    player.frame(1 / 30, false);
    await new Promise((wake) => setTimeout(wake, 10));
  }
  const timed = timeReel(reel, typedSeconds);
  const shown = timed.plates[plate];
  const following = timed.plates[plate + 1];
  if (!shown) throw new Error(`no plate ${plate}`);
  const seconds =
    bleed < 0 || !following ? (shown.lines[line]?.end ?? shown.open + 3) + 0.4 : following.open + bleed * BLEED_S;
  // On to that moment in the reel's own time, waiting as it waits on a plate still being drawn.
  const step = 1 / 30;
  for (let frames = 0; player.reelTime < seconds - 1e-6 && frames < seconds / step + 600; frames++) {
    const before = player.reelTime;
    now += step;
    player.frame(step, false);
    if (player.reelTime === before) await new Promise((wake) => setTimeout(wake, 20));
  }
  if (player.reelTime < seconds - 1e-6 && seconds <= timed.total)
    throw new Error(`the reel stood at ${player.reelTime.toFixed(2)} s, short of ${seconds.toFixed(2)} s`);
  // The skip held half a second, its hint half filled.
  for (let frames = 0; hint && frames < 15; frames++) {
    now += step;
    player.frame(step, true);
  }
  for (let frame = 0; frame < 3; frame++) {
    now += 1 / 60;
    const encoder = device.createCommandEncoder();
    player.after?.(encoder, target.createView(), { width, height });
    device.queue.submit([encoder.finish()]);
    ui.frame({ width, height, scale: 1 }, [], 1 / 60);
    ui.draw(stack.node(ui));
    ui.renderer.present(width, height);
    await device.queue.onSubmittedWorkDone();
    await new Promise((wake) => setTimeout(wake, 150));
  }
  return pngOf(device, target);
}
