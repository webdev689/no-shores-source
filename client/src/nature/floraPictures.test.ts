import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLORA } from './flora.ts';
import { floraArray, floraBytes } from './floraPictures.ts';

/** A device that keeps the texture asked for and every picture's copy into it. */
function device() {
  const made: GPUTextureDescriptor[] = [];
  const copies: { origin: unknown; level: number; size: unknown }[] = [];
  const gpu = {
    createTexture: (asked: GPUTextureDescriptor) => (made.push(asked), {}),
    queue: {
      copyExternalImageToTexture: (
        from: { origin: unknown },
        into: { mipLevel: number },
        size: { width: number; height: number },
      ) => copies.push({ origin: from.origin, level: into.mipLevel, size }),
    },
  } as unknown as GPUDevice;
  return { gpu, made, copies };
}

const picture = () => ({ close: () => undefined }) as unknown as ImageBitmap;

test("a phone's flora pictures start a mip level down, a quarter the memory; a computer's are whole", () => {
  const side = FLORA.layer;
  const computer = device();
  floraArray(computer.gpu, [picture(), picture()], false);
  assert.deepEqual(
    [computer.made[0]?.size, computer.made[0]?.mipLevelCount],
    [{ width: side, height: side, depthOrArrayLayers: 2 }, FLORA.mips],
  );
  const phone = device();
  floraArray(phone.gpu, [picture(), picture()], true);
  const half = side / 2;
  assert.deepEqual(
    [phone.made[0]?.size, phone.made[0]?.mipLevelCount],
    [{ width: half, height: half, depthOrArrayLayers: 2 }, FLORA.mips - 1],
  );
  // Its first level is the sheet's second, copied from beside the first.
  assert.deepEqual(phone.copies[0], { origin: { x: side, y: 0 }, level: 0, size: { width: half, height: half } });
  assert.equal(phone.copies.length, 2 * (FLORA.mips - 1));
  // A biome's five layers, albedo and normal: 55.9 MB on a computer, 14.0 MB on a phone.
  const pair = (phoneOn: boolean) => Math.round((2 * floraBytes(5, phoneOn)) / 1e5) / 10;
  assert.deepEqual([pair(false), pair(true)], [55.9, 14]);
});
