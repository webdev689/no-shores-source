// A GPU for tests that makes what it is asked for and draws nothing, counting the buffers and textures made and not
// yet destroyed, so a test can hold a view to letting go of everything it made; and its bind groups checked against
// their layouts as WebGPU's validation checks them.
import type { Gpu } from './gpu.ts';

/** A device's bind group layouts and bind groups as WebGPU validates them: a layout laid out by hand keeps its
 *  entries, and a group made for one that binds other than each of them is refused. A pipeline's own ('auto') layout
 *  is not checked. */
export const CHECKED_BINDINGS = {
  createBindGroupLayout: (made: GPUBindGroupLayoutDescriptor) => ({ entries: [...made.entries] }),
  createBindGroup: (made: GPUBindGroupDescriptor) => {
    const laid = (made.layout as { entries?: readonly GPUBindGroupLayoutEntry[] }).entries;
    const wanted = laid?.map((entry) => entry.binding).sort((a, b) => a - b);
    const bound = [...made.entries].map((entry) => entry.binding).sort((a, b) => a - b);
    if (wanted && wanted.join() !== bound.join())
      throw new Error(`a bind group binds ${bound.join(', ')} for a layout of ${wanted.join(', ')}`);
    return {};
  },
};

export interface CountingGpu {
  readonly gpu: Gpu;
  /** The buffers and textures made and not destroyed. */
  live(): number;
}

export function countingGpu(): CountingGpu {
  let live = 0;
  const held = <T extends object>(made: T): T & { destroy(): void } => {
    live++;
    let gone = false;
    return Object.assign(made, {
      destroy() {
        if (!gone) live--;
        gone = true;
      },
    });
  };
  const pass = { setPipeline() {}, setBindGroup() {}, setVertexBuffer() {}, setIndexBuffer() {}, draw() {}, end() {} };
  const device = {
    createShaderModule: () => ({}),
    createRenderPipeline: () => ({ getBindGroupLayout: () => ({}) }),
    createRenderPipelineAsync: () => Promise.resolve({ getBindGroupLayout: () => ({}) }),
    createComputePipeline: () => ({ getBindGroupLayout: () => ({}) }),
    ...CHECKED_BINDINGS,
    createPipelineLayout: () => ({}),
    createSampler: () => ({}),
    createBuffer: (made: { size: number }) => held({ size: made.size }),
    createTexture: (made: { size: number[] }) =>
      held({ depthOrArrayLayers: made.size[2] ?? 1, createView: () => ({}) }),
    createCommandEncoder: () => ({ beginRenderPass: () => pass, copyTextureToTexture() {}, finish: () => ({}) }),
    queue: { writeTexture() {}, writeBuffer() {}, submit() {}, copyExternalImageToTexture() {} },
  };
  const context = { getCurrentTexture: () => ({ createView: () => ({}) }) };
  return { gpu: { device, format: 'bgra8unorm', context } as unknown as Gpu, live: () => live };
}
