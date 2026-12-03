import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { Strip } from '../forge/compose.ts';
import { type DyeTable, PaletteSnap, type Rgb } from '../forge/dyes.ts';
import { FramePainter } from './fpFrames.ts';
import {
  TOOL_LANDS,
  TOOL_RECORDS,
  type ToolHeld,
  toolAhead,
  toolFrame,
  toolPath,
  toolPicture,
  toolWanted,
} from './toolPictures.ts';
import { HIT_FRAME } from './weaponMachine.ts';

const band: Rgb[] = Array.from({ length: 16 }, (_unused, step) => [step * 16, step * 16, step * 16]);
const dyes: DyeTable = { palette: band, clothing: {}, armour: { Steel: band } };

function sourceOf(strips: Record<string, Strip>) {
  const asked: string[] = [];
  return {
    asked,
    frames: {},
    dyes,
    painter: new FramePainter(dyes, new PaletteSnap(dyes.palette)),
    strip: (path: string) => {
      asked.push(path);
      return Promise.resolve(strips[path] ?? null);
    },
  };
}

const held = (tool: ToolHeld['tool'], strike: number | null, reaping: number | null = null, dip = 0): ToolHeld => ({
  tool,
  strike,
  reaping,
  dip,
});

test("a tool's blow plays its strike's five frames, landing on the weapons' hit frame, then rests", () => {
  const frameAt = (share: number) => toolFrame(held('woodaxe', share));
  assert.deepEqual(frameAt(0), { record: 'StrikeDownRight', frame: 0 });
  assert.equal(frameAt(TOOL_LANDS - 0.01).frame, HIT_FRAME - 1, 'the frame before the blow just before it lands');
  assert.equal(frameAt(TOOL_LANDS).frame, HIT_FRAME, 'the blow lands on the hit frame');
  assert.equal(frameAt(0.8).frame, 3);
  assert.equal(frameAt(0.97).frame, 4);
  assert.deepEqual(frameAt(1), { record: 'Idle', frame: 0 }, 'at the swing end it is at rest again');
  assert.ok(TOOL_LANDS > 0.6 && TOOL_LANDS < 0.7, 'the blow lands about two thirds of the way through its swing');
  assert.equal(toolFrame(held('pickaxe', TOOL_LANDS)).record, 'StrikeDown');
  assert.deepEqual(toolFrame(held('pickaxe', null)), { record: 'Idle', frame: 0 });
});

test("the sickle's reap runs out and back while it is held, and rests when it is not; the rod rests", () => {
  const frames = Array.from({ length: 10 }, (_unused, step) => toolFrame(held('sickle', null, step * 0.08 + 0.01)));
  assert.deepEqual(
    frames.map((shown) => shown.frame),
    [0, 1, 2, 3, 4, 3, 2, 1, 0, 1],
  );
  assert.ok(frames.every((shown) => shown.record === 'Reap'));
  assert.deepEqual(toolFrame(held('sickle', null)), { record: 'Idle', frame: 0 });
  assert.deepEqual(toolFrame(held('rod', 0.5, 1)), { record: 'Idle', frame: 0 }, 'the rod neither strikes nor reaps');
});

test("a tool's frame is the forge's published path, painted on the palette and laid at its record's place", async () => {
  assert.equal(toolPath('woodaxe', 'StrikeDownRight', 2), '@art/tools/woodaxe/StrikeDownRight-2.png');
  const strip: Strip = { width: 2, height: 1, data: new Uint8Array([200, 30, 30, 255, 0, 0, 0, 0]) };
  const source = sourceOf({ [toolPath('pickaxe', 'StrikeDown', 3)]: strip });
  const picture = await toolPicture(source, 'pickaxe', 'StrikeDown', 3);
  assert.deepEqual(picture?.at, TOOL_RECORDS.pickaxe.StrikeDown?.at);
  assert.deepEqual([picture?.width, picture?.height, picture?.pixels[3], picture?.pixels[7]], [2, 1, 255, 0]);
  assert.equal(await toolPicture(source, 'pickaxe', 'StrikeDown', 4), null, 'a frame not published draws nothing');
  assert.equal(await toolPicture(source, 'rod', 'Wind', 0), null, 'a record with no place is not asked for');
  assert.ok(!source.asked.includes(toolPath('rod', 'Wind', 0)));
});

test("a landed blow dips the tool's place, and every frame a tool shows is asked for ahead", () => {
  const source = sourceOf({});
  const picture = { width: 10, height: 10, pixels: new Uint8Array(400), at: [100, 50] as const };
  const still = toolWanted(source, held('woodaxe', null), 2).place(picture);
  const dipped = toolWanted(source, held('woodaxe', null, null, 3), 2).place(picture);
  assert.deepEqual([still.x, still.y, dipped.y], [100, 52, 55]);
  assert.equal(toolWanted(source, held('woodaxe', TOOL_LANDS), 0).key, 'tool|woodaxe|StrikeDownRight-2');
  assert.deepEqual(
    (['woodaxe', 'pickaxe', 'sickle', 'rod'] as const).map((tool) => toolAhead(source, tool).length),
    [6, 6, 6, 1],
  );
});
