import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Gpu } from '../gpu.ts';
import type { SkyLook } from '../sky/skyUniform.ts';
import { skyUniformFor } from '../sky/skyUniform.ts';
import { DungeonDrawers } from './dungeonDrawers.ts';
import { DARK_RGB } from './dungeonScene.ts';
import { DrainView } from './drain.ts';
import { landsAfter } from './dungeonCollapses.ts';
import type { Box, DungeonLayout } from './dungeonLayout.ts';
import type { CollapseLaid } from './dungeonPieces.ts';
import { DUNGEON_MAP } from './dungeonMap/dungeonMap.ts';
import { STOREYED } from './dungeonMap/mapStoreys.test.ts';
import type { FigureView } from './figureView.ts';
import type { Foot, FootFrame } from './foot.ts';
import { countingGpu } from '../gpuForTests.ts';
import { Stack } from '../ui/stack.ts';
import { ReelPlayer } from './reels/reelPlayer.ts';
import { drawnAtOnce } from './reels/reelsForTests.ts';

test('each frame writes the sky it is drawn under: a dungeon entered straight from a run draws under none of the run', () => {
  // A device whose every call answers another such stand-in, but a pipeline built off the frame, which never comes.
  const stand: object = new Proxy(function stub() {}, {
    get: (_target, key) =>
      key === 'then'
        ? undefined
        : key === Symbol.toPrimitive
          ? () => 0
          : key === 'createRenderPipelineAsync'
            ? () => new Promise(() => undefined)
            : stand,
    apply: () => stand,
  });
  const device = stand as unknown as GPUDevice;
  const written: SkyLook[] = [];
  const sky = skyUniformFor(device);
  sky.write = (look) => void written.push(look);
  const figures = { drawInto: () => undefined } as unknown as FigureView;
  const drawers = new DungeonDrawers(
    { device, context: stand, format: 'bgra8unorm' } as unknown as Gpu,
    figures,
    new Promise(() => undefined),
    () => null,
  );
  const shot = { eye: [0, 0, 50], yaw: 0, pitch: 0, fov: 1, near: 0.1, far: 500 } as const;
  const shown = { figures: [], shot } as unknown as FootFrame;
  const fight = { under: { drawInto: () => undefined }, over: { drawInto: () => undefined } };
  const size = { width: 64, height: 36 };
  drawers.drawRun(shown, size, 1, fight, { drawInto: () => undefined, fires: [] });
  assert.ok((written.at(-1)?.darkM ?? 0) > 0, 'the run draws under its own dark');
  const foot = { held: { cache: null, encounter: null }, finds: { drawn: [] } } as unknown as Foot;
  drawers.draw(foot, shown, size, 2, fight);
  assert.equal(written.length, 2, 'the dungeon frame writes its own sky');
  assert.equal(written.at(-1)?.darkM ?? 0, 0, "with none of the run's dark");
  assert.deepEqual([...(written.at(-1)?.horizon ?? [])], [...DARK_RGB], "nor the run's colours");
});

test("low health's grey edge drains a run's frame and a dungeon's as it drains the world's", () => {
  const stand: object = new Proxy(function stub() {}, {
    get: (_target, key) =>
      key === 'then'
        ? undefined
        : key === Symbol.toPrimitive
          ? () => 0
          : key === 'createRenderPipelineAsync'
            ? () => new Promise(() => undefined)
            : stand,
    apply: () => stand,
  });
  const device = stand as unknown as GPUDevice;
  const encoded: number[][] = [];
  const encode = DrainView.prototype.encode;
  DrainView.prototype.encode = (_encoder, _target, share, dark = 0, edge = 0) => void encoded.push([share, dark, edge]);
  try {
    const figures = { drawInto: () => undefined } as unknown as FigureView;
    const gpu = { device, context: stand, format: 'bgra8unorm' } as unknown as Gpu;
    const drawers = new DungeonDrawers(gpu, figures, new Promise(() => undefined), () => null);
    const shot = { eye: [0, 0, 50], yaw: 0, pitch: 0, fov: 1, near: 0.1, far: 500 } as const;
    const shown = { figures: [], shot } as unknown as FootFrame;
    const fight = { under: { drawInto: () => undefined }, over: { drawInto: () => undefined } };
    const size = { width: 64, height: 36 };
    drawers.drawRun(shown, size, 1, fight, { drawInto: () => undefined, fires: [] }, undefined, {
      drain: 0.25,
      edge: 0.6,
    });
    const foot = { held: { cache: null, encounter: null }, finds: { drawn: [] } } as unknown as Foot;
    drawers.draw(foot, shown, size, 2, fight, undefined, { edge: 0.4 });
    assert.deepEqual(encoded, [
      [0.25, 0, 0.6],
      [0, 0, 0.4],
    ]);
  } finally {
    DrainView.prototype.encode = encode;
  }
});

test('a player who falls with the map open has it shut, so the death screen shows; so has one as a reel takes the view', async () => {
  const stand: object = new Proxy(function stub() {}, {
    get: (_target, key) => (key === 'then' ? undefined : key === Symbol.toPrimitive ? () => 0 : stand),
    apply: () => stand,
  });
  const device = stand as unknown as GPUDevice;
  const figures = { drawInto: () => undefined } as unknown as FigureView;
  const gpu = { device, context: stand, format: 'bgra8unorm' } as unknown as Gpu;
  const drawers = new DungeonDrawers(gpu, figures, new Promise(() => undefined), () => null);
  const layout = {
    ...STOREYED,
    name: 'The Test Halls',
    arrival: { x: 1.6, y: 1.6, bearing: 0 },
    portal: { x: 18, y: 1.6, side: 0, width: 2, height: 3 },
    rooms: [{ storey: 0 }, { storey: 1 }],
    end: 1,
  } as unknown as DungeonLayout;
  const ask = { dungeon: 'test halls' };
  const standing = { held: { cache: null, encounter: null }, finds: { drawn: [] }, dungeon: { ask, layout } };
  const otherPlayers = { placed: new Map() };
  const shot = { eye: [1.6, 1.6, 1.7], yaw: 0, pitch: 0, fov: 1, near: 0.1, far: 500 } as const;
  const shown = { figures: [], shot } as unknown as FootFrame;
  const fight = { under: { drawInto: () => undefined }, over: { drawInto: () => undefined } };
  const you = { feet: [1.6, 1.6, 0] as const, facing: 0, name: 'You', seconds: 0.2 };
  try {
    DUNGEON_MAP.enter(JSON.stringify(ask), layout);
    DUNGEON_MAP.toggle();
    assert.equal(DUNGEON_MAP.open, true);
    const fallen = { ...standing, fallen: true, otherPlayers } as unknown as Foot;
    drawers.draw(fallen, shown, { width: 64, height: 36 }, 1, fight, undefined, {}, null, you);
    assert.equal(DUNGEON_MAP.open, false);
    // Thule's orders, as Hask falls with the map up: its black would stand behind the map, held there.
    DUNGEON_MAP.toggle();
    const reels = new ReelPlayer({
      ...{ gpu: countingGpu().gpu, stack: new Stack(), reels: { only: { who: 'teller', plates: [] } } },
      screen: {
        ...{ fade: () => {}, bars: () => {}, showLoading: () => {}, showSkip: () => {} },
        ...{ skipClear: () => ({ width: 0, height: 0 }), holdTouches: () => {} },
      },
      cast: { speakers: {}, voices: {} },
      soundOut: () => null,
      viewSize: () => ({ width: 64, height: 36 }),
      draw: drawnAtOnce,
      view: () => ({ draw: () => undefined, destroy: () => undefined }),
    });
    const played = reels.playReel('only');
    const alive = { ...standing, fallen: false, otherPlayers } as unknown as Foot;
    drawers.draw(alive, shown, { width: 64, height: 36 }, 1, fight, undefined, {}, null, you);
    assert.equal(DUNGEON_MAP.open, false, 'shut as the reel takes the view');
    reels.stop();
    await played;
  } finally {
    DUNGEON_MAP.leave();
  }
});

test('what comes down shakes the view of a player whose feet stand near it, wherever the camera hangs over them', () => {
  const stand: object = new Proxy(function stub() {}, {
    get: (_target, key) => (key === 'then' ? undefined : key === Symbol.toPrimitive ? () => 0 : stand),
    apply: () => stand,
  });
  const gpu = { device: stand, context: stand, format: 'bgra8unorm' } as unknown as Gpu;
  const figures = { drawInto: () => undefined } as unknown as FigureView;
  const drawers = new DungeonDrawers(gpu, figures, new Promise(() => undefined), () => null);
  // A chandelier hung 3.2 m over a cell of a room 4.4 m tall, the cell it crushes.
  const ring: Box = [4.1, 4.1, 5.5, 5.5, 3.2, 3.65];
  const collapse: CollapseLaid = {
    kind: 6,
    room: 0,
    box: ring,
    fall: null,
    crushed: [3.2, 3.2, 6.4, 6.4, 0, 4.4],
    pillar: null,
  };
  const layout = {
    ...STOREYED,
    name: 'The Test Halls',
    arrival: { x: 1.6, y: 1.6, bearing: 0 },
    portal: { x: 18, y: 1.6, side: 0, width: 2, height: 3 },
    rooms: [{ storey: 0 }, { storey: 1 }],
    end: 1,
    breakables: [[6, ring, 0]],
    collapses: [collapse],
  } as unknown as DungeonLayout;
  const shaken: number[] = [];
  const foot = (broken: number[]) =>
    ({
      held: { cache: null, encounter: null, broken },
      finds: { drawn: [] },
      dungeon: { ask: { dungeon: 'test halls' }, layout },
      tremor: (trauma: number) => void shaken.push(trauma),
    }) as unknown as Foot;
  // The player 2 m from the ring's floor; the camera 30 m over their feet, far above the room's ceiling.
  const carried = { left: null, feet: [4.8, 6.8, 0] as const };
  const shot = { eye: [4.8, 6.8, 30], yaw: 0, pitch: 0, fov: 1, near: 0.1, far: 500 } as const;
  const shown = { figures: [], shot } as unknown as FootFrame;
  const fight = { under: { drawInto: () => undefined }, over: { drawInto: () => undefined } };
  const size = { width: 64, height: 36 };
  drawers.draw(foot([]), shown, size, 1, fight, undefined, {}, carried);
  drawers.draw(foot([1]), shown, size, 2, fight, undefined, {}, carried);
  drawers.draw(foot([1]), shown, size, 2 + landsAfter(collapse) + 0.02, fight, undefined, {}, carried);
  assert.ok(shaken.length > 0 && shaken.every((trauma) => trauma > 0.1), `shaken as it lands: ${shaken.join(', ')}`);
});

test("a candle piece placed in a home burns the game's fire indoors in the home's scene, theirs alone; a held one none", async () => {
  const { EventPropsDraw } = await import('./eventPropsDraw.ts');
  const { DungeonScene } = await import('./dungeonScene.ts');
  const { Flames } = await import('../cinema/flames.ts');
  const { CITY_LAMPS } = await import('../sky/lamps.ts');
  const { codeDwellings, pieceProp, shellProp } = await import('./decor/dwellingLooks.ts');
  // The pieces a home stands, as the game makes them once its forged props' table is read.
  codeDwellings({});
  const stand: object = new Proxy(function stub() {}, {
    get: (_target, key) =>
      key === 'then'
        ? undefined
        : key === Symbol.toPrimitive
          ? () => 0
          : key === 'createRenderPipelineAsync'
            ? () => new Promise(() => undefined)
            : stand,
    apply: () => stand,
  });
  const gpu = { device: stand, context: stand, format: 'bgra8unorm' } as unknown as Gpu;
  const fetched = globalThis.fetch;
  globalThis.fetch = () => new Promise(() => undefined);
  const drawing = DungeonScene.prototype.draw;
  const handed: (readonly object[])[] = [];
  DungeonScene.prototype.draw = function (_shot, _size, _time, drawers) {
    handed.push(drawers);
  };
  const city = {};
  try {
    // The city's own fire, burning behind the home.
    CITY_LAMPS.set(city, [], [{ at: [500, 500, 0], sizeM: 1, seed: 1, casts: true }]);
    const props = new EventPropsDraw(gpu);
    const drawers = new DungeonDrawers(
      gpu,
      { drawInto: () => undefined } as unknown as FigureView,
      new Promise(() => undefined),
      () => null,
    );
    const shot = { eye: [1, 1, 1.7], yaw: 0, pitch: 0, fov: 1, near: 0.1, far: 500 } as const;
    const shown = { figures: [], shot } as unknown as FootFrame;
    const fight = { under: { drawInto: () => undefined }, over: { drawInto: () => undefined } };
    const size = { width: 64, height: 36 };
    const placed = { piece: 'votive-rack', x: 2, y: 3, z: 0, turn: 0, size: 1 };
    // As the game draws a home each frame: the room's props set, then drawn by the run's drawers, which draw them.
    const frame = () => {
      props.set([
        shellProp({ kind: 'home', key: 'west-1' }),
        pieceProp(placed),
        pieceProp({ ...placed, x: 4 }, [0.2, 0.9, 0.3]),
      ]);
      drawers.drawRun(shown, size, 1, fight, props);
      const last = handed.at(-1) ?? [];
      for (const drawer of last)
        (drawer as { drawInto: (...args: unknown[]) => void }).drawInto(stand, new Float32Array(16), shot, 1, stand);
      return last.filter((drawer) => drawer instanceof Flames);
    };
    frame();
    const burning = frame();
    assert.equal(burning.length, 1, "the home's fires are drawn");
    const [flames] = burning as InstanceType<typeof Flames>[];
    assert.equal(flames?.count, 12, "the placed rack's twelve candles; none of the held one's, none of the city's");
    assert.equal(flames?.indoors, true, 'indoors: no smoke, no wind');
    assert.ok(
      flames?.lamps.length === 0 && props.fires.every((fire) => Math.hypot(fire.at[0] - 2, fire.at[1] - 3) < 1),
      'at the placed rack, their light its lamps',
    );
    const kept = props.fires;
    frame();
    assert.equal(props.fires, kept, 'a frame like the last works out no fires again');
  } finally {
    DungeonScene.prototype.draw = drawing;
    globalThis.fetch = fetched;
    CITY_LAMPS.set(city, []);
  }
});
