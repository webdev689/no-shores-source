import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DYE_WGSL, dyeLookWgsl } from './dyeMotionWgsl.ts';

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
