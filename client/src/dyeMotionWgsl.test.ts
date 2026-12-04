import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { CLOTH_CASES } from './city/plainColours.ts';
import { COLOUR_LAYERS } from './city/pictures.ts';
import { cosmeticRamp } from './forge/cosmetics.ts';
import { DYE_FORMULAS, EMBER_PAD } from './forge/dyeMotion.ts';
import { GAME_PALETTE } from './game/appearance/gamePalette.ts';
import { countingGpu } from './gpuForTests.ts';
import { GlowCards } from './player/glowCards.ts';
import { CLOTH_STEP_WGSL, DYE_WGSL, dyeLookWgsl } from './dyeMotionWgsl.ts';

test("the shadow is whole over the clock's wrap: its patches repeat as far as it drifts in one", () => {
  assert.match(DYE_WGSL, /vec2f\(960\.0, 480\.0\)/);
});

test("the shader holds the five moving dyes' ramps and each motion, and reads a picture through its own load", () => {
  const motions = [
    'fn dye_lightning(',
    'fn dye_sun(',
    'fn dye_shadow(',
    'fn dye_spark(',
    'fn dye_shimmer(',
    'fn dye_mark(',
  ];
  for (const name of motions) assert.ok(DYE_WGSL.includes(name), name);
  assert.equal((/array<vec3f, 80>\(([^)]|\)[^;])*\);/s.exec(DYE_WGSL)?.[0].match(/vec3f\(/g) ?? []).length, 80);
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

test("the glow's field is measured from the figure's own middle, an embers card's pad left out", () => {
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

test("the Lamplighters' cloth follows its dye: near, its brightest threads gold and the rest black; far, dark", () => {
  const ramp = cosmeticRamp('lamplighter_gold', GAME_PALETTE) ?? [];
  // The cloth's own case of colour_of, run as the shader runs it, the weave's light given.
  const body = new RegExp(`case ${COLOUR_LAYERS.lamplighter_gold}u: \\{([^]*?)\\n    \\}`).exec(CLOTH_CASES)?.[1] ?? '';
  assert.ok(body.includes('LAMPLIGHT_CLOTH['), 'its own case');
  const script = body.replace(/\/\/[^\n]*/g, '').replaceAll('let ', 'const ');
  const cloth = (light: number, fade: number) =>
    runInNewContext(`(() => {${script}})()`, {
      weave_of: () => light,
      mix: (from: number, to: number, share: number) => from + (to - from) * share,
      floor: Math.floor,
      clamp: (value: number, low: number, high: number) => Math.min(Math.max(value, low), high),
      u32: Math.floor,
      LAMPLIGHT_CLOTH: ramp,
      texel: 0,
      threads: 0,
      fade,
    }) as readonly number[];
  const gold = (colour: readonly number[]) => (colour[0] ?? 0) > 200 && (colour[1] ?? 0) > 150;
  const black = (colour: readonly number[]) => Math.max(...colour) < 60;
  // The weave's light across a thread near the eye, its crossings darkest.
  assert.ok(
    [0.82, 0.86, 0.9].every((light) => black(cloth(light, 1))),
    'its shaded threads black',
  );
  assert.ok(
    [1.04, 1.08].every((light) => gold(cloth(light, 1))),
    'its brightest gold',
  );
  assert.ok(
    [0.95, 1.05].every((light) => black(cloth(light, 0))),
    'far off, dark whatever the weave',
  );
});
