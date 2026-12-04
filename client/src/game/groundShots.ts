// Pictures of open ground headless, for `tools/uiShot.mjs`, each drawn by the game's own drawers (a block of a hub
// town's forest, a passage zone's hollow, a node's island worked by the life skills), and the picture read back as a
// PNG. The game never imports it.
import { isleTiles } from './isleTiles.ts';
import { REVERSED_DEPTH } from '../editor/orbit.ts';
import { BUFFER_USAGE, type Gpu, TEXTURE_USAGE } from '../gpu.ts';
import { ISLE_MANIFEST } from '../islands/isleManifest.ts';
import type { IsleShown } from '../islands/islePlan.ts';
import { GROWTH_ROLES, IslesView } from '../islands/isleView.ts';
import { ShadowMap } from '../shadow.ts';
import { startSkyLaw } from '../sky/skyLaw.ts';
import { SkyDriver } from '../sky/skyDriver.ts';
import { skyUniformFor } from '../sky/skyUniform.ts';
import { CITY_LAMPS, lampsRound } from '../sky/lamps.ts';
import { Flames } from '../cinema/flames.ts';
import { DepthCopy } from './depthCopy.ts';
import { DAY_S } from '../sky/worldClock.ts';
import type { ShoreField } from '../water/shore.ts';
import { SAMPLES } from '../water/waterView.ts';
import { StillShots } from './stillShots.ts';
import { MarkDraw } from '../combat/markDraw.ts';
import { MARKS_LIFT_M } from '../combat/marks.ts';
import { fromEyeMatrix, shifted, type Shot } from './camera.ts';
import { IslesNature } from './isleNature.ts';
import { warmFlora } from '../nature/flora.ts';
import { surfacesOf } from '../city/surfaces.ts';
import type { WorkDrawn } from './skills/workShown.ts';

const MAP_READ = 0x1;
/** Behind open ground, where the game draws its sky's dome with the water's backdrop. */
const SKY: GPUColor = [0.55, 0.66, 0.78, 1];

/** The texture's pixels as a PNG's data URL. */
export async function readBack(device: GPUDevice, target: GPUTexture): Promise<string> {
  const [width, height] = [target.width, target.height];
  const row = Math.ceil((width * 4) / 256) * 256;
  const buffer = device.createBuffer({
    size: row * height,
    usage: BUFFER_USAGE.copyDestination | BUFFER_USAGE.mapRead,
  });
  const encoder = device.createCommandEncoder();
  encoder.copyTextureToBuffer({ texture: target }, { buffer, bytesPerRow: row }, [width, height]);
  device.queue.submit([encoder.finish()]);
  await buffer.mapAsync(MAP_READ);
  const bytes = new Uint8Array(buffer.getMappedRange());
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let line = 0; line < height; line++)
    pixels.set(bytes.subarray(line * row, line * row + width * 4), line * width * 4);
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext('2d')?.putImageData(new ImageData(pixels, width, height), 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}

/** Open ground drawn as the game draws it: the islands' ground and modules and the land's own plants, lit and
 *  shadowed by the sky of its own climate over where it lies in the world (`at`) at the world's `hour`, under no sea
 *  but its `still` water where it holds some (a forest block's pond, drawn as the game's scene draws it), its embers'
 *  fires burning over it and their lamps lit (`CITY_LAMPS`); `pieces`, where given, answers what draws over it each
 *  frame.
 *  The kits' packs are the published ones, or read from `packs`, a prefix, as a page's `?islePacks=` reads them; its
 *  plants and rocks worked as `work` has them (the life skills' acts, `skills/workShots.ts`). */
export async function groundFrames(
  gpu: Gpu,
  shown: IsleShown,
  shot: Shot,
  { at, hour, still }: { readonly at: readonly [number, number]; readonly hour: number; readonly still?: ShoreField },
  pieces:
    ((isles: IslesView) => { drawInto(pass: GPURenderPassEncoder, fromEye: Float32Array, shot: Shot): void }) | null,
  packs: string | null = null,
  work: Pick<WorkDrawn, 'worked' | 'cracked' | 'marks'> | null = null,
): Promise<void> {
  const { device } = gpu;
  const law = fetch('/land.wasm')
    .then((answer) => answer.arrayBuffer())
    .then(startSkyLaw);
  const sky = new SkyDriver(law, skyUniformFor(device), { seconds: () => (hour / 24) * DAY_S });
  await law;
  const isles = new IslesView(gpu, ISLE_MANIFEST, packs, undefined, GROWTH_ROLES, isleTiles(gpu), surfacesOf(gpu));
  const nature = new IslesNature(gpu);
  [nature.worked, isles.cracked] = [work?.worked ?? [], work?.cracked ?? []];
  // The work's marks (a cut, a stump's top, the pieces), lifted over the land as the game's foot lifts them.
  const marks = work?.marks.length ? new MarkDraw(gpu, SAMPLES) : null;
  marks?.set(work?.marks ?? [], shot.eye);
  isles.show([shown]);
  nature.show([shown]);
  // The kits' packs and the plants' flora fetched first, as the game warms them before a place is shown.
  await Promise.all([isles.warm(shown), warmFlora(shown.climate)]);
  const shadow = new ShadowMap(gpu);
  const { width, height } = gpu.context.getCurrentTexture();
  const usage = TEXTURE_USAGE.renderAttachment;
  const colour = device.createTexture({ size: [width, height], format: gpu.format, usage, sampleCount: SAMPLES });
  const depth = device.createTexture({
    size: [width, height],
    format: REVERSED_DEPTH.format,
    usage: usage | TEXTURE_USAGE.textureBinding,
    sampleCount: SAMPLES,
  });
  // The embers' fires, over the picture where the scene's depth lets them show, as the game's scene draws them.
  const [flames, copy] = [new Flames(gpu), new DepthCopy(gpu)];
  for (const fire of CITY_LAMPS.fires) flames.light(fire.at, fire.sizeM, fire.seed, fire.along, fire.casts);
  const flat = device.createTexture({
    size: [width, height],
    format: 'r32float',
    usage: usage | TEXTURE_USAGE.textureBinding,
  });
  const ground = isles.groundAt(shot.eye[0], shot.eye[1]) ?? 0;
  const water = still ? new StillShots(gpu, still, [width, height]) : null;
  let daylight = 1;
  for (let frame = 0; frame < 6; frame++) {
    // A matrix of each frame's own, as the game's: the plants keep their tiles once a frame, known by it.
    const fromEye = fromEyeMatrix(shot, width / height);
    const seconds = 1 + frame * 0.1;
    const lamps = lampsRound(shot.eye, [...CITY_LAMPS.current, ...flames.lamps], null, daylight, seconds);
    const { look } = sky.frame([shot.eye[0] + at[0], shot.eye[1] + at[1], shot.eye[2]], shown.climate, lamps, ground);
    daylight = look.daylight;
    isles.show([shown]);
    const encoder = device.createCommandEncoder();
    shadow.update(shot.eye, shot.yaw, Math.max(1, shot.eye[2] - ground), look.key);
    shadow.cast(encoder, (cast) => {
      isles.castInto(cast, fromEye, shot, 0, shadow);
      nature.castInto(cast, fromEye, shot, 0, shadow);
    });
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: colour.createView(),
          resolveTarget: (water?.land ?? gpu.context.getCurrentTexture()).createView(),
          clearValue: SKY,
          loadOp: 'clear',
          storeOp: 'discard',
        },
      ],
      depthStencilAttachment: {
        view: depth.createView(),
        depthClearValue: REVERSED_DEPTH.clearValue,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
    });
    isles.drawInto(pass, fromEye, shot, seconds, shadow);
    nature.drawInto(pass, fromEye, shot, 0, shadow);
    pieces?.(isles).drawInto(pass, fromEye, shot);
    marks?.drawSolid(pass, shifted(fromEye, [-shot.eye[0], -shot.eye[1], MARKS_LIFT_M - shot.eye[2]]));
    flames.drawInto(pass, fromEye, shot, seconds);
    pass.end();
    copy.encode(encoder, depth, flat);
    const drawn = { flat, multisampled: colour, multidepth: depth };
    water?.encode(encoder, shot, { fromEye, time: seconds, ground, shadow }, drawn, gpu.context.getCurrentTexture());
    flames.overWater(encoder, gpu.context.getCurrentTexture().createView(), fromEye, flat);
    device.queue.submit([encoder.finish()]);
    await device.queue.onSubmittedWorkDone();
    // Room for the kits' packs and the plants' forms to come before the next frame.
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  // Its lamps and fires let go, so the next picture of the page lights only its own.
  isles.destroy();
  flames.destroy();
  flat.destroy();
  marks?.destroy();
  water?.destroy();
}
