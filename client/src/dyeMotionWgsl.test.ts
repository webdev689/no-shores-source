import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { CLOTH_CASES } from './city/cityShaders.ts';
import { CLOTH_COLOURS, COLOUR_LAYERS } from './city/pictures.ts';
import { cosmeticRamp } from './forge/cosmetics.ts';
import { DYE_FORMULAS, EMBER_PAD, markAlpha } from './forge/dyeMotion.ts';
import { GAME_PALETTE } from './game/appearance/gamePalette.ts';
import { countingGpu } from './gpuForTests.ts';
import { GlowCards } from './player/glowCards.ts';
import { CLOTH_STEP_WGSL, DYE_WGSL, dyeLookWgsl } from './dyeMotionWgsl.ts';

test("the shadow is whole over the clock's wrap: its patches repeat as far as it drifts in one", () => {
  assert.match(DYE_WGSL, /vec2f\(960\.0, 480\.0\)/);
});

test("the shader holds the four moving dyes' ramps and each motion, and reads a picture through its own load", () => {
  for (const name of ['fn dye_lightning(', 'fn dye_sun(', 'fn dye_shadow(', 'fn dye_spark(', 'fn dye_mark('])
    assert.ok(DYE_WGSL.includes(name), name);
  assert.equal((/array<vec3f, 64>\(([^)]|\)[^;])*\);/s.exec(DYE_WGSL)?.[0].match(/vec3f\(/g) ?? []).length, 64);
  const look = dyeLookWgsl('card_dye', '', (place) => `textureLoad(picture, ${place}, 0)`);
  assert.match(look, /fn card_dye\(at: vec2i, size: vec2i, clock: f32, moves: u32\) -> vec4f/);
  assert.match(look, /textureLoad\(picture, spark\.xy, 0\)/);
});

test('every shader that draws a dressed picture moves its dye: the scene, the Test Ground, first person, the interface', async () => {
  const shaders = {
    figures: (await import('./game/figureView.ts')).SHADER,
    testGround: (await import('./testground/sceneView.ts')).SHADER,
    firstPerson: (await import('./firstperson/firstPersonView.ts')).SHADER,
    ui: (await import('./ui/uiShader.ts')).UI_SHADER,
  };
  for (const [name, code] of Object.entries(shaders)) {
    assert.ok(code.includes('fn dye_spark('), `${name} holds the motions`);
    assert.match(code, /(card|frame|ui)_dye\(/, `${name} draws through them`);
    assert.doesNotMatch(code.replace(/fn \w+_dye\([^]*?\n}\n/, ''), /if \(texel\.a < 0\.5\) \{ discard; \}/, name);
  }
});

test('the shader draws each motion by the very formula the motion tests evaluate', () => {
  for (const [name, text] of Object.entries(DYE_FORMULAS)) {
    const drawn = text.replaceAll('hash(', 'dye_hashf(');
    assert.ok((name === 'clothStep' ? CLOTH_STEP_WGSL : DYE_WGSL).includes(drawn), name);
  }
});

test("every reader of a figure's height or middle leaves an embers card's pad out", async () => {
  const { STATUS_WGSL } = await import('./player/cardLooks.ts');
  assert.match(STATUS_WGSL, /let height = max\(root\.y - pad\.y, 1\.0\);/);
  assert.match(STATUS_WGSL, /textureDimensions\(picture\)\) - vec2f\(pad\.x \* 2\.0, pad\.y\)/);
  for (const path of ['./game/figureView.ts', './testground/sceneView.ts']) {
    const { SHADER } = (await import(path)) as { SHADER: string };
    assert.match(SHADER, /card_shade\([^;]*dye_pad\(u32\(card\.root\.z\)\)\)/s, path);
  }
  // The glow's field is measured from the figure's own middle: its card's pad rides the glow's uniform.
  const { gpu } = countingGpu();
  const written: number[][] = [];
  gpu.device.queue.writeBuffer = ((_buffer: GPUBuffer, _offset: number, data: Float32Array) =>
    written.push([...data])) as GPUQueue['writeBuffer'];
  const glows = new GlowCards(gpu, 'rgba8unorm', 'depth32float');
  const card = { texture: {} as GPUTexture, width: 20, height: 40, root: [10, 40] as const };
  const glowing = { ...card, glow: { texture: { createView: () => ({}) } as unknown as GPUTexture, look: 2 as const } };
  const pass = { setPipeline() {}, setBindGroup() {}, draw() {} } as unknown as GPURenderPassEncoder;
  const drawn = (moves?: number) => {
    written.length = 0;
    glows.draw(pass, new Float32Array(16), [1, 0], 0, [
      { card: { ...glowing, ...(moves && { moves }) }, x: 0, y: 0, z: 0, flip: false, metres: 0.02 },
    ]);
    return written.at(-1)?.[10];
  };
  assert.equal(drawn(8), EMBER_PAD.top, 'embers');
  assert.equal(drawn(1), 0, 'lightning');
  assert.equal(drawn(), 0, 'no moving dye');
});

test("the Lamplighters' cloth follows its dye: the weave's brightest threads gold, the rest black; the others keep theirs", () => {
  const ramp = cosmeticRamp('lamplighter_gold', GAME_PALETTE) ?? [];
  const step = runInNewContext(`(light) => ${CLOTH_STEP_WGSL}`, {
    floor: Math.floor,
    clamp: (value: number, low: number, high: number) => Math.min(Math.max(value, low), high),
  }) as (light: number) => number;
  // The weave's light across a thread, its crossings darkest, as weave_of gives it near the eye.
  const threads = [0.82, 0.86, 0.9, 0.95, 1.0, 1.04, 1.08].map((light) => ramp[step(light)] ?? [0, 0, 0]);
  const gold = (colour: readonly number[]) => (colour[0] ?? 0) > 200 && (colour[1] ?? 0) > 150;
  const black = (colour: readonly number[]) => Math.max(...colour) < 60;
  assert.ok(threads.slice(0, 3).every(black), 'its shaded threads black');
  assert.ok(threads.slice(-2).every(gold), 'its brightest gold');
  assert.ok(
    CLOTH_CASES.includes(`case ${COLOUR_LAYERS.lamplighter_gold}u: {`) && CLOTH_CASES.includes('LAMPLIGHT_CLOTH['),
  );
  for (const cloth of ['stormcaller_blue', 'veiled_dusk'] as const) {
    const tint = CLOTH_COLOURS[cloth].map((channel) => channel.toFixed(3)).join(', ');
    assert.ok(CLOTH_CASES.includes(`case ${COLOUR_LAYERS[cloth]}u: { return vec3f(${tint})`), cloth);
  }
  assert.ok(markAlpha(1, 0) > 0);
});
