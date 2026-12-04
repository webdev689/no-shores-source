import { builtFile } from '../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { BreachSeen } from '../network/breachMessages.ts';
import { RUN_DARK_M, idleBells, runAir, runLightAt, runSky, shoresShown, undergroundSky } from './breachLook.ts';
import { DARK_RGB } from './dungeonScene.ts';
import { SKY_WGSL } from '../sky/skyUniform.ts';
import { PROPS_SHADER } from './eventPropsShader.ts';
import { SHADER as FIGURE_SHADER } from './figureView.ts';
import { BREACH_SKY_WGSL, RUN_SHAPE, RUN_SHAPE_FAR, RUN_SMOKE } from './breachSky.ts';
import { breachPlanOf, spaceSocket } from './breachPlan.ts';

const MODULE = builtFile(new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url));
const plan = breachPlanOf(new WebAssembly.Module(await readFile(MODULE)));
const seen = (more: Partial<BreachSeen>) => ({ rifts: [], awayShore: -1, ...more }) as BreachSeen;

test('a shore is drawn only while someone stands in it, a rift to it opens, or the Steward has taken some there', () => {
  const [was, isNow] = plan.shores.shores ?? [];
  const [stewardWas, stewardIs] = plan.shores.steward ?? [];
  assert.ok(was && isNow && stewardWas && stewardIs);
  assert.deepEqual([...shoresShown(plan, seen({}), [[0, 0, 60]])], [], 'from the Descent, none');
  assert.deepEqual([...shoresShown(plan, seen({ rifts: [0, 1] }), [])], [isNow], 'a rift opening');
  assert.deepEqual([...shoresShown(plan, seen({ awayShore: 1 }), [])], [stewardIs], "the Steward's taken");
  const inside = spaceSocket(plan, stewardWas, 'arrival');
  assert.ok(inside);
  assert.deepEqual([...shoresShown(plan, seen({}), [inside])], [stewardWas], 'a player standing in one');
});

test('a sleeping bell hangs at every bell socket of the spaces drawn but where a bell foe stands', () => {
  const first = spaceSocket(plan, 'choir', 'bell-1');
  assert.ok(first);
  const idle = idleBells(plan, (key) => key === 'choir', [[first[0] + 0.5, first[1], first[2]]]);
  assert.equal(idle.length, 6, "the Choir's seven, one woken");
  assert.ok(!idle.some((bell) => bell[0] === first[0] && bell[1] === first[1]));
});

test("the run's sky is underground: no key light, a low cool light from above, all lost in its air past its reach", () => {
  const sky = runSky(12);
  assert.deepEqual(sky.keyLight, [0, 0, 0]);
  assert.equal(sky.darkM, RUN_DARK_M);
  assert.equal(sky.worldS, 12, 'the water ripples by the seconds');
  const [red, green, blue] = sky.ambientSky;
  assert.ok(blue > red, 'cool');
  assert.ok(0.2126 * red + 0.7152 * green + 0.0722 * blue < 0.35, "dimmer than a clear noon's 0.35");
  const dark = runLightAt(sky, []);
  const lit = runLightAt(sky, [{ fromEye: [1, 0, 0], reachM: 7, light: [1, 0.6, 0.3] }]);
  assert.ok(
    dark.every((part) => part < 0.55),
    'far from any lamp a figure is dimmer than in the open shade',
  );
  assert.ok((lit[0] ?? 0) > (dark[0] ?? 0) + 0.4, 'and warm by a fire');
  assert.ok(lit.every((part) => part <= 1.2));
});

const luminance = ([red, green, blue]: readonly number[]) =>
  0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);

test("the run's sky is never black: its air's darkest share, overhead, stays over 0.025, and burns low all round", () => {
  const sky = runSky(12);
  const shares = Array.from({ length: 41 }, (_unused, step) => {
    const up = -1 + step / 20;
    return luminance(runAir(sky, [Math.sqrt(1 - up * up), 0, up]));
  });
  assert.ok(Math.min(...shares) > 0.025, `darkest ${Math.min(...shares)}`);
  const level = runAir(sky, [0, -1, 0]);
  assert.deepEqual(level, [...sky.horizon], 'level with the eye, the burning band');
  assert.ok(luminance(level) > 4 * luminance(runAir(sky, [0, 0, 1])), 'brightest low, darkest overhead');
  assert.ok((level[0] ?? 0) > 2 * (level[1] ?? 0), 'red, the fire far off');
  assert.ok(luminance(runAir(sky, [0, 1, -1])) > 0.05, 'and under the horizon its glow from below');
});

test('the run fades at its far end into the colour its sky draws there, never to a single dark', () => {
  // Past RUN_DARK_M a prop and a figure are wholly the run's air along their line, which the sky is drawn from.
  assert.match(PROPS_SHADER, /mix\(colour\.rgb, run_air\(from_eye\), dark_share\(from_eye\)\)/);
  assert.match(FIGURE_SHADER, /mix\(shown\.rgb, run_air\(in\.from_eye\), dark\)/);
  assert.match(BREACH_SKY_WGSL, /var colour = run_air\(dir\);/);
  assert.doesNotMatch(PROPS_SHADER + FIGURE_SHADER, /sky_state\.fog\.rgb, dark/);
  const sky = runSky(0);
  for (const toward of [
    [1, 0, 0],
    [0, 1, 0.2],
    [0.3, -1, -0.4],
  ] as const)
    assert.ok(luminance(runAir(sky, toward)) > 0.05, `the far air toward ${toward} is not dark`);
});

test("the horizon's shapes stand black against the burning band above a short haze over the horizon line", () => {
  const band = luminance(runSky(0).horizon);
  for (const shape of [RUN_SHAPE, RUN_SHAPE_FAR]) {
    assert.ok(luminance(shape) < 0.012, `a silhouette's luminance ${luminance(shape)} under 0.012`);
    assert.ok(luminance(shape) < band / 20, 'a twentieth of the band behind it at most');
  }
  assert.match(BREACH_SKY_WGSL, /let haze = 1\.0 - smoothstep\(0\.0, 0\.025, up\);/, 'black only above the haze');
});

test("the smoke's darkest, overhead, is never black: a luminance of at least 0.02", () => {
  assert.ok(luminance(RUN_SMOKE.map((part) => part * 0.7)) >= 0.02);
  assert.match(BREACH_SKY_WGSL, /SMOKE \* \(0\.7 \+ 0\.3 \* out\)/, 'seven tenths of it overhead');
});

test("WGSL's run_air and its TypeScript twin runAir share their numbers", () => {
  const body = /fn run_air\(direction: vec3f\) -> vec3f \{([^}]*)\}/.exec(SKY_WGSL)?.[1] ?? '';
  assert.match(body, /pow\(smoothstep\(0\.0, 0\.85, up\), 0\.6\)/, 'from the band to the zenith');
  assert.match(body, /1\.0 - smoothstep\(-0\.35, 0\.0, up\)/, 'from the band to the glow below');
  const sky = runSky(0);
  const airAt = (up: number) => runAir(sky, [Math.sqrt(1 - up * up), 0, up]);
  const near = (got: readonly number[], want: readonly number[]) =>
    got.every((part, index) => Math.abs(part - (want[index] ?? 0)) < 1e-9);
  assert.ok(near(airAt(0.85), sky.zenith), 'the zenith reached at 0.85');
  assert.ok(near(airAt(-0.35), sky.fogColour), 'the glow below reached at -0.35');
  // Half way to 0.85 the smoothstep stands at a half, eased by the power 0.6.
  const eased = sky.horizon.map((part, index) => part + ((sky.zenith[index] ?? 0) - part) * 0.5 ** 0.6);
  assert.ok(near(airAt(0.425), eased), 'eased by 0.6');
});

test("a dungeon or a passage carries none of the run's colours or reach in its sky", () => {
  const under = undergroundSky(5);
  for (const colour of [under.zenith, under.horizon, under.fogColour]) assert.deepEqual([...colour], [...DARK_RGB]);
  assert.equal(under.darkM, 0);
  assert.deepEqual(under.ambientSky, runSky(5).ambientSky, 'lit as the run is');
});
