import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Screen } from '../../cinema/screen.ts';
import { countingGpu } from '../../gpuForTests.ts';
import { Stack } from '../../ui/stack.ts';
import { ReelPlayer, typedSeconds } from './reelPlayer.ts';

test("a reel's line is typed for as long as the dialogue types it, its stops held", () => {
  assert.ok(Math.abs(typedSeconds('Two.') - 4 / 28) < 0.02);
  assert.ok(typedSeconds('One. Two.') > typedSeconds('One  Two.') + 0.25, 'a stop inside the line is held');
});

const REELS = {
  fixture: {
    who: 'teller',
    plates: [{ picture: 'expanse', seed: 1, seconds: 3, from: [0.5, 0.5, 1], to: [0.5, 0.5, 1], lines: ['A line.'] }],
  },
} as const;

/** A player on a GPU that draws nothing, its screen on a stand-in surface. */
function player() {
  const stack = new Stack();
  const surface = { style: { touchAction: '' } } as unknown as HTMLCanvasElement;
  const screen = new Screen(stack, surface, () => 0);
  const cast = { speakers: { teller: { name: 'Teller', voice: 'teller', colour: null } }, voices: {} };
  return new ReelPlayer({
    gpu: countingGpu().gpu,
    stack,
    screen,
    cast,
    reels: REELS,
    soundOut: () => null,
    viewSize: () => ({ width: 64, height: 36 }),
  });
}

test('a reel no story holds ends at once', async () => {
  await player().playReel('missing');
});

test('a reel whose plates cannot be drawn ends, and so does one taken away while they are drawn', async () => {
  // Here there is no canvas to draw on, so drawing fails as a broken plate would.
  const failing = player();
  await failing.playReel('fixture');
  assert.equal(failing.shown, false);
  const removed = player();
  const ended = removed.playReel('fixture');
  removed.remove();
  await ended;
  assert.equal(removed.shown, false);
});
