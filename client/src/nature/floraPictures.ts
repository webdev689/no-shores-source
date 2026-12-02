// The flora's pictures on the GPU: a biome's layers as one texture array, each picture's mip levels copied from where
// they lie beside it in its baked sheet. A phone, whose view is narrow and whose camera stands high, takes them from
// the sheet's second level down: a quarter of the memory (a biome's 56 MB to 14 MB).
import { TEXTURE_USAGE } from '../gpu.ts';
import { FLORA } from './flora.ts';

/** Whether the page plays as a phone, as the game last said (`startPhone`): the flora made then is a phone's. */
export const FLORA_PLAYED = { byPhone: false };

/** The sheet's level a texture array's first is, on a phone (`phone`) and off one. */
const firstLevel = (phone: boolean): number => (phone ? 1 : 0);

/** The bytes one texture array of `layers` takes, its mip levels with it, on a phone (`phone`) or off one. */
export function floraBytes(layers: number, phone: boolean): number {
  let bytes = 0;
  for (let level = firstLevel(phone); level < FLORA.mips; level++) bytes += (FLORA.layer >> level) ** 2 * 4 * layers;
  return bytes;
}

/** A texture array of a biome's layers, each picture's mip levels copied from where they lie beside it: on a phone
 *  (`phone`, as the page is played when the biome comes) from its second level on. */
export function floraArray(
  device: GPUDevice,
  pictures: readonly ImageBitmap[],
  phone = FLORA_PLAYED.byPhone,
): GPUTexture {
  const sheet = FLORA.layer;
  const first = firstLevel(phone);
  const side = sheet >> first;
  const texture = device.createTexture({
    size: { width: side, height: side, depthOrArrayLayers: pictures.length },
    format: 'rgba8unorm',
    mipLevelCount: FLORA.mips - first,
    usage: TEXTURE_USAGE.textureBinding | TEXTURE_USAGE.copyDestination | TEXTURE_USAGE.renderAttachment,
  });
  for (const [layer, picture] of pictures.entries()) {
    for (let level = first; level < FLORA.mips; level++) {
      const size = sheet >> level;
      const origin = level === 0 ? { x: 0, y: 0 } : { x: sheet, y: sheet - ((2 * sheet) >> level) };
      device.queue.copyExternalImageToTexture(
        { source: picture, origin },
        { texture, mipLevel: level - first, origin: { x: 0, y: 0, z: layer } },
        { width: size, height: size },
      );
    }
    picture.close();
  }
  return texture;
}
