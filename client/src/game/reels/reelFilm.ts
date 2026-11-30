// A story reel filmed headless, for the owner to watch it: driven like reelShots.ts through a page on Vite
// (tools/reelFilm.mjs). Its pictures are stepped a frame at a time on the reel's own clock, each handed to the page's
// `__filmFrame`, so a slow software GPU films it at its true pace; its sound is played in real time through the
// game's own audio and recorded, so the two are joined where the plates first rise.
import { type Gpu, TEXTURE_USAGE } from '../../gpu.ts';
import { PICTURE_KEYS } from '../../cinema/plates/pictures/pictures.ts';
import { reelsOf } from '../../cinema/plates/reel.ts';
import { Screen } from '../../cinema/screen.ts';
import { castOf } from '../../speech/cast.ts';
import { readFace } from '../../ui/faceReader.ts';
import { pngOf } from '../../ui/shot.ts';
import { Stack } from '../../ui/stack.ts';
import { Interface } from '../../ui/ui.ts';
import { UiRenderer } from '../../ui/uiRenderer.ts';
import { ReelPlayer, type ReelParts } from './reelPlayer.ts';

/** Where a pass stood when the plates first rose, and when the reel gave the view back, seconds from its start. */
export interface FilmTimes {
  readonly risen: number;
  readonly ended: number;
}

type FrameSink = (nth: number, url: string) => Promise<void>;

const sleep = (millis: number) => new Promise((wake) => setTimeout(wake, millis));
/** The black a film opens on before the plates rise, seconds: the first plate's sounds come in under it. */
const LEAD_S = 2;

/** The game's player over a texture of its own `width` by `height`, its sound going where `sound` says. */
async function staged(width: number, height: number, sound: Pick<ReelParts, 'soundOut' | 'musicOut' | 'duck'>) {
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
  const clock = { now: 0 };
  // No page to hold touches on: the screen's surface is a stand-in.
  const surface = { style: { touchAction: '' } } as unknown as HTMLCanvasElement;
  const screen = new Screen(stack, surface, () => clock.now);
  const story = (await import('../../../../content/story/underDowns.json')).default;
  const cast = castOf((await import('../../../../content/story/cast.json')).default);
  const reels = reelsOf(story, PICTURE_KEYS);
  const player = new ReelPlayer({ gpu, stack, screen, cast, reels, viewSize: () => ({ width, height }), ...sound });
  return { device, target, ui, stack, clock, player };
}

/** Films the reel `key` at `fps`, `width` by `height`, each frame handed to the page's `__filmFrame` as a PNG's data
 *  URL in turn, with no sound. */
export async function filmReel(key: string, width: number, height: number, fps: number): Promise<FilmTimes> {
  const sink = (globalThis as unknown as { __filmFrame?: FrameSink }).__filmFrame;
  if (!sink) throw new Error('no __filmFrame on the page');
  const { device, target, ui, stack, clock, player } = await staged(width, height, { soundOut: () => null });
  let ended = false;
  void player.playReel(key).then(() => void (ended = true));
  const step = 1 / fps;
  let nth = 0;
  // Filmed from the plates' rise, the black before it held LEAD_S whatever the drawing took, and not past the black
  // after: with no game view under it, the view's return is only more black.
  while (!ended && player.stage !== 'back') {
    clock.now += step;
    player.frame(step, false);
    if (player.stage === 'into' || player.stage === 'black') {
      await sleep(5);
      continue;
    }
    const encoder = device.createCommandEncoder();
    player.after?.(encoder, target.createView(), { width, height });
    device.queue.submit([encoder.finish()]);
    ui.frame({ width, height, scale: 1 }, [], step);
    ui.draw(stack.node(ui));
    ui.renderer.present(width, height);
    await device.queue.onSubmittedWorkDone();
    const url = await pngOf(device, target);
    // The first plate's first frame is still the black it rises from: it holds the lead.
    for (let lead = nth === 0 ? Math.round(LEAD_S * fps) : 0; lead > 0; lead--) await sink(nth++, url);
    await sink(nth, url);
    nth += 1;
  }
  return { risen: Math.round(LEAD_S * fps) * step, ended: nth * step };
}

/** Plays the reel `key` in real time through the game's own sound (its score, each plate's sounds and the voice) into
 *  a recorder, its pictures never drawn: the recording as a base64 WebM, and its times. `only` keeps the score alone
 *  or the plates' sounds and voice alone, to hear which a sound is. */
export async function recordReel(
  key: string,
  only: 'score' | 'sounds' | null = null,
): Promise<FilmTimes & { readonly webm: string }> {
  const audio = new AudioContext();
  await audio.resume();
  const into = audio.createMediaStreamDestination();
  const mix = audio.createGain();
  mix.connect(into);
  const out = () => ({ audio, out: mix });
  const { clock, player } = await staged(640, 360, {
    soundOut: only === 'score' ? () => null : out,
    musicOut: only === 'sounds' ? () => null : out,
    duck: () => undefined,
  });
  const recorder = new MediaRecorder(into.stream, { mimeType: 'audio/webm;codecs=opus' });
  const parts: Blob[] = [];
  recorder.ondataavailable = (event) => parts.push(event.data);
  recorder.start();
  const started = performance.now();
  let ended = false;
  void player.playReel(key).then(() => void (ended = true));
  let [last, risen] = [started, -1];
  while (!ended) {
    await sleep(16);
    const now = performance.now();
    clock.now += (now - last) / 1000;
    player.frame(Math.min(0.1, (now - last) / 1000), false);
    if (risen < 0 && player.stage === 'reel') risen = (now - started) / 1000;
    last = now;
  }
  const endedAt = (performance.now() - started) / 1000;
  // The sound falling away after the view is back is kept.
  await sleep(1500);
  const stopped = new Promise((done) => (recorder.onstop = done));
  recorder.stop();
  await stopped;
  const bytes = new Uint8Array(await new Blob(parts, { type: 'audio/webm' }).arrayBuffer());
  let binary = '';
  for (let from = 0; from < bytes.length; from += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(from, from + 0x8000));
  await audio.close();
  return { webm: btoa(binary), risen, ended: endedAt };
}
