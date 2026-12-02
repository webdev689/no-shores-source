// The flora's pictures on the GPU: a biome's layers as one texture array, each picture's mip levels copied from where
// they lie beside it in its baked sheet.
import { TEXTURE_USAGE } from '../gpu.ts';
import { FLORA } from './flora.ts';

/** A texture array of a biome's layers, each picture's mip levels copied from where they lie beside it. */
export function floraArray(device: GPUDevice, pictures: readonly ImageBitmap[]): GPUTexture {
  const side = FLORA.layer;
  const texture = device.createTexture({
    size: { width: side, height: side, depthOrArrayLayers: pictures.length },
    format: 'rgba8unorm',
    mipLevelCount: FLORA.mips,
    usage: TEXTURE_USAGE.textureBinding | TEXTURE_USAGE.copyDestination | TEXTURE_USAGE.renderAttachment,
  });
  for (const [layer, picture] of pictures.entries()) {
    for (let level = 0; level < FLORA.mips; level++) {
      const size = side >> level;
      const origin = level === 0 ? { x: 0, y: 0 } : { x: side, y: side - ((2 * side) >> level) };
      device.queue.copyExternalImageToTexture(
        { source: picture, origin },
        { texture, mipLevel: level, origin: { x: 0, y: 0, z: layer } },
        { width: size, height: size },
      );
    }
    picture.close();
  }
  return texture;
}
